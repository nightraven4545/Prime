import json
from typing import get_args

import pytest
from fastapi.testclient import TestClient
from test_filings import _raw

from api import main
from prime import export
from prime.ingest.edgar import BANKS
from prime.store import build


@pytest.fixture
def client(tmp_path, monkeypatch):
    db = tmp_path / "filings.db"
    build(_raw(tmp_path), db).close()
    monkeypatch.setattr(main, "DB", db)
    return TestClient(main.app)


def test_search_returns_ranked_passages_and_caches(client):
    r = client.get("/api/search", params={"q": "technology spend", "company": "JPM", "year": 2024})
    assert r.status_code == 200
    hits = r.json()
    assert hits and hits[0]["company"] == "JPM" and "9,831" in hits[0]["text"]
    assert "s-maxage" in r.headers["cache-control"]


@pytest.mark.parametrize(
    "params",
    [
        {"q": ""},
        {"q": "x" * 201},
        {"q": "tech", "company": "HSBC"},
        {"q": "tech", "year": 2019},
        {"q": "tech", "k": 0},
        {"q": "tech", "k": 21},
    ],
)
def test_search_rejects_bad_input(client, params):
    assert client.get("/api/search", params=params).status_code == 422


def test_bank_choices_match_the_downloaded_banks():
    assert set(get_args(main.Bank)) == set(BANKS)


def test_missing_index_is_a_clear_503(tmp_path, monkeypatch):
    monkeypatch.setattr(main, "DB", tmp_path / "absent.db")
    monkeypatch.setattr(main, "DOWNLOADED", tmp_path / "also-absent.db")
    monkeypatch.delenv("FILINGS_DB_URL", raising=False)
    r = TestClient(main.app).get("/api/search", params={"q": "technology"})
    assert r.status_code == 503 and "not configured" in r.json()["detail"]


def test_committed_diagnostic_export_is_current():
    committed = json.loads(export.OUT.read_text(encoding="utf-8"))
    assert committed == json.loads(export.render()), "run `uv run python -m prime.export`"


# --- checks ---

PASSAGE = "Technology expense was $4,512 million in 2025."


@pytest.mark.parametrize(
    ("path", "body", "expected"),
    [
        ("citation", {"passage": PASSAGE, "quote": "expense was $4,512 million", "value": 4512},
         {"quote_found": True, "number_found": True}),
        ("citation", {"passage": PASSAGE, "quote": "expense was $4,215 million", "value": 4512},
         {"quote_found": False, "number_found": False}),
        ("sql", {"sql": "select value from facts"},
         {"allowed": True, "sql": "SELECT value FROM facts LIMIT 200", "reason": None}),
        ("sql", {"sql": "drop table facts"},
         {"allowed": False, "sql": None, "reason": "only SELECT queries are allowed"}),
        ("number", {"text": "(1,234)", "caption": "(in millions)"},
         {"value": "-1234", "scale": 6, "base_units": "-1234000000"}),
        ("number", {"text": "n/a"}, {"value": None, "scale": None, "base_units": None}),
    ],
)  # fmt: skip
def test_checks(path, body, expected):
    r = TestClient(main.app).post(f"/api/checks/{path}", json=body)
    assert r.status_code == 200 and r.json() == expected


def test_sql_check_explains_an_unparseable_query_in_plain_text():
    r = TestClient(main.app).post("/api/checks/sql", json={"sql": "select (( from facts"})
    assert r.status_code == 200 and not r.json()["allowed"] and "\x1b" not in r.json()["reason"]


@pytest.mark.parametrize(
    ("path", "body"),
    [
        ("citation", {"passage": "", "quote": "x", "value": 1}),
        ("citation", {"passage": "x" * 4001, "quote": "x", "value": 1}),
        ("citation", {"passage": "x", "quote": "x", "value": "many"}),
        ("sql", {"sql": "x" * 1001}),
        ("sql", {}),
        ("number", {"text": "1" * 41}),
        ("number", {"text": "1", "caption": "x" * 201}),
    ],
)
def test_checks_reject_bad_input(path, body):
    assert TestClient(main.app).post(f"/api/checks/{path}", json=body).status_code == 422
