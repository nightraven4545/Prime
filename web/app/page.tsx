import type { Metadata } from "next";
import Link from "next/link";
import { ArrowUpRightIcon, GithubLogoIcon } from "@phosphor-icons/react/dist/ssr";
import d from "@/data/diagnostic.json";
import f from "@/data/filings.json";
import { AiDots, Figure, MaturityBars, PriorityScatter, SpendShare, Table, TechColumns, TechSlope, Tornado } from "./charts";
import { Flow, Roadmap } from "./diagrams";
import { BANKS, REPO, SHORT, SITE, crore, percent, src, usdBn } from "./format";
import { Scenarios } from "./scenarios";
import { FilingsSearch } from "./search";
import { Story, type Step } from "./story";

export const metadata: Metadata = { alternates: { canonical: "/" } };

const h = d.headline;
const latest = f.years.length - 1;
const fy = f.years[latest];
const banks = f.banks.toSorted((a, b) => b.tech_usd_m[latest] - a.tech_usd_m[latest]);
const total = (year: number, key: "tech_usd_m" | "ai_passages") => banks.reduce((sum, b) => sum + b[key][year], 0);
const shares = banks.map((b) => b.tech_usd_m[latest] / b.expense_usd_m[latest]);
const growth = (b: (typeof banks)[number]) => b.tech_usd_m[latest] / b.tech_usd_m[0] - 1;
const fastest = banks.reduce((a, b) => (growth(b) > growth(a) ? b : a));
const best = d.dimensions.reduce((a, b) => (b.score > a.score ? b : a));
const gated = d.dimensions.filter((x) => x.gated);
const impact = d.sensitivity[0];
const name = (ticker: string) => BANKS[ticker as keyof typeof BANKS];
const num = (x: number) => x.toLocaleString("en-US");

const SOURCE = (
  <>
    Source: 10-K filings from SEC EDGAR. The lines are not identical: {name(f.read_from_text.ticker)}&rsquo;s also covers
    telecommunications and equipment, and its {f.read_from_text.year} figure is read from the filing text because the
    tagged data leaves it out.
  </>
);

const STEPS: Step[] = [
  {
    title: `Five US banks spent ${usdBn(total(latest, "tech_usd_m")).replace(/\.\d/, "")} on technology in a year.`,
    body: (
      <p>
        {name(banks[0].ticker)} alone reported {usdBn(banks[0].tech_usd_m[latest])} for fiscal {fy}. Technology takes
        between {percent(Math.min(...shares))} and {percent(Math.max(...shares))} of each bank&rsquo;s non-interest expense.
      </p>
    ),
    chart: <Figure title={`Technology within non-interest expense, fiscal ${fy}`} note={SOURCE}><SpendShare banks={banks} years={f.years} /></Figure>,
    table: (
      <Table caption={`Technology spend and non-interest expense, fiscal ${fy}, US$ million`} head={["Bank", "Technology, $m", "All expense, $m", "Share"]}
        rows={banks.map((b, i) => [SHORT[b.ticker], num(b.tech_usd_m[latest]), num(b.expense_usd_m[latest]), `${(shares[i] * 100).toFixed(1)}%`])} />
    ),
  },
  {
    title: "All five spend more than they did two years earlier.",
    body: (
      <p>
        {name(fastest.ticker)}&rsquo;s line grew fastest, up {percent(growth(fastest))} since fiscal {f.years[0]}. Citigroup&rsquo;s
        dipped in 2024, then passed its 2023 level.
      </p>
    ),
    chart: <Figure title="Technology spend, US$ billion" note={SOURCE}><TechSlope banks={banks} years={f.years} /></Figure>,
    table: (
      <Table caption="Technology spend by fiscal year, US$ million" head={["Bank", ...f.years.map((y) => `FY${y}, $m`)]}
        rows={banks.map((b) => [SHORT[b.ticker], ...b.tech_usd_m.map(num)])} />
    ),
  },
  {
    title: "AI is moving into the annual report.",
    body: (
      <p>
        Passages that mention AI rose at every bank, in both years: {total(0, "ai_passages")} across the five filings for
        fiscal {f.years[0]}, {total(latest, "ai_passages")} for {fy}. This counts mentions, not money.
      </p>
    ),
    chart: (
      <Figure title="Passages mentioning AI in each 10-K" note={`A passage is a paragraph group of about 200 words, or one table. Matches “AI” or “artificial intelligence” as whole words, across ${num(f.passages)} passages.`}>
        <AiDots banks={banks} years={f.years} />
      </Figure>
    ),
    table: (
      <Table caption="Passages mentioning AI by fiscal year" head={["Bank", ...f.years.map((y) => `FY${y}`)]}
        rows={banks.map((b) => [SHORT[b.ticker], ...b.ai_passages])} />
    ),
  },
  {
    title: "For a mid-sized bank, readiness decides where to start.",
    body: (
      <p>
        From here the bank is fictional. {d.bank.name} scores {best.score} of 5 on {best.name.toLowerCase()}, but{" "}
        {gated.map((g) => g.name.toLowerCase()).join(" and ")} score {gated[0].score}, below the gate of {d.gate}. Weak areas
        hold back every use case that depends on them.
      </p>
    ),
    chart: (
      <Figure title={`AI maturity of ${d.bank.name} by area, 1 to 5`} note="Illustrative answers to 24 questions, four per area.">
        <MaturityBars dimensions={d.dimensions} gate={d.gate} />
      </Figure>
    ),
    table: (
      <Table caption="AI maturity by area" head={["Area", "Score", "Gate"]}
        rows={d.dimensions.map((x) => [x.name, x.score.toFixed(2), x.gated ? "Below" : "Passes"])} />
    ),
  },
  {
    title: `${h.ready_now === 4 ? "Four" : h.ready_now} of ${h.use_cases} AI use cases can start now.`,
    body: (
      <p>
        They lean on the bank&rsquo;s stronger areas, and include its two most valuable ideas. The other{" "}
        {h.use_cases - h.ready_now} wait for foundation work on data or adoption.
      </p>
    ),
    chart: (
      <Figure title="Value against feasibility, ₹ crore" note="Value is net present value over five years. Every figure is an illustrative assumption.">
        <PriorityScatter useCases={d.use_cases} />
      </Figure>
    ),
    table: (
      <Table caption="Use cases by wave, feasibility and value" head={["Use case", "Wave", "Feasibility", "₹ crore"]}
        rows={d.use_cases.map((u) => [u.name, u.wave, u.feasibility.toFixed(2), Math.round(u.npv_cr).toLocaleString("en-IN")])} />
    ),
  },
];

// Structured data for search engines. It is built from constants, so nothing in it needs escaping.
const JSON_LD = JSON.stringify({
  "@context": "https://schema.org",
  "@type": "SoftwareSourceCode",
  name: "Prime: AI value diagnostic for banks",
  description: "Scores a bank's AI maturity, ranks AI use cases, builds the business case and searches five US banks' 10-K filings.",
  url: SITE,
  codeRepository: REPO,
  programmingLanguage: ["Python", "TypeScript"],
  license: "https://opensource.org/license/mit",
  author: { "@type": "Person", name: "nightraven4545", url: "https://github.com/nightraven4545" },
});

const H2 = "max-w-[24ch] text-3xl leading-tight font-semibold tracking-tight md:text-4xl";
const LEAD = "mt-4 max-w-[62ch] leading-relaxed text-muted";

export default function Home() {
  return (
    <main className="mx-auto max-w-6xl px-4 md:px-8">
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON_LD }} />
      <section className="grid items-center gap-12 pt-12 pb-20 md:pt-16 lg:grid-cols-[5fr_6fr] lg:gap-16 lg:pb-28 [&>*]:min-w-0">
        <div>
          <h1 className="text-4xl leading-[1.06] text-balance font-semibold tracking-tight md:text-5xl">
            Where AI pays off in a bank, and what it is worth.
          </h1>
          <p className="mt-5 max-w-[44ch] text-lg leading-relaxed text-muted">
            A data story from fifteen bank 10-Ks, and a business case you can change yourself.
          </p>
          <div className="mt-8 flex flex-wrap gap-3">
            <a href="#explorer"
              className="inline-flex h-11 items-center rounded-[8px] bg-accent px-5 text-sm font-medium text-on-accent transition hover:brightness-110 active:translate-y-px">
              Explore the model
            </a>
            <a href={REPO}
              className="inline-flex h-11 items-center gap-2 rounded-[8px] border border-line px-5 text-sm font-medium transition hover:border-fg/40 active:translate-y-px">
              <GithubLogoIcon size={18} aria-hidden /> View on GitHub
            </a>
          </div>
        </div>
        <Figure title="Technology spend reported in 10-K filings, US$ billion">
          <TechColumns banks={banks} years={f.years} />
        </Figure>
      </section>

      <section id="diagnostic" aria-label="The story in five findings" className="border-t border-line py-20 lg:py-0">
        <h2 className="sr-only">The story in five findings</h2>
        <Story steps={STEPS} />
      </section>

      <section id="explorer" className="border-t border-line py-20 md:py-28">
        <h2 className={H2}>Test the business case.</h2>
        <p className={LEAD}>
          All {h.use_cases} use cases are worth {crore(h.npv_cr)} to {d.bank.name} in the base case. Change the assumptions to
          see when that stops being true.
        </p>
        <div className="mt-12">
          <Scenarios scenarios={d.scenarios} rates={d.rates} />
        </div>
        <p className="mt-8 max-w-[75ch] text-sm text-muted">
          Every result is one of {d.scenarios.length} runs of the Python model, priced at {d.rates.length} discount rates.
          Nothing is estimated in the browser.
        </p>

        <div className="mt-20">
          <h3 className="text-2xl font-semibold tracking-tight">Value depends on impact, far less on cost.</h3>
          <p className={LEAD}>
            Moving every use case from its low to its high impact case takes value from {crore(impact.downside_cr)} to{" "}
            {crore(impact.upside_cr)}. Pilot results should replace those estimates first.
          </p>
          <div className="mt-8">
            <Figure title={`Net present value with one assumption changed, ₹ crore (base case ${Math.round(h.npv_cr)})`}>
              <Tornado rows={d.sensitivity} base={h.npv_cr} />
            </Figure>
          </div>
        </div>
      </section>

      <section className="border-t border-line py-20 md:py-28">
        <h2 className={H2}>Foundations first, then three waves.</h2>
        <p className={LEAD}>
          Data and adoption work starts on day one, beside the four use cases that do not need to wait for it.
        </p>
        <div className="mt-12">
          <Roadmap items={d.roadmap} />
        </div>
      </section>

      <section id="how" className="border-t border-line py-20 md:py-28">
        <h2 className={H2}>Two systems, one repository.</h2>
        <p className={LEAD}>Each box links to the file that does the work.</p>
        <div className="mt-12 space-y-14">
          <Flow name="The diagnostic" steps={[
            { title: "Answer", body: "24 questions across six areas", file: "data/questionnaire.yaml" },
            { title: "Score", body: "Average each area, flag those below the gate", file: "src/prime/diagnostic.py" },
            { title: "Rank", body: "Feasibility and wave for 18 use cases", file: "src/prime/prioritize.py" },
            { title: "Value", body: "Cash flows, present value, payback", file: "src/prime/business_case.py" },
            { title: "Plan", body: "Foundations, waves and milestones", file: "src/prime/roadmap.py" },
            { title: "Publish", body: "Results exported for this page", file: "src/prime/export.py" },
          ]} />
          <Flow name="The filings assistant" steps={[
            { title: "Download", body: "15 10-Ks and their tagged data from SEC EDGAR", file: "src/prime/ingest/edgar.py" },
            { title: "Index", body: `${num(f.passages)} passages in SQLite full-text search`, file: "src/prime/store.py" },
            { title: "Search", body: "Ranked by keyword, filtered by bank and year", file: "src/prime/retrieval/search.py" },
            { title: "Answer", body: "A model writes a reply that cites its passages", planned: true },
            { title: "Check", body: "Refuse any quote or figure the source lacks", file: "src/prime/agent/verify.py" },
            { title: "Evaluate", body: `${f.eval.questions} questions, scoring the search so far`, file: "src/prime/evals/run.py" },
          ]} />
        </div>
        <Link href="/build" className="mt-12 inline-flex items-center gap-1 text-sm font-medium text-accent hover:underline">
          See how it was built, and try the checks <ArrowUpRightIcon size={14} aria-hidden />
        </Link>
      </section>

      <section id="search" className="border-t border-line py-20 md:py-28">
        <h2 className={H2}>Search fifteen annual reports.</h2>
        <p className={LEAD}>
          10-K filings from {Object.values(BANKS).slice(0, -1).join(", ")} and {Object.values(BANKS).at(-1)} for fiscal{" "}
          {f.years[0]} to {fy}. Results quote the filing text.
        </p>
        <div className="mt-10">
          <FilingsSearch />
        </div>
        <p className="mt-10 max-w-[75ch] text-sm text-muted">
          On {f.eval.all.n} test questions, the right passage is in the top {f.eval.k} for {f.eval.all.hits}. The search terms
          were tuned on the same questions, so treat that as an upper bound.{" "}
          <Link className="text-accent underline-offset-4 hover:underline" href="/build#evaluation">See the results</Link>.
        </p>
      </section>

      <section id="method" className="border-t border-line py-20 md:py-28">
        <h2 className={H2}>What this model cannot tell you.</h2>
        <div className="mt-8 grid gap-x-12 gap-y-6 leading-relaxed text-muted md:grid-cols-3">
          <p><span className="font-medium text-fg">Impact is an estimate.</span> It is the weakest input and moves the answer most.</p>
          <p><span className="font-medium text-fg">Overlaps are not netted off.</span> Use cases are valued one at a time, so the total is somewhat high.</p>
          <p><span className="font-medium text-fg">Cash flows are pre-tax.</span> Inflation and value after year five are left out.</p>
        </div>
        <a href={src("docs/method.md")} className="mt-8 inline-flex items-center gap-1 text-sm font-medium text-accent hover:underline">
          Read the full method <ArrowUpRightIcon size={14} aria-hidden />
        </a>
      </section>
    </main>
  );
}
