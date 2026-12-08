import Image from "next/image";
import { ArrowUpRightIcon, GithubLogoIcon } from "@phosphor-icons/react/dist/ssr";
import d from "@/data/diagnostic.json";
import { MaturityBars, PriorityScatter, Tornado, crore } from "./charts";
import { FilingsSearch } from "./search";
import screenshot from "@/public/overview.png";

const REPO = "https://github.com/nightraven4545/Prime";
const src = (path: string) => `${REPO}/blob/HEAD/${path}`;

const h = d.headline;
const best = d.dimensions.reduce((a, b) => (b.score > a.score ? b : a));
const gated = d.dimensions.filter((x) => x.gated).map((x) => x.name.toLowerCase());
const impact = d.sensitivity[0];
const WAVES = [
  { wave: 0, title: "Foundations", when: "Year 0" },
  { wave: 1, title: "Wave 1", when: "Starts now" },
  { wave: 2, title: "Wave 2", when: "From year 1" },
  { wave: 3, title: "Wave 3", when: "From year 2" },
];

const CHECKS = [
  {
    title: "Citation check",
    body: "Every quote must appear word for word in the source passage, and the figure must appear in the quote.",
    file: "src/prime/agent/verify.py",
  },
  {
    title: "Query safety",
    body: "The model may run one read-only query on approved tables, with a row limit. Anything else is refused first.",
    file: "src/prime/agent/sqlguard.py",
  },
  {
    title: "Number reading",
    body: "Brackets, dashes and scales from thousand to crore are parsed by tested rules, where silent errors start.",
    file: "src/prime/ingest/normalize.py",
  },
  {
    title: "Uncertainty",
    body: "Accuracy is reported with a resampled 95% interval, so a small test is not read as a precise one.",
    file: "src/prime/evals/metrics.py",
  },
];

export default function Home() {
  return (
    <>
      <header className="sticky top-0 z-10 border-b border-line bg-bg/90 backdrop-blur">
        <nav className="mx-auto flex h-16 max-w-6xl items-center justify-between px-4 md:px-8" aria-label="Main">
          <a href="#top" className="font-semibold tracking-tight">Prime</a>
          <div className="flex items-center gap-5 text-sm md:gap-7">
            <a href="#diagnostic" className="hidden text-muted hover:text-fg sm:inline">Diagnostic</a>
            <a href="#search" className="text-muted hover:text-fg">Search</a>
            <a href="#method" className="hidden text-muted hover:text-fg sm:inline">Method</a>
            <a href={REPO} aria-label="View on GitHub" className="text-muted hover:text-fg">
              <GithubLogoIcon size={20} aria-hidden />
            </a>
          </div>
        </nav>
      </header>

      <main id="top" className="mx-auto max-w-6xl px-4 md:px-8">
        <section className="grid items-center gap-10 pt-12 pb-16 md:pt-20 lg:grid-cols-[6fr_5fr] lg:gap-12 [&>*]:min-w-0">
          <div>
            <h1 className="text-4xl leading-[1.08] font-semibold tracking-tight md:text-5xl lg:text-[2.85rem]">
              Where AI pays off in a bank, and what it is worth.
            </h1>
            <p className="mt-5 max-w-[46ch] text-lg leading-relaxed text-muted">
              A maturity diagnostic, a ranked business case and a search over bank 10-Ks that shows its sources.
            </p>
            <div className="mt-8 flex flex-wrap gap-3">
              <a href="#search"
                className="inline-flex h-11 items-center rounded-[8px] bg-accent px-5 text-sm font-medium text-on-accent transition active:translate-y-px">
                Try the search
              </a>
              <a href={REPO}
                className="inline-flex h-11 items-center gap-2 rounded-[8px] border border-line px-5 text-sm font-medium transition hover:border-fg/40 active:translate-y-px">
                <GithubLogoIcon size={18} aria-hidden /> View on GitHub
              </a>
            </div>
          </div>
          <Image src={screenshot} alt="The diagnostic's overview page: maturity score, use cases ready now, portfolio value and payback for Sample Bank"
            // ponytail: unoptimized because /_next/image 404s under Vercel Services (beta); one 310 KB PNG.
            // Drop it once the optimiser is served there, to get resized WebP.
            preload unoptimized
            className="h-auto w-full rounded-[8px] border border-line shadow-[0_24px_60px_-30px_rgb(24_24_27/0.35)]" />
        </section>

        <section aria-label="Headline results" className="border-t border-line py-10">
          <dl className="grid grid-cols-2 gap-x-6 gap-y-8 lg:grid-cols-4">
            {[
              [`${h.maturity.toFixed(1)} of 5`, `AI maturity, ${h.maturity_level.toLowerCase()}`],
              [`${h.ready_now} of ${h.use_cases}`, "Use cases ready to start now"],
              [crore(h.npv_cr), `Net present value over ${d.assumptions.horizon} years`],
              [`${h.payback_years.toFixed(1)} years`, "Payback on the full programme"],
            ].map(([value, label]) => (
              <div key={label}>
                <dt className="text-sm text-muted">{label}</dt>
                <dd className="mt-1 font-mono text-2xl tracking-tight tabular-nums md:text-3xl">{value}</dd>
              </div>
            ))}
          </dl>
          <p className="mt-8 text-sm text-muted">
            {d.bank.name} is fictional. Every figure is an illustrative assumption, at a{" "}
            {Math.round(d.assumptions.rate * 100)}% discount rate.
          </p>
        </section>

        <section id="diagnostic" className="border-t border-line py-20">
          <h2 className="text-3xl font-semibold tracking-tight">Technology leads; data and adoption hold AI back.</h2>
          <p className="mt-4 max-w-[65ch] leading-relaxed text-muted">
            {best.name} scores {best.score} of 5. {gated.length} areas sit below the gate ({gated.join("; ")}),
            so {h.use_cases - h.ready_now} of {h.use_cases} use cases wait for foundation work.
          </p>
          {/* min-w-0: grid items default to min-width:auto, which lets the scatter's scroll box widen the page */}
          <div className="mt-12 grid gap-14 lg:grid-cols-[2fr_3fr] [&>*]:min-w-0">
            <MaturityBars dimensions={d.dimensions} gate={d.gate} />
            <PriorityScatter useCases={d.use_cases} />
          </div>
        </section>

        <section className="border-t border-line py-20">
          <h2 className="text-3xl font-semibold tracking-tight">Value depends on impact, far less on cost.</h2>
          <p className="mt-4 max-w-[65ch] leading-relaxed text-muted">
            Moving every use case from its low to its high impact case takes value from{" "}
            {crore(impact.downside_cr)} to {crore(impact.upside_cr)}. Pilot results should replace those
            estimates first.
          </p>
          <div className="mt-10">
            <Tornado rows={d.sensitivity} base={h.npv_cr} />
          </div>
        </section>

        <section className="border-t border-line py-20">
          <h2 className="text-3xl font-semibold tracking-tight">Foundations first, then three delivery waves.</h2>
          <div className="mt-10 grid gap-10 md:grid-cols-2 lg:grid-cols-4 lg:gap-8">
            {WAVES.map((w) => (
              <div key={w.wave}>
                <h3 className="font-medium">{w.title}</h3>
                <p className="text-sm text-muted">{w.when}</p>
                <ul className="mt-4 space-y-3 text-sm leading-snug">
                  {d.roadmap.filter((r) => r.wave === w.wave).map((r) => <li key={r.item}>{r.item}</li>)}
                </ul>
              </div>
            ))}
          </div>
        </section>

        <section id="search" className="border-t border-line py-20">
          <h2 className="text-3xl font-semibold tracking-tight">Search fifteen bank annual reports.</h2>
          <p className="mt-4 max-w-[65ch] leading-relaxed text-muted">
            10-K filings from JPMorgan Chase, Bank of America, Citigroup, Wells Fargo and Goldman Sachs for
            fiscal 2023 to 2025. Results quote the filing text.
          </p>
          <div className="mt-10">
            <FilingsSearch />
          </div>
          <p className="mt-10 max-w-[75ch] text-sm text-muted">
            Keyword search with ranking. On a 36-question test set, the right passage is in the top 8 for 35
            questions (95% interval 0.92 to 1.00). The term list was tuned on the same set, so treat that as an
            upper bound. <a className="text-accent underline-offset-4 hover:underline" href={src("data/eval/questions.yaml")}>See the questions</a>.
          </p>
        </section>

        <section className="border-t border-line py-20">
          <h2 className="text-3xl font-semibold tracking-tight">Answers are shown only when they check out.</h2>
          <p className="mt-4 max-w-[65ch] leading-relaxed text-muted">
            Four tested rules decide whether an AI answer about a financial report can be trusted.
          </p>
          <div className="mt-10 grid gap-x-12 gap-y-10 md:grid-cols-2">
            {CHECKS.map((c) => (
              <div key={c.title} className="border-l-2 border-accent pl-5">
                <h3 className="font-medium">{c.title}</h3>
                <p className="mt-2 max-w-[52ch] text-sm leading-relaxed text-muted">{c.body}</p>
                <a href={src(c.file)} className="mt-3 inline-flex items-center gap-1 font-mono text-xs text-accent hover:underline">
                  {c.file} <ArrowUpRightIcon size={12} aria-hidden />
                </a>
              </div>
            ))}
          </div>
        </section>

        <section id="method" className="border-t border-line py-20">
          <div className="max-w-[65ch]">
            <h2 className="text-3xl font-semibold tracking-tight">Method and limits.</h2>
            <p className="mt-4 leading-relaxed text-muted">
              Scores average 24 questions across six areas. Use cases are ranked by how ready their two key
              areas are, then valued as baseline × impact × adoption, ramped up and discounted.
            </p>
            <ul className="mt-6 list-disc space-y-2 pl-5 text-sm leading-relaxed text-muted">
              <li>Impact per use case is an estimate and the weakest input; it moves the answer most.</li>
              <li>Use cases are valued one at a time, so overlaps between them are not netted off.</li>
              <li>Cash flows are pre-tax, and there is no comparison with peer banks yet.</li>
            </ul>
            <a href={src("docs/method.md")} className="mt-6 inline-flex items-center gap-1 text-sm text-accent hover:underline">
              Read the full method <ArrowUpRightIcon size={14} aria-hidden />
            </a>
          </div>
        </section>
      </main>

      <footer className="border-t border-line">
        <div className="mx-auto flex max-w-6xl flex-col gap-2 px-4 py-8 text-sm text-muted md:flex-row md:justify-between md:px-8">
          <p>{d.bank.name} is fictional; figures are illustrative.</p>
          <p>Open source under the MIT licence.</p>
        </div>
      </footer>
    </>
  );
}
