"""Evaluate the filings assistant against data/eval/questions.yaml.

    uv run python -m prime.evals.run --retrieval-only

Each question has: id, question, company, fiscal_year, answerable, type, gold_quotes, gold_value, gold_unit.
Gold evidence is stored as quotes, not passage ids, because ids are positions that change whenever the
splitter changes; the passages containing each quote are looked up at run time.
"""

import argparse
import sqlite3
import sys
from pathlib import Path
from typing import Any

import yaml

from prime.evals import metrics as m
from prime.retrieval.search import search
from prime.store import connect

QUESTIONS = Path(__file__).resolve().parents[3] / "data" / "eval" / "questions.yaml"


def gold_passage_ids(conn: sqlite3.Connection, question: dict[str, Any]) -> list[str]:
    """Ids of the question's company-year passages that contain any gold quote (whitespace aside).

    Raises if a quote matches nothing, so a stale gold answer fails loudly instead of scoring zero.
    """
    rows = conn.execute(
        "SELECT id, text FROM passages WHERE company = ? AND CAST(fiscal_year AS INTEGER) = ?",
        (question["company"], question["fiscal_year"]),
    ).fetchall()
    ids = []
    for quote in question.get("gold_quotes", []):
        wanted = " ".join(quote.split())
        found = [pid for pid, text in rows if wanted in " ".join(text.split())]
        if not found:
            raise ValueError(f"{question['id']}: gold quote not found in any passage: {quote[:80]!r}")
        ids += found
    return list(dict.fromkeys(ids))


def retrieval_report(
    conn: sqlite3.Connection, questions: list[dict[str, Any]], k: int = 8
) -> tuple[int, dict[str, tuple[float, float, float]]]:
    """Number of questions scored, and hit rate@k and MRR each with a 95% bootstrap interval.

    Only questions with gold quotes are scored. The question's company and year are passed as filters,
    standing in for the model choosing them.
    """
    hits, ranks = [], []
    for q in questions:
        if not q.get("gold_quotes"):
            continue
        gold = gold_passage_ids(conn, q)
        ids = [p.id for p in search(conn, q["question"], q.get("company"), q.get("fiscal_year"), k)]
        hits.append(m.recall_at_k(ids, gold, k))
        ranks.append(m.reciprocal_rank(ids, gold))
    if not hits:
        raise ValueError("no questions with gold_quotes")
    return len(hits), {f"recall@{k}": m.bootstrap_ci(hits), "mrr": m.bootstrap_ci(ranks)}


def main() -> None:
    parser = argparse.ArgumentParser(
        description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter
    )
    parser.add_argument("--retrieval-only", action="store_true", help="score search alone; no model calls")
    parser.add_argument("--k", type=int, default=8)
    args = parser.parse_args()
    if not args.retrieval_only:
        sys.exit("Only --retrieval-only exists so far; the answering step needs an API key (plan phase B).")
    questions = yaml.safe_load(QUESTIONS.read_text(encoding="utf-8"))
    n, report = retrieval_report(connect(), questions, args.k)
    print(f"Retrieval over {n} questions with gold quotes")
    for name, (mean, low, high) in report.items():
        print(f"  {name}: {mean:.2f}  (95% interval {low:.2f}-{high:.2f})")


if __name__ == "__main__":
    main()
