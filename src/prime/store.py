"""Build the local filings database from data/raw/: facts, companies and filings tables plus a passages index.

    uv run python -m prime.store

`facts`, `companies` and `filings` are the tables the agent may query through `agent.sqlguard`. `passages`
is a full-text index the agent reaches only through the search tool.
"""

import json
import re
import sqlite3
from datetime import date
from html.parser import HTMLParser
from pathlib import Path
from typing import Any

from prime.ingest.edgar import RAW, YEAR_END_MONTH
from prime.ingest.normalize import fiscal_year
from prime.schema import Fact, Passage

DB = RAW.parent / "index" / "filings.db"

SCHEMA = """
CREATE TABLE companies (ticker TEXT PRIMARY KEY, cik INTEGER, name TEXT);
CREATE TABLE filings (accession TEXT PRIMARY KEY, ticker TEXT, form TEXT, fiscal_year INTEGER,
                      period_end TEXT, filed TEXT);
CREATE TABLE facts (id TEXT PRIMARY KEY, company TEXT, concept TEXT, canonical_metric TEXT, value REAL,
                    unit TEXT, period_start TEXT, period_end TEXT, fiscal_year INTEGER, form TEXT,
                    accession TEXT, passage_id TEXT);
CREATE VIRTUAL TABLE passages USING fts5(id UNINDEXED, company UNINDEXED, fiscal_year UNINDEXED,
                                         form UNINDEXED, section_path UNINDEXED, is_table UNINDEXED,
                                         text, tokenize='porter unicode61');
"""

# Standard XBRL concepts mapped to the metrics questions ask about. Banks tag technology spend differently,
# so the map can be overridden per company. Checked against FY2023-FY2025 company facts: JPM, BAC, C and GS
# tag the technology line CommunicationsAndInformationTechnology; Wells Fargo's "Technology,
# telecommunications and equipment" line is EquipmentExpense through FY2024 and a company-specific tag from
# FY2025, which company facts omit, so WFC FY2025 is answerable from the filing text only.
CANONICAL = {
    "CommunicationsAndInformationTechnology": "tech_expense",
    "NoninterestExpense": "noninterest_expense",
    "Revenues": "revenue",
    "NetIncomeLoss": "net_income",
}
CANONICAL_BY_COMPANY = {"WFC": {"EquipmentExpense": "tech_expense"}}
_MIN_ANNUAL_DAYS = 300  # drops quarterly values that 10-Ks also report


# ---------- facts ----------


def facts_from_companyfacts(data: dict[str, Any], ticker: str) -> list[Fact]:
    """Annual and point-in-time facts reported in 10-Ks. Company-facts values are already in base units."""
    facts = []
    canonical = CANONICAL | CANONICAL_BY_COMPANY.get(ticker, {})
    for taxonomy in data.get("facts", {}).values():
        for concept, body in taxonomy.items():
            for unit, items in body.get("units", {}).items():
                for item in items:
                    if item.get("form") != "10-K":
                        continue
                    end = date.fromisoformat(item["end"])
                    start = date.fromisoformat(item["start"]) if item.get("start") else None
                    if start and (end - start).days < _MIN_ANNUAL_DAYS:
                        continue
                    facts.append(
                        Fact(
                            id=f"{ticker}:{concept}:{start or ''}:{end}:{item['accn']}",
                            company=ticker,
                            concept=concept,
                            canonical_metric=canonical.get(concept),
                            value=float(item["val"]),
                            unit=unit,
                            period_start=start,
                            period_end=end,
                            fiscal_year=fiscal_year(end, YEAR_END_MONTH),
                            form=item["form"],
                            accession=item["accn"],
                        )
                    )
    return facts


# ---------- passages ----------

_SKIP = {"script", "style", "head", "ix:header"}  # ix:header holds hidden inline-XBRL data, not prose
_BLOCK = {"p", "div", "br", "li", "h1", "h2", "h3", "h4", "h5", "h6"}
# Top-level sections: 10-K items, plus the part titles of banks whose 10-K is an annual report (JPM, C, WFC).
_TOP_SECTION = re.compile(
    r"^(item\s+\d+[a-c]?\b|management.s discussion and analysis\b|notes to (the )?consolidated financial"
    r" statements\b|consolidated financial statements$|exhibit\s+13\b)",
    re.I,
)
# Bullet fragments such as "predominantly offset by" start in lower case and are not headings.
_HEADING_START = re.compile(r"^[A-Z0-9(]")
_SENTENCE_END = re.compile(r"[.!?][\"”’)]?$")
_PAGE_FURNITURE = re.compile(r"^\d+$|form 10-k|^table of contents$", re.I)
_HEADING_MAX_CHARS = 100
_PASSAGE_WORDS = 200


def _tidy(cells: list[str]) -> list[str]:
    """Drop empty and lone-currency cells; join split closing brackets and percent signs to their number."""
    out: list[str] = []
    for cell in cells:
        if cell in {"", "$"}:
            continue
        if out and cell in {")", "%", ")%"}:
            out[-1] += cell
        else:
            out.append(cell)
    return out


class _Blocks(HTMLParser):
    """Flatten HTML into ("text", str) and ("table", rows) blocks in document order."""

    def __init__(self) -> None:
        super().__init__(convert_charrefs=True)
        self.blocks: list[tuple[str, Any]] = []
        self._text: list[str] = []
        self._skip = 0
        self._tables = 0
        self._rows: list[list[str]] = []
        self._row: list[str] | None = None
        self._cell: list[str] | None = None

    def handle_starttag(self, tag: str, attrs: list[tuple[str, str | None]]) -> None:
        if tag in _SKIP:
            self._skip += 1
        elif tag == "table":
            self.flush()
            self._tables += 1
        elif self._tables:
            if tag == "tr":
                self._row = []
            elif tag in ("td", "th"):
                self._cell = []
        elif tag in _BLOCK:
            self.flush()

    def handle_endtag(self, tag: str) -> None:
        if tag in _SKIP:
            self._skip = max(0, self._skip - 1)
        elif tag == "table" and self._tables:
            self._tables -= 1
            if not self._tables and self._rows:
                self.blocks.append(("table", self._rows))
                self._rows = []
        elif self._tables:
            if tag in ("td", "th") and self._cell is not None and self._row is not None:
                self._row.append(" ".join("".join(self._cell).split()))
                self._cell = None
            elif tag == "tr" and self._row is not None:
                if cells := _tidy(self._row):
                    self._rows.append(cells)
                self._row = None
        elif tag in _BLOCK:
            self.flush()

    def handle_data(self, data: str) -> None:
        if self._skip:
            return
        if not self._tables:
            self._text.append(data)
        elif self._cell is not None:
            self._cell.append(data)

    def flush(self) -> None:
        if text := " ".join("".join(self._text).split()):
            self.blocks.append(("text", text))
        self._text = []


def passages_from_html(
    html: str, company: str, year: int, id_prefix: str, form: str = "10-K"
) -> list[Passage]:
    """Split a filing into passages: paragraphs grouped up to ~200 words, and one passage per table.

    Short lines that start with a capital, digit or bracket and lack closing punctuation are read as
    headings: an "Item 7" or "Management's discussion and analysis" line starts a new section, any other
    heading becomes the subsection. The headings just before a table, which usually carry its scale
    ("in millions"), are kept at the top of the table's text. A long paragraph group is cut only after a
    sentence ends, so a quote never has to span two passages.
    """
    # ponytail: stdlib parser and a line-length heading rule; swap to lxml with real heading detection only
    # if section paths prove unreliable on the downloaded filings.
    parser = _Blocks()
    parser.feed(html)
    parser.close()
    parser.flush()

    out: list[Passage] = []
    path: list[str] = []
    paragraph: list[str] = []
    captions: list[str] = []

    def add(text: str, is_table: bool = False) -> None:
        out.append(
            Passage(
                id=f"{id_prefix}-{len(out):05d}",
                company=company,
                fiscal_year=year,
                form=form,
                section_path=list(path),
                text=text,
                is_table=is_table,
            )
        )

    def end_paragraph() -> None:
        if paragraph:
            add(" ".join(paragraph))
            paragraph.clear()

    for kind, value in parser.blocks:
        if kind == "table":
            end_paragraph()
            rows = "\n".join(" | ".join(row) for row in value)
            add("\n".join([*captions, rows]), is_table=True)
            captions.clear()
            continue
        text: str = value
        if len(text) < 60 and _PAGE_FURNITURE.search(text):
            continue
        if (
            len(text) <= _HEADING_MAX_CHARS
            and _HEADING_START.match(text)
            and not text.endswith((".", ":", ";", ","))
        ):
            if paragraph and not _SENTENCE_END.search(paragraph[-1]) and not paragraph[-1].endswith(":"):
                continue  # a running page header inside a sentence broken across pages, not a heading
            end_paragraph()
            if _TOP_SECTION.match(text):
                path[:] = [text]
            else:
                path[1:] = [text]
            captions = [*captions, text][-2:]
            continue
        captions.clear()
        paragraph.append(text)
        if sum(len(p.split()) for p in paragraph) >= _PASSAGE_WORDS and _SENTENCE_END.search(text):
            end_paragraph()
    end_paragraph()
    return out


# ---------- database ----------


def _decode(body: bytes) -> str:
    """UTF-8, else Windows-1252, which some filers use; a wrong guess would garble curly quotes in quotes."""
    try:
        return body.decode("utf-8")
    except UnicodeDecodeError:
        return body.decode("cp1252", errors="replace")


def connect(path: Path = DB) -> sqlite3.Connection:
    if not path.exists():
        raise FileNotFoundError(f"{path} not found; run `uv run python -m prime.store` first")
    return sqlite3.connect(path)


def build(raw: Path = RAW, db: Path = DB) -> sqlite3.Connection:
    """Rebuild the database from raw/manifest.json and the files it lists."""
    manifest = json.loads((raw / "manifest.json").read_text(encoding="utf-8"))
    db.parent.mkdir(parents=True, exist_ok=True)
    db.unlink(missing_ok=True)
    conn = sqlite3.connect(db)
    conn.executescript(SCHEMA)
    for ticker in dict.fromkeys(f["ticker"] for f in manifest):
        filing = next(f for f in manifest if f["ticker"] == ticker)
        conn.execute("INSERT INTO companies VALUES (?, ?, ?)", (ticker, filing["cik"], filing["name"]))
        data = json.loads((raw / ticker / "companyfacts.json").read_text(encoding="utf-8"))
        conn.executemany(
            "INSERT OR IGNORE INTO facts VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)",
            [tuple(f.model_dump(mode="json").values()) for f in facts_from_companyfacts(data, ticker)],
        )
    for f in manifest:
        conn.execute(
            "INSERT INTO filings VALUES (?, ?, ?, ?, ?, ?)",
            (f["accession"], f["ticker"], f["form"], f["fiscal_year"], f["period_end"], f["filed"]),
        )
        for i, name in enumerate(f["documents"]):
            html = _decode((raw / f["folder"] / name).read_bytes())
            passages = passages_from_html(
                html, f["ticker"], f["fiscal_year"], f"{f['ticker']}-{f['fiscal_year']}-{i}"
            )
            conn.executemany(
                "INSERT INTO passages VALUES (?, ?, ?, ?, ?, ?, ?)",
                [
                    (
                        p.id,
                        p.company,
                        p.fiscal_year,
                        p.form,
                        json.dumps(p.section_path),
                        int(p.is_table),
                        p.text,
                    )
                    for p in passages
                ],
            )
    conn.commit()
    return conn


def main() -> None:
    conn = build()
    for table in ("companies", "filings", "facts", "passages"):
        print(f"{table}: {conn.execute(f'SELECT COUNT(*) FROM {table}').fetchone()[0]}")
    rows = conn.execute("SELECT company, fiscal_year, COUNT(*) FROM passages GROUP BY 1, 2 ORDER BY 1, 2")
    for company, year, n in rows:
        print(f"  {company} FY{year}: {n} passages")


if __name__ == "__main__":
    main()
