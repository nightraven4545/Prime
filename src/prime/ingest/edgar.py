"""Download large US banks' 10-K filings and XBRL company facts from SEC EDGAR into data/raw/.

The SEC asks every client to identify itself. Put SEC_USER_AGENT="Your Name you@example.com" in .env, then:

    uv run --env-file .env python -m prime.ingest.edgar

Files already on disk are never fetched again.
"""

import json
import os
import re
import sys
import time
import urllib.request
from datetime import date
from pathlib import Path
from typing import Any

from prime.ingest.normalize import fiscal_year

RAW = Path(__file__).resolve().parents[3] / "data" / "raw"
BANKS = {"JPM": 19617, "BAC": 70858, "C": 831001, "WFC": 72971, "GS": 886982}
FISCAL_YEARS = range(2023, 2026)
YEAR_END_MONTH = 12  # all five banks report to 31 December
PAUSE_S = 0.15  # the SEC allows at most 10 requests per second
# The 10-K text can span several files: an exhibit 13 annual report, or main-document parts such as
# wfc-20251231.htm plus wfc-20251231_d2.htm, of which the filing list names only one.
_EX13 = re.compile(r"ex-?13.*\.htm$|^[a-z]+-\d{8}(_d\d+)?\.htm$", re.I)


def fetch(url: str, dest: Path, user_agent: str) -> Path:
    """Download url to dest unless it exists, via a temporary file so a failed download leaves nothing."""
    if dest.exists():
        return dest
    request = urllib.request.Request(url, headers={"User-Agent": user_agent})
    with urllib.request.urlopen(request, timeout=60) as response:
        body = response.read()
    dest.parent.mkdir(parents=True, exist_ok=True)
    part = dest.with_name(dest.name + ".part")
    part.write_bytes(body)
    part.replace(dest)
    time.sleep(PAUSE_S)
    return dest


def annual_reports(columns: dict[str, list[Any]]) -> list[dict[str, Any]]:
    """Original 10-K filings (not amendments) whose period ends in FISCAL_YEARS, from one column-wise page."""
    rows = [dict(zip(columns, values, strict=True)) for values in zip(*columns.values(), strict=True)]
    return [
        r
        for r in rows
        if r["form"] == "10-K"
        and r["reportDate"]
        and fiscal_year(date.fromisoformat(r["reportDate"]), YEAR_END_MONTH) in FISCAL_YEARS
    ]


def download(user_agent: str, raw: Path = RAW) -> list[dict[str, Any]]:
    """Fetch every bank's filings into raw/<ticker>/ and write raw/manifest.json describing them."""
    manifest = []
    for ticker, cik in BANKS.items():
        cik10 = f"{cik:010d}"
        # ponytail: submissions.json is cached forever, so filings made after the first run are not seen;
        # delete the file to refresh.
        subs_path = fetch(
            f"https://data.sec.gov/submissions/CIK{cik10}.json", raw / ticker / "submissions.json", user_agent
        )
        submissions = json.loads(subs_path.read_text(encoding="utf-8"))
        fetch(
            f"https://data.sec.gov/api/xbrl/companyfacts/CIK{cik10}.json",
            raw / ticker / "companyfacts.json",
            user_agent,
        )
        # "recent" covers only months for banks that file daily; older filings are in extra pages.
        pages = [submissions["filings"]["recent"]]
        earliest_filing = f"{min(FISCAL_YEARS) + 1}-01-01"  # FY2023 10-Ks are filed in early 2024
        for page in submissions["filings"]["files"]:
            if page["filingTo"] >= earliest_filing:
                url = f"https://data.sec.gov/submissions/{page['name']}"
                path = fetch(url, raw / ticker / page["name"], user_agent)
                pages.append(json.loads(path.read_text(encoding="utf-8")))
        filings = {f["accessionNumber"]: f for page in pages for f in annual_reports(page)}
        for filing in sorted(filings.values(), key=lambda f: f["reportDate"]):
            accession = filing["accessionNumber"].replace("-", "")
            base = f"https://www.sec.gov/Archives/edgar/data/{cik}/{accession}"
            folder = raw / ticker / accession
            index = json.loads(
                fetch(f"{base}/index.json", folder / "index.json", user_agent).read_text(encoding="utf-8")
            )
            exhibits = [item["name"] for item in index["directory"]["item"] if _EX13.search(item["name"])]
            documents = list(dict.fromkeys([filing["primaryDocument"], *exhibits]))
            for name in documents:
                fetch(f"{base}/{name}", folder / name, user_agent)
            period_end = date.fromisoformat(filing["reportDate"])
            manifest.append(
                {
                    "ticker": ticker,
                    "cik": cik,
                    "name": submissions["name"],
                    "accession": filing["accessionNumber"],
                    "form": filing["form"],
                    "fiscal_year": fiscal_year(period_end, YEAR_END_MONTH),
                    "period_end": filing["reportDate"],
                    "filed": filing["filingDate"],
                    "folder": f"{ticker}/{accession}",
                    "documents": documents,
                }
            )
            print(f"{ticker} FY{manifest[-1]['fiscal_year']}: {', '.join(documents)}")
    (raw / "manifest.json").write_text(json.dumps(manifest, indent=2), encoding="utf-8")
    return manifest


def main() -> None:
    user_agent = os.environ.get("SEC_USER_AGENT", "").strip()
    if "@" not in user_agent or "example.com" in user_agent:
        sys.exit('Set SEC_USER_AGENT="Your Name you@example.com" in .env; the SEC refuses anonymous clients.')
    manifest = download(user_agent)
    print(f"{len(manifest)} filings in {RAW / 'manifest.json'}")


if __name__ == "__main__":
    main()
