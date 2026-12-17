import type { Metadata } from "next";
import Image from "next/image";
import f from "@/data/filings.json";
import { EvalChart, Figure, Table } from "../charts";
import { REPO, percent, src } from "../format";
import overview from "@/public/overview.png";
import { Checks } from "./checks";

export const metadata: Metadata = {
  title: "How it was built",
  alternates: { canonical: "/build" },
  description: "How Prime was built: six milestones, the search evaluation, and three checks you can run.",
};

const MILESTONES = [
  { commit: "193df4f", date: "2026-11-14", title: "The model came first", body: "Maturity scores, use-case ranking and the business case, with tests for every financial formula." },
  { commit: "4d90c5a", date: "2026-11-14", title: "Something people could open", body: "A Streamlit app and a memo generator on top of the model." },
  { commit: "bd046e2", date: "2026-11-16", title: "Checks before any AI", body: "Tested rules for citations, queries and numbers, written before the assistant that will need them." },
  { commit: "b11b2c2", date: "2026-11-18", title: "One app, several pages", body: "The diagnostic returned as a full app, with the checks and the method beside it." },
  { commit: "178acdc", date: "2026-12-02", title: "Real filings", body: "Fifteen 10-Ks split into searchable passages, and 42 questions to measure the search." },
  { commit: "56de6dd", date: "2026-12-08", title: "Live on the web", body: "A Next.js site and a Python search service, deployed together as one project." },
];

const TYPES = [
  { name: "Look up a figure", score: f.eval.by_type.lookup },
  { name: "Calculate", score: f.eval.by_type.calc },
  { name: "Explain in words", score: f.eval.by_type.qualitative },
  { name: "All questions", score: f.eval.all },
];

const day = new Intl.DateTimeFormat("en-GB", { day: "numeric", month: "long", year: "numeric", timeZone: "UTC" });
const H2 = "max-w-[26ch] text-3xl leading-tight font-semibold tracking-tight md:text-4xl";
const LEAD = "mt-4 max-w-[62ch] leading-relaxed text-muted";

export default function Build() {
  const all = f.eval.all;
  return (
    <main className="mx-auto max-w-6xl px-4 md:px-8">
      <section className="pt-12 pb-20 md:pt-20">
        <h1 className="max-w-[18ch] text-4xl leading-[1.06] font-semibold tracking-tight md:text-5xl">Model first, checks second, AI last.</h1>
        <p className="mt-5 max-w-[52ch] text-lg leading-relaxed text-muted">
          Each part is tested before the next one relies on it. The AI step that writes answers is planned, not built.
        </p>

        <ol className="mt-14 border-l border-line md:ml-40">
          {MILESTONES.map((m) => (
            <li key={m.commit} className="relative pb-10 pl-6 last:pb-0 md:pl-10">
              <span aria-hidden className="absolute top-2 -left-[5px] size-2.5 rounded-full bg-accent ring-4 ring-bg" />
              <time dateTime={m.date} className="text-sm text-muted md:absolute md:top-0.5 md:right-full md:pr-8 md:whitespace-nowrap">{day.format(new Date(m.date))}</time>
              <h2 className="text-lg font-medium">{m.title}</h2>
              <p className="mt-1 max-w-[58ch] leading-relaxed text-muted">{m.body}</p>
              <a href={`${REPO}/commit/${m.commit}`} className="mt-2 inline-block text-sm text-accent hover:underline">
                View commit <span className="font-mono">{m.commit}</span>
              </a>
            </li>
          ))}
        </ol>
      </section>

      <section id="evaluation" className="border-t border-line py-20 md:py-28">
        <h2 className={H2}>The search finds the right passage for {all.hits} of {all.n} questions.</h2>
        <p className={LEAD}>
          {/* Measured by switching each step off in src/prime/retrieval/search.py and rerunning the evaluation. */}
          Plain keyword search found 20. Leaving out the bank&rsquo;s own name raised that to 24, and adding the name each bank
          gives its technology line raised it to {all.hits}.
        </p>
        <div className="mt-12 grid gap-12 lg:grid-cols-[7fr_4fr] lg:gap-16 [&>*]:min-w-0">
          <div>
            <Figure title={`Questions with the right passage in the top ${f.eval.k}`} note="Dots show the measured rate; bands show the 95% Wilson interval.">
              <EvalChart rows={TYPES} />
            </Figure>
            <Table caption="Search results by question type" head={["Question type", "Found", "95% interval"]}
              rows={TYPES.map((t) => [t.name, `${t.score.hits} of ${t.score.n}`, `${percent(t.score.low)} to ${percent(t.score.high)}`])} />
          </div>
          <div>
            <h3 className="font-medium">How far to trust this</h3>
            <ul className="mt-4 space-y-4 text-sm leading-relaxed text-muted">
              <li><span className="text-fg">It is an upper bound.</span> The search terms were tuned on the same questions that score it.</li>
              <li><span className="text-fg">The answers need a second reader.</span> Nobody has independently reviewed the expected answers yet.</li>
              <li><span className="text-fg">It measures search, not answers.</span> The step where a model writes a reply is planned, not built.</li>
              <li><span className="text-fg">Six questions are not scored here.</span> The filings do not answer them, so there is no passage to find.</li>
            </ul>
            <a href={src("data/eval/questions.yaml")} className="mt-5 inline-block text-sm text-accent hover:underline">Read the {f.eval.questions} questions</a>
          </div>
        </div>
      </section>

      <section id="checks" className="border-t border-line py-20 md:py-28">
        <h2 className={H2}>Try the checks.</h2>
        <p className={LEAD}>
          An AI answer about a filing should pass all three before anyone sees it. These forms call the same tested Python.
        </p>
        <div className="mt-12"><Checks /></div>
      </section>

      <section className="border-t border-line py-20 md:py-28">
        <h2 className={H2}>Where it started.</h2>
        <figure className="mt-10">
          {/* unoptimized: the image optimizer is not served under Vercel Services. */}
          <Image src={overview} unoptimized alt="The earlier Streamlit app: maturity 2.3 of 5, four use cases ready now, value of ₹626 crore and payback in 2.1 years"
            className="h-auto w-full max-w-4xl rounded-[8px] border border-line" />
          <figcaption className="mt-3 text-sm text-muted">The Streamlit app that came before this site. It runs the same model.</figcaption>
        </figure>
      </section>
    </main>
  );
}
