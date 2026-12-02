import json

import pytest

from prime.agent.sqlguard import guard
from prime.evals.run import retrieval_report
from prime.ingest.edgar import annual_reports
from prime.retrieval.search import fts_query, search
from prime.store import build, facts_from_companyfacts, passages_from_html

TENK = """<html><head><title>10-K</title></head><body>
<div style="display:none"><ix:header><ix:hidden>HIDDEN XBRL 999,999</ix:hidden></ix:header></div>
<table><tr><td>Item 7.</td><td>Management's Discussion</td><td>45</td></tr></table>
<p>Item 7. Management's Discussion and Analysis</p>
<p>Technology</p>
<p>The Firm continued to invest in technology, including artificial intelligence and cloud migration,
to modernize its platforms and improve efficiency.</p>
<p>JPMorgan Chase &amp; Co./2024 Form 10-K 57</p>
<p>(in millions)</p>
<table>
<tr><td>Year ended December 31,</td><td>2024</td><td>2023</td></tr>
<tr><td>Technology, communications and equipment</td><td>$</td><td>9,831</td><td>$</td><td>9,246</td></tr>
<tr><td>Net change</td><td>(585</td><td>)</td><td></td></tr>
</table>
<p>Item 1A. Risk Factors</p>
<p>Cyber attacks could disrupt the Firm's operations and harm its reputation with clients and markets.</p>
</body></html>"""


def test_passages_split_sections_and_tables():
    passages = passages_from_html(TENK, "JPM", 2024, "JPM-2024-0")
    texts = " ".join(p.text for p in passages)
    assert "HIDDEN XBRL" not in texts and "Form 10-K 57" not in texts

    prose = next(p for p in passages if "artificial intelligence" in p.text)
    assert prose.section_path == ["Item 7. Management's Discussion and Analysis", "Technology"]

    table = next(p for p in passages if p.is_table and "9,831" in p.text)
    assert table.text.startswith("(in millions)")
    assert "Technology, communications and equipment | 9,831 | 9,246" in table.text
    assert "(585)" in table.text  # split closing bracket rejoined

    risk = passages[-1]
    assert risk.section_path == ["Item 1A. Risk Factors"]
    assert len({p.id for p in passages}) == len(passages)


def test_bullet_fragments_stay_in_one_sentence_and_long_groups_cut_at_sentence_end():
    filler = "<div>" + "Deposits rose across the businesses this year. " * 30 + "</div>"
    html = (
        "<div>Management’s discussion and analysis</div>"
        f"{filler}<div>Deposits were up 1%, reflecting:</div>"
        "<div>– net inflows in Payments,</div><div>predominantly offset by</div>"
        "<div>– a decline in CCB.</div>"
    )
    passages = passages_from_html(html, "JPM", 2024, "x")
    assert all(p.section_path == ["Management’s discussion and analysis"] for p in passages)
    joined = [p.text for p in passages if "predominantly offset by" in p.text]
    assert len(joined) == 1
    assert "net inflows in Payments, predominantly offset by – a decline in CCB." in joined[0]


def test_running_page_header_does_not_split_a_sentence():
    html = (
        "<div>Item 1A. Risk Factors</div>"
        "<div>If our risk management framework proves ineffective, including in identifying emerging risks,"
        " we could suffer unexpected losses and our</div>"
        "<div>Risk Factors</div><div>reputation could be harmed.</div>"
    )
    (passage,) = passages_from_html(html, "WFC", 2024, "x")
    assert passage.text.endswith("losses and our reputation could be harmed.")
    assert passage.section_path == ["Item 1A. Risk Factors"]


COMPANYFACTS = {
    "facts": {
        "us-gaap": {
            "CommunicationsAndInformationTechnology": {
                "units": {
                    "USD": [
                        {
                            "start": "2024-01-01",
                            "end": "2024-12-31",
                            "val": 9831000000,
                            "accn": "A1",
                            "form": "10-K",
                        },
                        {
                            "start": "2024-10-01",
                            "end": "2024-12-31",
                            "val": 2500000000,
                            "accn": "A1",
                            "form": "10-K",
                        },
                        {
                            "start": "2024-01-01",
                            "end": "2024-06-30",
                            "val": 4900000000,
                            "accn": "Q2",
                            "form": "10-Q",
                        },
                    ]
                }
            },
            "Assets": {"units": {"USD": [{"end": "2024-12-31", "val": 4e12, "accn": "A1", "form": "10-K"}]}},
        }
    }
}


def test_facts_keep_annual_10k_values_only():
    facts = facts_from_companyfacts(COMPANYFACTS, "JPM")
    assert len(facts) == 2
    tech = next(f for f in facts if f.concept == "CommunicationsAndInformationTechnology")
    assert (tech.value, tech.canonical_metric, tech.fiscal_year) == (9.831e9, "tech_expense", 2024)
    assets = next(f for f in facts if f.concept == "Assets")
    assert assets.period_start is None and assets.canonical_metric is None


def test_company_override_maps_wells_fargo_equipment_line_only():
    item = {"start": "2024-01-01", "end": "2024-12-31", "val": 4583e6, "accn": "W1", "form": "10-K"}
    data = {"facts": {"us-gaap": {"EquipmentExpense": {"units": {"USD": [item]}}}}}
    assert facts_from_companyfacts(data, "WFC")[0].canonical_metric == "tech_expense"
    assert facts_from_companyfacts(data, "JPM")[0].canonical_metric is None


def test_annual_reports_picks_original_10ks_in_range():
    recent = {
        "form": ["10-K", "10-K/A", "10-Q", "10-K", "10-K"],
        "reportDate": ["2024-12-31", "2024-12-31", "2025-03-31", "2019-12-31", "2025-12-31"],
        "accessionNumber": ["a", "b", "c", "d", "e"],
    }
    picked = annual_reports(recent)
    assert [r["accessionNumber"] for r in picked] == ["a", "e"]


def _raw(tmp_path):
    raw = tmp_path / "raw"
    for ticker, html in [
        ("JPM", TENK),
        ("GS", "<p>Item 7. MD&amp;A</p><p>" + "Goldman word filler. " * 5 + "</p>"),
    ]:
        (raw / ticker / "acc").mkdir(parents=True)
        (raw / ticker / "acc" / "10k.htm").write_text(html, encoding="utf-8")
        (raw / ticker / "companyfacts.json").write_text(json.dumps(COMPANYFACTS), encoding="utf-8")
    manifest = [
        {"ticker": t, "cik": i, "name": t, "accession": f"{t}-1", "form": "10-K", "fiscal_year": 2024,
         "period_end": "2024-12-31", "filed": "2025-02-14", "folder": f"{t}/acc", "documents": ["10k.htm"]}
        for i, t in enumerate(["JPM", "GS"])
    ]  # fmt: skip
    (raw / "manifest.json").write_text(json.dumps(manifest), encoding="utf-8")
    return raw


def test_build_search_and_guarded_fact_query(tmp_path):
    conn = build(_raw(tmp_path), tmp_path / "filings.db")

    hits = search(conn, "How much did JPMorgan spend on technology?", company="JPM", fiscal_year=2024)
    assert hits and hits[0].company == "JPM" and "Technology" in hits[0].text
    assert search(conn, "technology", company="GS") == []
    assert search(conn, "technology", fiscal_year=2023) == []
    assert search(conn, "the of and") == []  # stop words only
    assert search(conn, 'AND OR "NOT* (') == []  # FTS syntax in user text is inert, not an error

    sql = guard("SELECT value FROM facts WHERE company = 'JPM' AND canonical_metric = 'tech_expense'")
    assert conn.execute(sql).fetchall() == [(9.831e9,)]
    assert conn.execute("SELECT COUNT(*) FROM filings").fetchone() == (2,)

    question = {"id": "q1", "question": "technology spend", "company": "JPM", "fiscal_year": 2024}
    quote = "Technology, communications and   equipment | 9,831"  # whitespace differences are ignored
    n, report = retrieval_report(conn, [{**question, "gold_quotes": [quote]}])
    assert n == 1 and report["recall@8"][0] == 1.0
    with pytest.raises(ValueError, match="gold quote not found"):
        retrieval_report(conn, [{**question, "gold_quotes": ["a sentence no filing contains"]}])


def test_fts_query_quotes_words():
    assert fts_query('Revenue "growth" in 2024?') == '"revenue" OR "growth" OR "2024"'


def test_fts_query_expands_technology_to_each_banks_line_name():
    query = fts_query("How much did Citigroup's tech spend rise?", drop_bank_names=True)
    assert '"information processing and communications"' in query  # Bank of America's line
    assert '"technology communication"' in query  # Citi's "Technology/communication"
    assert '"expense"' in query
    assert '"citigroup"' not in query and '"s"' not in query
    assert '"citigroup"' in fts_query("Citigroup's tech spend")  # names kept when not filtering by bank
    assert "information processing" not in fts_query("What is it?")  # the pronoun "it" is not IT
