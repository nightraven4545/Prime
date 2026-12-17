"""API for the deployed site: GET /api/search over the filings passages index, and POST /api/checks/*.

Runs as the Python service behind /api on Vercel. Locally it reads data/index/filings.db; on Vercel that
file is not deployed, so the first request downloads it from FILINGS_DB_URL (a Vercel Blob URL) into the
temp directory, where it stays while the instance is warm.

The checks only compute on the text they are sent: no query is run and the database is never opened.
"""

import os
import shutil
import sqlite3
import tempfile
import urllib.request
from pathlib import Path
from typing import Annotated, Literal

from fastapi import FastAPI, HTTPException, Query, Response
from pydantic import BaseModel, Field

from prime.agent.sqlguard import guard
from prime.agent.verify import number_check, quote_check
from prime.ingest.edgar import FISCAL_YEARS
from prime.ingest.normalize import caption_scale, parse_number
from prime.retrieval.search import search
from prime.schema import Answer, Citation, Passage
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


class CitationCheck(BaseModel):
    passage: str = Field(min_length=1, max_length=4000)
    quote: str = Field(min_length=1, max_length=1000)
    value: float = Field(allow_inf_nan=False)


class SqlCheck(BaseModel):
    sql: str = Field(min_length=1, max_length=1000)


class NumberCheck(BaseModel):
    text: str = Field(min_length=1, max_length=40)
    caption: str = Field(default="", max_length=200)


@app.post("/api/checks/citation")
def check_citation(body: CitationCheck) -> dict[str, bool]:
    passage = Passage(id="p", company="", fiscal_year=0, form="", section_path=[], text=body.passage)
    cited = [Citation(passage_id="p", quote=body.quote)]
    answer = Answer(answerable=True, text="", value=body.value, citations=cited)
    return {"quote_found": quote_check(answer, {"p": passage}), "number_found": number_check(answer)}


@app.post("/api/checks/sql")
def check_sql(body: SqlCheck) -> dict[str, str | bool | None]:
    """Say whether the agent's gate would let this query through. The query is parsed, never run."""
    try:
        return {"allowed": True, "sql": guard(body.sql), "reason": None}
    except ValueError as e:
        return {"allowed": False, "sql": None, "reason": str(e)}


@app.post("/api/checks/number")
def check_number(body: NumberCheck) -> dict[str, str | int | None]:
    value, scale = parse_number(body.text), caption_scale(body.caption)
    return {
        "value": None if value is None else f"{value:f}",
        "scale": scale,
        "base_units": None if value is None else f"{value.scaleb(scale or 0):f}",
    }


@app.get("/api/health")
def health() -> dict[str, bool]:
    return {"ok": True}
