"use client";

import { useState } from "react";
import { MagnifyingGlassIcon } from "@phosphor-icons/react";
import { BANKS } from "./format";

type Passage = {
  id: string;
  company: string;
  fiscal_year: number;
  section_path: string[];
  is_table: boolean;
  text: string;
};
type State =
  | { kind: "idle" }
  | { kind: "loading" }
  | { kind: "done"; query: string; results: Passage[] }
  | { kind: "error"; message: string };

const YEARS = [2025, 2024, 2023];
const EXAMPLES = [
  { q: "technology expense", company: "JPM", year: "2024" },
  { q: "generative AI", company: "C", year: "2024" },
  { q: "use AI to improve efficiency", company: "WFC", year: "2025" },
];
const MAX_TABLE_ROWS = 12;

export function FilingsSearch() {
  const [q, setQ] = useState("");
  const [company, setCompany] = useState("");
  const [year, setYear] = useState("");
  const [state, setState] = useState<State>({ kind: "idle" });

  async function run(query = q, bank = company, fy = year) {
    if (!query.trim()) return;
    setState({ kind: "loading" });
    const params = new URLSearchParams({ q: query.trim(), k: "8" });
    if (bank) params.set("company", bank);
    if (fy) params.set("year", fy);
    try {
      const res = await fetch(`/api/search?${params}`);
      const body = await res.json().catch(() => null);
      if (!res.ok) {
        const detail = typeof body?.detail === "string" ? body.detail : "The search could not run. Try again.";
        setState({ kind: "error", message: detail });
        return;
      }
      setState({ kind: "done", query, results: body as Passage[] });
    } catch {
      setState({ kind: "error", message: "The search service could not be reached. Check your connection and try again." });
    }
  }

  const field = "h-10 w-full rounded-[8px] border border-line bg-bg px-3 text-sm text-fg";
  return (
    <div>
      <form
        role="search"
        className="grid gap-4 md:grid-cols-[1fr_12rem_8rem_auto] md:items-end"
        onSubmit={(e) => {
          e.preventDefault();
          run();
        }}
      >
        <div className="grid gap-2">
          <label htmlFor="q" className="text-sm">Question or keywords</label>
          <input id="q" value={q} onChange={(e) => setQ(e.target.value)} maxLength={200} required
            className={field} autoComplete="off" />
        </div>
        <div className="grid gap-2">
          <label htmlFor="bank" className="text-sm">Bank</label>
          <select id="bank" value={company} onChange={(e) => setCompany(e.target.value)} className={field}>
            <option value="">All banks</option>
            {Object.entries(BANKS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
          </select>
        </div>
        <div className="grid gap-2">
          <label htmlFor="year" className="text-sm">Fiscal year</label>
          <select id="year" value={year} onChange={(e) => setYear(e.target.value)} className={field}>
            <option value="">All years</option>
            {YEARS.map((y) => <option key={y} value={y}>{y}</option>)}
          </select>
        </div>
        <button type="submit" disabled={state.kind === "loading"}
          className="inline-flex h-10 items-center justify-center gap-2 rounded-[8px] bg-accent px-5 text-sm font-medium text-on-accent transition active:translate-y-px disabled:opacity-60">
          <MagnifyingGlassIcon size={16} weight="bold" aria-hidden />
          Search
        </button>
      </form>

      <div className="mt-4 flex flex-wrap items-center gap-2 text-sm">
        <span className="text-muted">Try:</span>
        {EXAMPLES.map((ex) => (
          <button key={ex.q} type="button"
            className="rounded-[8px] border border-line px-3 py-1.5 transition hover:border-accent active:translate-y-px"
            onClick={() => {
              setQ(ex.q); setCompany(ex.company); setYear(ex.year);
              run(ex.q, ex.company, ex.year);
            }}>
            {BANKS[ex.company as keyof typeof BANKS]}, {ex.q}, {ex.year}
          </button>
        ))}
      </div>

      <div className="mt-8" aria-live="polite" aria-busy={state.kind === "loading"}>
        {state.kind === "loading" && (
          <ul className="space-y-6" aria-label="Loading results">
            {[0, 1, 2].map((i) => (
              <li key={i} className="space-y-3">
                <div className="h-3 w-48 animate-pulse rounded-[8px] bg-subtle motion-reduce:animate-none" />
                <div className="h-16 animate-pulse rounded-[8px] bg-subtle motion-reduce:animate-none" />
              </li>
            ))}
          </ul>
        )}
        {state.kind === "error" && (
          <p role="alert" className="rounded-[8px] border border-[var(--viz-down)] px-4 py-3 text-sm">
            {state.message}
          </p>
        )}
        {state.kind === "done" && state.results.length === 0 && (
          <p className="text-sm text-muted">
            No passages matched. Try fewer words, another year, or all banks.
          </p>
        )}
        {state.kind === "done" && state.results.length > 0 && (
          <>
            <p className="mb-5 text-sm text-muted">
              {state.results.length === 1 ? "1 passage" : `Top ${state.results.length} passages`}, best match first
            </p>
            <ol className="divide-y divide-line">
              {state.results.map((p) => <Result key={p.id} p={p} query={state.query} />)}
            </ol>
          </>
        )}
      </div>
    </div>
  );
}

/** Mark the words of the query in the text. Short words are skipped unless they are capitals, such as AI. */
function Highlight({ text, query }: { text: string; query: string }) {
  const words = (query.match(/[\p{L}\p{N}]+/gu) ?? []).filter((w) => w.length > 3 || /^\p{Lu}{2,}$/u.test(w));
  if (!words.length) return text;
  // The search stems words, so a match may continue past the query word: "expense" also marks "expenses".
  const parts = text.split(new RegExp(`\\b((?:${words.join("|")})\\w{0,3})\\b`, "gi"));
  return parts.map((part, i) => (i % 2 ? <mark key={i} className="rounded-[2px] bg-accent/15 text-fg">{part}</mark> : part));
}

function Result({ p, query }: { p: Passage; query: string }) {
  const where = [BANKS[p.company as keyof typeof BANKS] ?? p.company, `FY${p.fiscal_year}`].join(" ");
  const section = p.section_path.join(", ");
  return (
    <li className="py-5 first:pt-0">
      <p className="text-sm">
        <span className="font-medium">{where}</span>
        {section && <span className="text-muted">, {section}</span>}
      </p>
      {p.is_table ? <PassageTable text={p.text} query={query} /> : (
        <p className="mt-2 max-w-[75ch] text-sm leading-relaxed text-muted"><Highlight text={p.text} query={query} /></p>
      )}
    </li>
  );
}

function PassageTable({ text, query }: { text: string; query: string }) {
  const lines = text.split("\n");
  const rows = lines.filter((l) => l.includes(" | "));
  const caption = lines.filter((l) => !l.includes(" | ")).join(" ");
  const shown = rows.slice(0, MAX_TABLE_ROWS);
  return (
    <div className="mt-2 overflow-x-auto">
      <table className="text-sm">
        {caption && <caption className="mb-1 text-left text-muted">{caption}</caption>}
        <tbody>
          {shown.map((row, i) => (
            <tr key={i}>
              {row.split(" | ").map((cell, j) => (
                <td key={j} className={`py-1 pr-4 ${j ? "text-right font-mono tabular-nums" : ""}`}><Highlight text={cell} query={query} /></td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
      {rows.length > shown.length && (
        <p className="mt-1 text-xs text-muted">{rows.length - shown.length} more rows in the filing.</p>
      )}
    </div>
  );
}
