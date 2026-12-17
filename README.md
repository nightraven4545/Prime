# AI Value Diagnostic for Banks

An interactive tool that estimates where AI creates value in a bank: it scores AI maturity, ranks AI use cases by value and feasibility, builds the business case (NPV, payback, sensitivity) and lays out a delivery roadmap. It also searches 15 bank annual reports, and includes small, tested checks that decide whether an AI-generated answer about a report can be trusted.

**[Open the live site](https://prime-lyart-eta.vercel.app)** or read [how it was built](https://prime-lyart-eta.vercel.app/build).

[![The site's opening screen: technology spend at five US banks, fiscal 2023 to 2025](docs/img/site.png)](https://prime-lyart-eta.vercel.app)

The charts of US banks use figures from their 10-K filings. The diagnostic uses a fictional bank, and every figure for it is an illustrative assumption.

## Results at a glance

| What | Result | How far to trust it |
|---|---|---|
| Technology spend at five US banks, fiscal 2025 | $35.3bn, 6% to 17% of each bank's non-interest expense | Read from 10-K filings; each bank defines the line a little differently |
| 10-K passages that mention AI, all five banks | 23 in fiscal 2023, 69 in fiscal 2025 | Counts mentions, not spending |
| Value of 18 AI use cases for the sample bank | ₹626 crore over five years, payback in 2.1 years | Illustrative assumptions |
| Search finds the right passage in its top 8 | 35 of 36 questions (95% interval 86% to 100%) | An upper bound: the search was tuned on the same questions, and nobody has independently reviewed the expected answers yet |

## What does it do?

1. **Maturity assessment.** Twenty-four questions across six areas (strategy, talent, operating model, technology, data, adoption) give a score from 1 to 5 and show which areas hold AI back.
2. **Use-case prioritisation.** Eighteen banking AI use cases, from KYC document extraction to fraud scoring and relationship-manager assistants, are placed by value and feasibility and grouped into delivery waves.
3. **Business case.** Cash flows, net present value and payback for the portfolio, with a sensitivity chart showing which assumptions matter most.
4. **Roadmap.** Foundation work first, then use cases by wave, each with a milestone and a success measure.

Every input can be changed in the app, and every page updates.

## Who is it for?

- **Strategy and transformation teams** who need a first, structured view of AI opportunities and their economics.
- **Analysts** who want a transparent model they can inspect and adapt, rather than a black box.
- **People building AI assistants for finance** who want simple, testable rules for when an answer can be trusted.

## What does the example show?

For the fictional Sample Bank, a mid-sized private-sector bank:

- Technology is the strongest area (3.25 of 5); data and adoption fall below the threshold (1.75 each).
- Four technology-led use cases can start now; fourteen wait on data or adoption foundations.
- The full programme is worth ₹626 crore in net present value over five years and pays back in 2.1 years.
- Three use cases do not pay back within five years and are marked to hold.
- The result depends most on how much impact each use case delivers and how widely it is adopted; build cost matters far less.

![Priorities page: use cases plotted by value and feasibility, coloured by delivery wave](docs/img/priorities.png)

## How does it work?

| Step | In plain terms |
|---|---|
| Score maturity | Average the answers for each area; flag any area below 2 out of 5 |
| Rank use cases | Rate each one by how ready the two areas it depends on are, adjusted for complexity |
| Value them | Yearly benefit = baseline cost or revenue × expected impact × adoption, ramped up over time, minus build and running costs |
| Sequence them | Use cases blocked by a weak area wait for the foundation work that fixes it |

```mermaid
flowchart LR
  Q[24 answers<br/>questionnaire.yaml] --> D[Score maturity<br/>diagnostic.py]
  D --> P[Rank use cases<br/>prioritize.py]
  U[18 use cases<br/>use-case library] --> P
  P --> B[Value them<br/>business_case.py]
  B --> R[Sequence them<br/>roadmap.py]
  R --> X[Export results<br/>export.py]
  X --> W[Website<br/>web/]
  R --> S[Streamlit app<br/>app.py]
```

The full formulas, assumptions and limits are in [Method and limits](docs/method.md), which is also a page in the app.

![Business case page: assumptions, value and payback, cash flow by year and a sensitivity chart](docs/img/business-case.png)

## How does the filings assistant work?

Everything except the dashed step is built and tested. The step where an AI model writes an answer is planned; today the site returns the matching passages themselves.

```mermaid
flowchart LR
  E[SEC EDGAR<br/>15 10-Ks] --> G[Download<br/>ingest/edgar.py]
  G --> T[Split and index<br/>20,026 passages, store.py]
  T --> S[Keyword search<br/>retrieval/search.py]
  S --> A[Write an answer<br/>planned]
  A --> V[Check quotes and figures<br/>agent/verify.py]
  S --> M[Evaluate on 42 questions<br/>evals/run.py]
  style A stroke-dasharray: 5 5
```

## How are AI answers checked before they are trusted?

When an AI system answers a question from a financial report, it should show its source and its figure should be traceable. You can [try the first three checks](https://prime-lyart-eta.vercel.app/build#checks) on the site:

- **Is the citation real?** The quoted text must appear word for word in the source, and the figure must appear in the quote.
- **Is the database query safe?** The AI may only read, from approved tables, with a row limit. Deleting data or reading files is refused.
- **Is the number read correctly?** Brackets, dashes and table scales such as thousand, lakh, million and crore are handled explicitly.
- **How sure are we?** Test accuracy is shown with a confidence interval, so a small test is not mistaken for a precise one.

![Checks page: a citation check showing the quote and figure both verified](docs/img/checks.png)

## How do I run it?

The [live site](https://prime-lyart-eta.vercel.app) needs no setup. To run the full Streamlit app, where every input can be changed, with [uv](https://docs.astral.sh/uv/):

```bash
uv sync --extra app
uv run streamlit run app.py
```

Or with pip: `pip install -e ".[app]"` then `streamlit run app.py`. No API key or internet access is needed.

To run the website, start the API and the front end in two terminals. Search also needs the filings index, built once: put `SEC_USER_AGENT="Your Name your@email"` in a `.env` file, which SEC EDGAR asks for, then run `uv run --env-file .env python -m prime.ingest.edgar` and `uv run python -m prime.store`. The rest works without it.

```bash
uv run python -m uvicorn api.main:app --port 8000
npm --prefix web install && npm --prefix web run dev
```

To run the tests, linting and type checks: `make check`.

## How is the project organised?

```text
src/prime/        the model, the filings pipeline, the checks and the evaluation
  agent/          answer checks: citations and SQL
  ingest/         EDGAR download, number and scale parsing
  retrieval/      search over the filings
  evals/          metrics and the evaluation run
api/              search and check endpoints (FastAPI)
web/              the website (Next.js)
app.py, views/    the Streamlit app
data/             questionnaire, bank baselines, use-case library, evaluation questions
docs/             method, limits and screenshots
tests/            tests for the formulas, checks, exports and API
```

## What is in progress?

The answering step of the filings assistant: an AI model that replies to questions about banks' technology and AI spending, cites the exact passages it used, and declines when the reports do not say. The search, the checks and the evaluation questions it needs are built; the model step is not, so there are no results for answer quality, cost or failures yet.

## What are the limits?

- The sample bank and the impact of each use case are assumptions, not benchmarks.
- Use cases are valued one at a time, so overlaps between them are not netted off.
- Figures are pre-tax and there is no comparison with peer banks yet.

## Frequently asked questions

**Is the data real?**
Partly. The figures for JPMorgan Chase, Bank of America, Citigroup, Wells Fargo and Goldman Sachs come from their 10-K filings. Sample Bank, used for the diagnostic, is fictional and its figures are round numbers chosen to illustrate how the model behaves.

**Can I use my own numbers?**
Yes. Change the answers and assumptions in the app, or edit the files in `data/` (questionnaire, bank baselines, use-case library).

**Does it need an AI model or an API key?**
No. All scoring and financial calculations are ordinary Python and run offline.

**Where do the impact estimates come from?**
They are stated as low, base and high cases for each use case. The sensitivity chart shows they are the largest source of uncertainty, so they are the first thing to replace with measured pilot results.

**Can it be used outside banking?**
The method is general. The use-case library and baselines are written for a bank, so another sector needs its own versions of those two files.

**How was it built?**
In Python, with a FastAPI service and a Next.js site on top, and tests for the financial formulas and each check. An AI coding assistant was used to write code and first drafts; the design, assumptions and review are the author's.

## Built with

Python · pandas · NumPy · Pydantic · sqlglot · SQLite · FastAPI · Next.js · React · Tailwind CSS · Motion · Streamlit · Plotly · pytest · Ruff · mypy

## Licence

[MIT](LICENSE)
