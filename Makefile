.PHONY: check test lint types app
check: lint types test
test:
	uv run python -m pytest -q
lint:
	uv run python -m ruff check . && uv run python -m ruff format --check .
types:
	uv run python -m mypy
app:
	uv run python -m streamlit run app.py
