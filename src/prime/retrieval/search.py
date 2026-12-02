"""Keyword search over filing passages with SQLite FTS5 (BM25 ranking), filtered by company and year."""

import json
import re
import sqlite3

from prime.schema import Passage

_STOP = {
    "a", "an", "and", "are", "as", "at", "be", "by", "did", "do", "does", "for", "from", "how", "in", "is",
    "it", "its", "much", "of", "on", "or", "say", "says", "the", "their", "to", "was", "what", "which",
    "with",
}  # fmt: skip
# Bank names add nothing once results are filtered to one bank, and they favour prose over table rows.
_BANK_NAMES = {
    "jpmorgan", "chase", "jpmorganchase", "jpm", "bank", "america", "bofa", "bac", "citigroup", "citi",
    "wells", "fargo", "wfc", "goldman", "sachs", "gs",
}  # fmt: skip
# Users say "technology spend"; each bank names the line differently in its income statement. Each phrase
# must match consecutive words, so it lifts the exact table row rather than any page mentioning technology.
_TECH_LINES = [
    "technology communications and equipment",  # JPM
    "information processing and communications",  # BAC
    "technology communication",  # C, "Technology/communication"
    "technology telecommunications and equipment",  # WFC
    "communications and technology",  # GS
]
_EXPANSIONS = {
    "technology": _TECH_LINES,
    "tech": _TECH_LINES,
    "spend": ["expense"],
    "spent": ["expense"],
    "spending": ["expense"],
    "operating": ["noninterest expense"],
    "noninterest": ["operating expenses"],
}


def fts_query(text: str, drop_bank_names: bool = False) -> str:
    """Free text to an FTS5 query, OR-ing each content word and the expansions it triggers.

    Every term is quoted, so FTS syntax in the text is inert. Bank names are dropped on request (when
    results are already filtered to one bank); one-letter tokens such as the "s" of "Citigroup's" always are.
    """
    words = re.findall(r"\w+", text.lower())
    skip = _STOP | (_BANK_NAMES if drop_bank_names else set())
    terms = [w for w in words if w not in skip and len(w) > 1]
    terms += [phrase for w in words for phrase in _EXPANSIONS.get(w, [])]
    return " OR ".join(f'"{t}"' for t in dict.fromkeys(terms))


def search(
    conn: sqlite3.Connection,
    query: str,
    company: str | None = None,
    fiscal_year: int | None = None,
    k: int = 8,
) -> list[Passage]:
    """Top k passages for the query, best first."""
    match = fts_query(query, drop_bank_names=bool(company))
    if not match:
        return []
    sql = (
        "SELECT id, company, fiscal_year, form, section_path, is_table, text"
        " FROM passages WHERE passages MATCH ?"
    )
    params: list[str | int] = [match]
    if company:
        sql += " AND company = ?"
        params.append(company)
    if fiscal_year:
        sql += " AND CAST(fiscal_year AS INTEGER) = ?"
        params.append(fiscal_year)
    sql += " ORDER BY bm25(passages) LIMIT ?"
    params.append(k)
    return [
        Passage(
            id=pid,
            company=co,
            fiscal_year=int(fy),
            form=form,
            section_path=json.loads(path),
            is_table=bool(int(is_table)),
            text=text,
        )
        for pid, co, fy, form, path, is_table, text in conn.execute(sql, params)
    ]
