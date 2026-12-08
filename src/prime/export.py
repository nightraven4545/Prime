"""Export the diagnostic's results as JSON for the web front end.

    uv run python -m prime.export

Writes web/data/diagnostic.json, which is committed: the site reads it at build time, so the model never
runs on the server. Re-run after changing the model or data; a test fails while the file is stale.
"""

import json
import math
from pathlib import Path
from typing import Any

from prime import narrative, pipeline
from prime.diagnostic import GATE, TARGET, level

OUT = Path(__file__).resolve().parents[2] / "web" / "data" / "diagnostic.json"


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
    }


def render() -> str:
    return json.dumps(build(), indent=2, ensure_ascii=False) + "\n"


def main() -> None:
    OUT.parent.mkdir(parents=True, exist_ok=True)
    OUT.write_text(render(), encoding="utf-8")
    print(f"wrote {OUT}")


if __name__ == "__main__":
    main()
