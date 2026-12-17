"""Export results as JSON for the web front end.

    uv run python -m prime.export

Writes two committed files that the site reads at build time, so the model never runs on the server:

- web/data/diagnostic.json: the diagnostic and its scenario grid. A test fails while it is stale.
- web/data/filings.json: figures and eval results from the filings database. Written, and checked, only
  where that database exists, because it is too large to commit.
"""

import json
import math
import re
import sqlite3
from itertools import product
from pathlib import Path
from typing import Any

import yaml

from prime import business_case, narrative, pipeline
from prime.business_case import Assumptions
from prime.diagnostic import GATE, TARGET, level
from prime.evals.metrics import wilson_interval
from prime.evals.run import QUESTIONS, retrieval_report
from prime.ingest.edgar import BANKS, FISCAL_YEARS
from prime.store import DB, connect

OUT = Path(__file__).resolve().parents[2] / "web" / "data" / "diagnostic.json"
FILINGS_OUT = OUT.with_name("filings.json")

# The scenario explorer's sliders. The rate only discounts, so each run is priced at every rate at once.
IMPACTS = ("low", "base", "high")
ADOPTIONS = (0.6, 0.7, 0.8, 0.9, 1.0)
DELAYS = (0, 1)
RATES = (0.08, 0.10, 0.12, 0.14, 0.16)

_AI = re.compile(r"\bAI\b|\b(?i:artificial intelligence)\b")


def _num(x: Any) -> float | None:
    """Round for a stable file; NaN (for example "never pays back") becomes null.

    Three decimals, not two: 2.0536 stored as 2.05 is just below 2.05 in binary and displays as "2.0".
    """
    x = float(x)
    return None if math.isnan(x) else round(x, 3)


def build() -> dict[str, Any]:
    q, bank, use_cases = pipeline.load()
    r = pipeline.run(q, bank, use_cases)
    f = narrative.facts(r, bank)
    a = r["assumptions"]
    u = r["use_cases"]
    return {
        "bank": {k: bank[k] for k in ("name", "description", "currency")},
        "assumptions": {"rate": a.rate, "horizon": a.horizon, "adoption": a.adoption, "scenario": a.scenario},
        "gate": GATE,
        "target": TARGET,
        "headline": {
            "maturity": _num(r["overall"]),
            "maturity_level": level(r["overall"], q["scale"]),
            "ready_now": int(len(f["wave1"])),
            "use_cases": int(len(u)),
            "hold": int(len(f["hold"])),
            "npv_cr": _num(r["npv"]),
            "payback_years": _num(r["payback"]),
            "peak_funding_cr": _num(f["peak_funding"]),
            "recommendation": narrative.recommendation(r, bank, q),
        },
        "dimensions": [
            {"id": d, "name": row["name"], "score": _num(row["score"]), "gated": bool(row["gated"])}
            for d, row in r["scores"].iterrows()
        ],
        "use_cases": [
            {
                "id": row["id"],
                "name": row["name"],
                "domain": row["domain"],
                "wave": int(row["wave"]),
                "feasibility": _num(row["feasibility"]),
                "npv_cr": _num(row["npv"]),
                "payback_years": _num(row["payback"]),
                "blockers": row["blockers"] or None,
            }
            for _, row in u.sort_values(["wave", "npv"], ascending=[True, False]).iterrows()
        ],
        "cash_flows_cr": [_num(x) for x in r["flows"]],
        "sensitivity": [
            {"driver": row["driver"], "downside_cr": _num(row["downside"]), "upside_cr": _num(row["upside"])}
            for _, row in r["tornado"].iterrows()
        ],
        "roadmap": [
            {
                "wave": int(row["wave"]),
                "item": row["item"],
                "type": row["type"],
                "milestone": row["milestone"],
                "measure": row["measure"],
            }
            for _, row in r["roadmap"].iterrows()
        ],
        "rates": list(RATES),
        "scenarios": scenarios(q, bank, use_cases),
    }


def scenarios(q: dict[str, Any], bank: dict[str, Any], use_cases: Any) -> list[dict[str, Any]]:
    """One model run per impact, adoption and delay; `npv_cr` lines up with RATES."""
    out = []
    for impact, adoption, delay in product(IMPACTS, ADOPTIONS, DELAYS):
        r = pipeline.run(q, bank, use_cases, Assumptions(scenario=impact, adoption=adoption, delay=delay))
        out.append(
            {
                "impact": impact,
                "adoption": adoption,
                "delay": delay,
                "npv_cr": [_num(business_case.npv(rate, r["flows"])) for rate in RATES],
                "payback_years": None if r["payback"] is None else _num(r["payback"]),
                "peak_funding_cr": _num(narrative.facts(r, bank)["peak_funding"]),
                "cash_flows_cr": [_num(x) for x in r["flows"]],
            }
        )
    return out


def build_filings(conn: sqlite3.Connection) -> dict[str, Any]:
    questions = yaml.safe_load(QUESTIONS.read_text(encoding="utf-8"))
    tech, expense = _by_bank(conn, "tech_expense"), _by_bank(conn, "noninterest_expense")
    # Wells Fargo's FY2025 line has a company-specific tag, so it is read from the filing text (see q12).
    q12 = next(q for q in questions if q["id"] == "q12")
    tech[q12["company"], q12["fiscal_year"]] = q12["gold_value"]

    passages = dict.fromkeys(tech, 0)
    mentions = dict.fromkeys(tech, 0)
    for company, year, text in conn.execute("SELECT company, fiscal_year, text FROM passages"):
        passages[company, int(year)] += 1
        mentions[company, int(year)] += bool(_AI.search(text))

    scored = [q for q in questions if q.get("gold_quotes")]
    return {
        "years": list(FISCAL_YEARS),
        "banks": [
            {
                "ticker": ticker,
                "tech_usd_m": [round(tech[ticker, y]) for y in FISCAL_YEARS],
                "expense_usd_m": [round(expense[ticker, y]) for y in FISCAL_YEARS],
                "ai_passages": [mentions[ticker, y] for y in FISCAL_YEARS],
            }
            for ticker in BANKS
        ],
        "read_from_text": {
            "ticker": q12["company"],
            "year": q12["fiscal_year"],
            "quote": q12["gold_quotes"][0],
        },
        "passages": sum(passages.values()),
        "eval": {
            "questions": len(questions),
            "k": 8,
            "all": _score(conn, scored),
            "by_type": {
                t: _score(conn, [q for q in scored if q["type"] == t])
                for t in dict.fromkeys(q["type"] for q in scored)
            },
        },
    }


def _by_bank(conn: sqlite3.Connection, metric: str) -> dict[tuple[str, int], float]:
    """USD millions by (bank, fiscal year). Banks restate past years, so the latest filing wins."""
    rows = conn.execute(
        "SELECT f.company, f.fiscal_year, f.value FROM facts f JOIN filings USING (accession)"
        " WHERE f.canonical_metric = ? AND f.unit = 'USD' ORDER BY filings.filed",
        (metric,),
    )
    return {(company, year): value / 1e6 for company, year, value in rows if year in FISCAL_YEARS}


def _score(conn: sqlite3.Connection, questions: list[dict[str, Any]]) -> dict[str, Any]:
    n, report = retrieval_report(conn, questions)
    rate = report["recall@8"][0]
    hits = round(rate * n)
    low, high = wilson_interval(hits, n)
    return {"hits": hits, "n": n, "low": _num(low), "high": _num(high), "mrr": _num(report["mrr"][0])}


def render(data: dict[str, Any] | None = None) -> str:
    return json.dumps(data or build(), indent=2, ensure_ascii=False) + "\n"


def main() -> None:
    OUT.parent.mkdir(parents=True, exist_ok=True)
    OUT.write_text(render(), encoding="utf-8", newline="\n")
    print(f"wrote {OUT}")
    if DB.exists():
        FILINGS_OUT.write_text(render(build_filings(connect())), encoding="utf-8", newline="\n")
        print(f"wrote {FILINGS_OUT}")


if __name__ == "__main__":
    main()
