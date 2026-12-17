import json

import pytest

from prime import export, pipeline
from prime.store import DB, connect


def test_scenario_grid_holds_the_base_case():
    data = json.loads(export.OUT.read_text(encoding="utf-8"))
    grid = data["scenarios"]
    assert len(grid) == len(export.IMPACTS) * len(export.ADOPTIONS) * len(export.DELAYS)
    base = next(s for s in grid if (s["impact"], s["adoption"], s["delay"]) == ("base", 0.8, 0))
    r = pipeline.run(*pipeline.load())
    assert base["npv_cr"][data["rates"].index(0.12)] == pytest.approx(r["npv"], abs=1e-3)
    assert base["npv_cr"][data["rates"].index(0.12)] == pytest.approx(626.24, abs=0.01)
    assert base["payback_years"] == data["headline"]["payback_years"]


def test_pricing_flows_at_another_rate_matches_a_full_run():
    q, bank, use_cases = pipeline.load()
    r = pipeline.run(q, bank, use_cases, export.Assumptions(rate=0.08))
    data = json.loads(export.OUT.read_text(encoding="utf-8"))
    base = next(s for s in data["scenarios"] if (s["impact"], s["adoption"], s["delay"]) == ("base", 0.8, 0))
    assert base["npv_cr"][0] == pytest.approx(r["npv"], abs=1e-3)


def test_a_scenario_that_never_pays_back_is_null():
    data = json.loads(export.OUT.read_text(encoding="utf-8"))
    worst = data["scenarios"][0]
    assert (worst["impact"], worst["adoption"]) == ("low", 0.6)
    assert worst["payback_years"] is None and max(worst["npv_cr"]) < 0


@pytest.mark.skipif(not DB.exists(), reason="the filings database is local only")
def test_committed_filings_export_is_current():
    committed = json.loads(export.FILINGS_OUT.read_text(encoding="utf-8"))
    assert committed == json.loads(export.render(export.build_filings(connect())))


def test_filings_export_values():
    data = json.loads(export.FILINGS_OUT.read_text(encoding="utf-8"))
    banks = {b["ticker"]: b for b in data["banks"]}
    assert banks["JPM"]["tech_usd_m"] == [9246, 9831, 11029]
    assert banks["WFC"]["tech_usd_m"][-1] == 5203 and "5,203" in data["read_from_text"]["quote"]
    assert banks["C"]["expense_usd_m"][0] == 55970  # as restated in the FY2025 filing
    assert sum(t["n"] for t in data["eval"]["by_type"].values()) == data["eval"]["all"]["n"] == 36
