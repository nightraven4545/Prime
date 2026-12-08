"""Search API for the deployed site: GET /api/search over the filings passages index.

Runs as the Python service behind /api on Vercel. Locally it reads data/index/filings.db; on Vercel that
file is not deployed, so the first request downloads it from FILINGS_DB_URL (a Vercel Blob URL) into the
temp directory, where it stays while the instance is warm.
"""

import os
import shutil
import sqlite3
import tempfile
import urllib.request
from pathlib import Path
from typing import Annotated, Literal

from fastapi import FastAPI, HTTPException, Query, Response

from prime.ingest.edgar import FISCAL_YEARS
from prime.retrieval.search import search
from prime.schema import Passage
from prime.store import DB

Bank = Literal["JPM", "BAC", "C", "WFC", "GS"]  # the keys of edgar.BANKS; a test keeps them in step
DOWNLOADED = Path(tempfile.gettempdir()) / "prime-filings.db"

app = FastAPI(title="Prime filings search", docs_url=None, redoc_url=None, openapi_url=None)


def database() -> Path:
    """Path to a complete filings database, downloading it once if needed. 503 if it cannot be had."""
    if DB.exists():
        return DB
    if DOWNLOADED.exists():
        return DOWNLOADED
    url = os.environ.get("FILINGS_DB_URL")
    if not url:
        raise HTTPException(503, "The search index is not configured.")
    # ponytail: 53 MB per cold start (~1-2 s); trim to the passages table if cold starts hurt.
    part = DOWNLOADED.with_name(f"{DOWNLOADED.name}.{os.getpid()}.part")
    try:
        with urllib.request.urlopen(url, timeout=60) as source, part.open("wb") as target:
            shutil.copyfileobj(source, target)
        part.replace(DOWNLOADED)  # atomic: a request never sees a half-written file
    except OSError as e:
        part.unlink(missing_ok=True)
        raise HTTPException(503, "The search index could not be loaded. Try again shortly.") from e
    return DOWNLOADED


@app.get("/api/search", response_model=list[Passage])
def search_filings(
    response: Response,
    q: Annotated[str, Query(min_length=1, max_length=200)],
    company: Bank | None = None,
    year: Annotated[int | None, Query(ge=min(FISCAL_YEARS), le=max(FISCAL_YEARS))] = None,
    k: Annotated[int, Query(ge=1, le=20)] = 8,
) -> list[Passage]:
    conn = sqlite3.connect(f"file:{database().as_posix()}?mode=ro", uri=True)
    try:
        results = search(conn, q, company, year, k)
    finally:
        conn.close()
    # The index never changes between deploys, so identical queries can be served from the CDN.
    response.headers["Cache-Control"] = "public, max-age=300, s-maxage=86400"
    return results


@app.get("/api/health")
def health() -> dict[str, bool]:
    return {"ok": True}
