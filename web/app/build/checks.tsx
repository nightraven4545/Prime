"use client";

import { useState, type ReactNode } from "react";
import { CheckCircleIcon, XCircleIcon } from "@phosphor-icons/react";

type Field = { name: string; label: string; max: number; kind?: "area" | "number"; optional?: boolean };
type Reply = Record<string, string | number | boolean | null>;
type Values = Record<string, string>;
type Check = {
  id: string;
  title: string;
  body: string;
  fields: Field[];
  examples: { name: string; values: Values }[];
  show: (r: Reply) => ReactNode;
};
type State = { kind: "idle" | "loading" } | { kind: "done"; reply: Reply } | { kind: "error"; message: string };

const ROW = "Technology, telecommunications and equipment | 5,203"; // Wells Fargo's fiscal 2025 10-K

const CHECKS: Check[] = [
  {
    id: "citation",
    title: "Is the citation real?",
    body: "The quote must appear word for word in the passage, and the figure must appear in the quote.",
    fields: [
      { name: "passage", label: "Passage from the filing", max: 4000, kind: "area" },
      { name: "quote", label: "Quote in the answer", max: 1000 },
      { name: "value", label: "Figure in the answer", max: 30, kind: "number" },
    ],
    examples: [
      { name: "A true citation", values: { passage: `(in millions) 2025\n${ROW}`, quote: ROW, value: "5203" } },
      { name: "A changed figure", values: { passage: `(in millions) 2025\n${ROW}`, quote: ROW, value: "5302" } },
      { name: "An invented quote", values: { passage: `(in millions) 2025\n${ROW}`, quote: "Technology expense was 5,203", value: "5203" } },
    ],
    show: (r) => (
      <>
        <Verdict pass={!!r.quote_found}>{r.quote_found ? "The quote is in the passage." : "The quote is not in the passage."}</Verdict>
        <Verdict pass={!!r.number_found}>{r.number_found ? "The figure is in the quote." : "The figure is not in the quote."}</Verdict>
      </>
    ),
  },
  {
    id: "sql",
    title: "Is the query safe?",
    body: "One read-only SELECT, three approved tables, at most 200 rows. The query is checked here, never run.",
    fields: [{ name: "sql", label: "SQL query", max: 1000, kind: "area" }],
    examples: [
      { name: "A normal query", values: { sql: "SELECT value FROM facts WHERE company = 'JPM'" } },
      { name: "A delete", values: { sql: "DELETE FROM facts" } },
      { name: "Reading a file", values: { sql: "SELECT * FROM read_csv('/etc/passwd')" } },
    ],
    show: (r) => (
      <>
        <Verdict pass={!!r.allowed}>{r.allowed ? "Allowed. This is what would run:" : `Refused: ${r.reason}.`}</Verdict>
        {r.sql && <code className="block font-mono text-sm break-words">{r.sql}</code>}
      </>
    ),
  },
  {
    id: "number",
    title: "Is the number read correctly?",
    body: "Brackets mean negative, a dash means no value, and the table caption sets the scale.",
    fields: [
      { name: "text", label: "Number as printed", max: 40 },
      { name: "caption", label: "Table caption (optional)", max: 200, optional: true },
    ],
    examples: [
      { name: "Brackets, in millions", values: { text: "(1,234)", caption: "(in millions)" } },
      { name: "Rupees in crore", values: { text: "48.5", caption: "₹ in crore" } },
      { name: "A dash", values: { text: "-", caption: "(in millions)" } },
    ],
    show: (r) =>
      r.value === null ? (
        <Verdict pass={false}>No value. The cell is blank, a dash or not a number.</Verdict>
      ) : (
        <Verdict pass>
          Reads as <span className="font-mono">{grouped(r.base_units)}</span>
          {r.scale === null ? ". No scale found in the caption." : "."}
        </Verdict>
      ),
  },
];

/** Thousands separators on a decimal string, without the rounding a JavaScript number would add. */
const grouped = (s: Reply[string]) => String(s).replace(/^-?\d+/, (n) => n.replace(/\B(?=(\d{3})+$)/g, ","));

function Verdict({ pass, children }: { pass: boolean; children: ReactNode }) {
  const Icon = pass ? CheckCircleIcon : XCircleIcon;
  return (
    <p className="flex items-start gap-2">
      <Icon size={20} weight="fill" aria-hidden className={`mt-0.5 shrink-0 ${pass ? "text-accent" : "text-(--viz-down)"}`} />
      <span className="min-w-0 break-words">{children}</span>
    </p>
  );
}

function CheckForm({ check }: { check: Check }) {
  const [values, setValues] = useState<Values>(check.examples[0].values);
  const [state, setState] = useState<State>({ kind: "idle" });

  async function run(input: Values) {
    setState({ kind: "loading" });
    const body = Object.fromEntries(check.fields.map((f) => [f.name, f.kind === "number" ? Number(input[f.name]) : input[f.name]]));
    try {
      const res = await fetch(`/api/checks/${check.id}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
      });
      if (res.ok) setState({ kind: "done", reply: await res.json() });
      else setState({ kind: "error", message: res.status === 422 ? "That input is not accepted. Check each field and try again." : "The check could not run. Try again." });
    } catch {
      setState({ kind: "error", message: "The check service could not be reached. Check your connection and try again." });
    }
  }

  const field = "w-full rounded-[8px] border border-line bg-bg px-3 py-2 text-sm text-fg";
  return (
    <div className="grid gap-6 lg:grid-cols-[17rem_1fr] lg:gap-12 [&>*]:min-w-0">
      <div>
        <h3 className="text-lg font-medium">{check.title}</h3>
        <p className="mt-2 text-sm leading-relaxed text-muted">{check.body}</p>
      </div>
      <form className="space-y-4" onSubmit={(e) => { e.preventDefault(); run(values); }}>
        <div className="flex flex-wrap items-center gap-2 text-sm">
          <span className="text-muted">Try:</span>
          {check.examples.map((ex) => (
            <button key={ex.name} type="button" onClick={() => { setValues(ex.values); run(ex.values); }}
              className="rounded-[8px] border border-line px-3 py-1.5 transition hover:border-accent active:translate-y-px">
              {ex.name}
            </button>
          ))}
        </div>
        {check.fields.map((f) => {
          const id = `${check.id}-${f.name}`;
          const props = {
            id, className: `${field} ${f.name === "caption" || f.name === "text" || f.name === "quote" ? "" : "font-mono"}`, value: values[f.name],
            maxLength: f.max, required: !f.optional, autoComplete: "off", spellCheck: false,
            onChange: (e: { target: { value: string } }) => setValues({ ...values, [f.name]: e.target.value }),
          };
          return (
            <div key={f.name} className="grid gap-2">
              <label htmlFor={id} className="text-sm">{f.label}</label>
              {f.kind === "area" ? <textarea rows={2} {...props} /> : <input type={f.kind ?? "text"} step="any" {...props} />}
            </div>
          );
        })}
        <button type="submit" disabled={state.kind === "loading"}
          className="h-10 rounded-[8px] bg-accent px-5 text-sm font-medium text-on-accent transition hover:brightness-110 active:translate-y-px disabled:opacity-60">
          Check it
        </button>
        <div role="status" aria-busy={state.kind === "loading"} className="min-h-12 space-y-2 text-sm">
          {state.kind === "loading" && <span className="text-muted">Checking</span>}
          {state.kind === "done" && check.show(state.reply)}
          {state.kind === "error" && <Verdict pass={false}>{state.message}</Verdict>}
        </div>
      </form>
    </div>
  );
}

export function Checks() {
  return (
    <div className="space-y-16">
      {CHECKS.map((c) => <CheckForm key={c.id} check={c} />)}
    </div>
  );
}
