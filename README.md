# Prime: AI value diagnostic for banks

**Prime is an open-source tool that shows where AI pays off in a bank, and what it is worth.** It scores a bank's AI maturity, ranks 18 AI use cases by value and feasibility, builds the business case, and sets out a delivery roadmap. It also searches 15 annual reports from five large US banks.

[![Tests](https://github.com/nightraven4545/Prime/actions/workflows/ci.yml/badge.svg)](https://github.com/nightraven4545/Prime/actions/workflows/ci.yml) [![Licence: MIT](https://img.shields.io/badge/licence-MIT-1f66be)](LICENSE) ![Python 3.12](https://img.shields.io/badge/python-3.12-1f66be)

**[Open the live site](https://prime-lyart-eta.vercel.app)** · [Try the business case](https://prime-lyart-eta.vercel.app/#explorer) · [See how it was built](https://prime-lyart-eta.vercel.app/build)

<a href="https://prime-lyart-eta.vercel.app">
<picture>
  <source media="(prefers-color-scheme: dark)" srcset="docs/img/site-dark.png">
  <img src="docs/img/site-light.png" width="100%" alt="Prime home page with a column chart of technology spend at JPMorgan Chase, Citigroup, Bank of America, Wells Fargo and Goldman Sachs, fiscal 2023 to 2025">
</picture>
</a>

## Key findings

- **Five US banks spent $35.3 billion on technology in fiscal 2025**, up 14% in two years. That was 6% to 17% of each bank's non-interest expense.
- **Mentions of AI in their annual reports tripled**, from 23 passages for fiscal 2023 to 69 for fiscal 2025.
- **Four of 18 AI use cases can start now** at the example bank. The other 14 wait for work on data or adoption.
- **The example programme is worth ₹626 crore over five years** and pays back in 2.1 years. Impact per use case drives that value far more than cost does.

The bank figures come from 10-K filings. The example bank is fictional, and its figures are illustrative assumptions.

## How much do US banks spend on technology?

JPMorgan Chase spent the most in fiscal 2025, at $11.0 billion. Wells Fargo's spending grew fastest, up 33% since fiscal 2023. Citigroup's took the largest share of its expenses, at 17.1%.

| Bank (links to fiscal 2025 10-K) | Fiscal 2023 | Fiscal 2025 | Growth | Share of non-interest expense, 2025 | Passages mentioning AI, 2023 → 2025 |
|---|--:|--:|--:|--:|--:|
| [JPMorgan Chase](https://www.sec.gov/Archives/edgar/data/19617/000162828026008131/jpm-20251231.htm) | $9.2bn | $11.0bn | +19% | 11.5% | 2 → 12 |
| [Citigroup](https://www.sec.gov/Archives/edgar/data/831001/000083100126000011/c-20251231.htm) | $9.1bn | $9.4bn | +3% | 17.1% | 3 → 15 |
| [Bank of America](https://www.sec.gov/Archives/edgar/data/70858/000007085826000157/bac-20251231.htm) | $6.7bn | $7.5bn | +11% | 10.7% | 9 → 20 |
| [Wells Fargo](https://www.sec.gov/Archives/edgar/data/72971/000007297126000133/wfc-20251231_d2.htm) | $3.9bn | $5.2bn | +33% | 9.5% | 2 → 6 |
| [Goldman Sachs](https://www.sec.gov/Archives/edgar/data/886982/000088698226000091/gs-20251231.htm) | $1.9bn | $2.2bn | +13% | 5.8% | 7 → 16 |
| **All five** | **$30.9bn** | **$35.3bn** | **+14%** | **11.3%** | **23 → 69** |

Source: 10-K filings from [SEC EDGAR](https://www.sec.gov/edgar), read in December 2026. Banks define the technology line differently: Wells Fargo's, for example, also covers telecommunications and equipment. Passage counts measure mentions of AI, not spending on it.

<a href="https://prime-lyart-eta.vercel.app/#diagnostic">
<picture>
  <source media="(prefers-color-scheme: dark)" srcset="docs/img/spending-dark.png">
  <img src="docs/img/spending-light.png" width="100%" alt="Line chart of technology spend at five US banks, fiscal 2023 to 2025: JPMorgan up 19%, Citi 3%, Bank of America 11%, Wells Fargo 33% and Goldman Sachs 13%">
</picture>
</a>

## What does Prime do?

1. **Scores AI maturity.** Twenty-four questions across strategy, talent, operating model, technology, data and adoption give a score from 1 to 5.
2. **Ranks AI use cases.** Eighteen banking use cases, from KYC document extraction to fraud scoring, are placed by value and feasibility.
3. **Builds the business case.** It works out cash flows, net present value and payback, and shows which assumptions matter most.
4. **Plans the roadmap.** Foundation work comes first, then three waves of use cases, each with a milestone.
5. **Searches bank filings.** Keyword search over 20,026 passages returns the filing text itself, with its bank, year and section.

It is for strategy and transformation teams who need a first view of AI's value, analysts who want a model they can inspect, and people who build AI tools for finance.

## Which AI use cases should a bank start with?

Start with use cases that rely on the bank's strongest areas. At the example bank those are document extraction for account opening and KYC, a coding assistant for software engineers, automated testing and code migration, and cloud spend optimisation. They lean on technology, its strongest area (3.25 of 5), and avoid data and adoption, its weakest (1.75 each).

<a href="https://prime-lyart-eta.vercel.app/#diagnostic">
<picture>
  <source media="(prefers-color-scheme: dark)" srcset="docs/img/priorities-dark.png">
  <img src="docs/img/priorities-light.png" width="100%" alt="Scatter chart of 18 AI use cases by feasibility and net present value; KYC documents, coding assistant, testing and cloud spend are in wave 1 and can start now">
</picture>
</a>

## How is the value of AI in a bank calculated?

Each use case earns a yearly benefit equal to its baseline cost or revenue, times expected impact, times adoption. Prime ramps that benefit up over time, subtracts build and running costs, and discounts the cash flows at 12%. Use cases that depend on a weak area wait for the work that fixes it.

On the [live site](https://prime-lyart-eta.vercel.app/#explorer) you can change impact, adoption, the discount rate and the start date. In the weakest case the programme never pays back within five years.

<a href="https://prime-lyart-eta.vercel.app/#explorer">
<picture>
  <source media="(prefers-color-scheme: dark)" srcset="docs/img/business-case-dark.png">
  <img src="docs/img/business-case-light.png" width="100%" alt="Business case explorer with sliders for impact, adoption and discount rate, showing a net present value of ₹626 crore, payback in 2.1 years and a cumulative cash flow curve">
</picture>
</a>

```mermaid
flowchart LR
  Q[24 answers] --> D[Score maturity<br/>diagnostic.py]
  D --> P[Rank use cases<br/>prioritize.py]
  P --> B[Value them<br/>business_case.py]
  B --> R[Sequence them<br/>roadmap.py]
  R --> X[Export<br/>export.py]
  X --> W[Website]
```

The formulas, assumptions and limits are in [Method and limits](docs/method.md).

## How do you check an AI answer about a financial report?

Prime tests three things before an answer should be trusted. You can [try each check](https://prime-lyart-eta.vercel.app/build#checks) on the site.

| Check | What must be true |
|---|---|
| Is the citation real? | The quote appears word for word in the source, and the figure appears in the quote |
| Is the query safe? | It only reads, uses approved tables and returns at most 200 rows |
| Is the number read correctly? | Brackets, dashes and scales such as lakh, million and crore are handled explicitly |

<a href="https://prime-lyart-eta.vercel.app/build#checks">
<picture>
  <source media="(prefers-color-scheme: dark)" srcset="docs/img/checks-dark.png">
  <img src="docs/img/checks-light.png" width="100%" alt="Citation check on a Wells Fargo passage: the quote is found in the passage, but the figure 5302 is not in the quote, so it fails">
</picture>
</a>

## How accurate is the filings search?

The right passage is in the top 8 results for 35 of 36 test questions (95% interval: 86% to 100%). Plain keyword search found 20. Treat 35 as an upper bound: the search terms were tuned on the same questions, and nobody has independently reviewed the expected answers yet.

The step where an AI model writes an answer is planned, not built. Today the site returns the matching passages.

```mermaid
flowchart LR
  E[15 10-K filings] --> G[Download<br/>edgar.py]
  G --> T[Index 20,026 passages<br/>store.py]
  T --> S[Search<br/>search.py]
  S --> A[Write an answer<br/>planned]
  A --> V[Check it<br/>verify.py]
  S --> M[Evaluate<br/>evals/run.py]
  style A stroke-dasharray: 5 5
```

## How do I run Prime?

The [live site](https://prime-lyart-eta.vercel.app) needs no setup. To change every input yourself, run the full Streamlit app with [uv](https://docs.astral.sh/uv/). It needs no API key or internet access.

```bash
git clone https://github.com/nightraven4545/Prime.git
cd Prime
uv sync --extra app
uv run streamlit run app.py
```

<details>
<summary>Run the website and the filings search</summary>

Start the API and the website in two terminals:

```bash
uv run python -m uvicorn api.main:app --port 8000
```

```bash
npm --prefix web install
npm --prefix web run dev
```

Search also needs the filings index, built once. SEC EDGAR asks who is downloading, so first put `SEC_USER_AGENT="Your Name your@email"` in a `.env` file. Then run:

```bash
uv run --env-file .env python -m prime.ingest.edgar
uv run python -m prime.store
```

Run the tests, linting and type checks with `make check`.

</details>

<details>
<summary>Project layout</summary>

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

</details>

## Frequently asked questions

### Is the data real?

The figures for JPMorgan Chase, Citigroup, Bank of America, Wells Fargo and Goldman Sachs come from their 10-K filings. Sample Bank, used in the diagnostic, is fictional. Its figures are round numbers that show how the model behaves.

### Can I use my own bank's numbers?

Yes. Change the answers and assumptions in the Streamlit app, or edit the questionnaire, bank baselines and use-case library in `data/`.

### Does Prime need an AI model or an API key?

No. The scoring, the financial model, the search and the checks are ordinary Python.

### Where do the impact estimates come from?

They are assumptions, with a low, base and high case for each use case. They are the largest source of uncertainty, so replace them first with measured pilot results.

### What are the limits of the model?

Use cases are valued one at a time, so any overlap between them is counted twice. Figures are pre-tax and leave out inflation and any value after year five.

### Can it be used outside banking?

The method is general. Another sector needs its own use-case library and baselines.

## Built with

Python, pandas, Pydantic, sqlglot, SQLite, FastAPI, Next.js, React, Tailwind CSS, Streamlit and Plotly.

## Licence

[MIT](LICENSE)
