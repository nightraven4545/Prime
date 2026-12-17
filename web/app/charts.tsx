import type { ReactNode } from "react";
import type diagnostic from "@/data/diagnostic.json";
import type filings from "@/data/filings.json";
import { SHORT, crore, percent, usdBn } from "./format";

/* Marks are HTML placed by percentage, with SVG only for lines, so text keeps its size on a phone.
   Each chart is one image to a screen reader; the table beside it carries every value. */

type Dimension = (typeof diagnostic.dimensions)[number];
type UseCase = (typeof diagnostic.use_cases)[number];
type Bank = (typeof filings.banks)[number];
type EvalScore = typeof filings.eval.all;

const WAVE_COLOR = ["", "var(--viz-1)", "var(--viz-2)", "var(--viz-3)"];
const YEAR_COLOR = ["var(--viz-year-1)", "var(--viz-year-2)", "var(--viz-year-3)"];
const last = <T,>(xs: T[]) => xs[xs.length - 1];

// ---------- shared parts ----------

export function Figure({ title, note, children }: { title: string; note?: ReactNode; children: ReactNode }) {
  return (
    <figure>
      <figcaption className="text-sm font-medium">{title}</figcaption>
      <div className="mt-5">{children}</div>
      {note && <p className="mt-4 text-xs leading-relaxed text-muted">{note}</p>}
    </figure>
  );
}

function Legend({ items }: { items: [string, string][] }) {
  return (
    <ul className="mb-4 flex flex-wrap gap-x-5 gap-y-1 text-sm" aria-hidden>
      {items.map(([name, color]) => (
        <li key={name} className="flex items-center gap-2">
          <span className="size-2.5 rounded-[2px]" style={{ background: color }} />
          {name}
        </li>
      ))}
    </ul>
  );
}

/** A tooltip for the nearest `group`. It opens toward the chart's centre, so the edges never clip it. */
function Tip({ x, below, value, label }: { x: number; below?: boolean; value: string; label: string }) {
  const side = x > 66 ? "right-0" : x < 34 ? "left-0" : "left-1/2 -translate-x-1/2";
  return (
    <span className={`pointer-events-none absolute z-10 hidden w-max max-w-56 rounded-[8px] border border-line bg-bg px-3 py-2 text-left text-xs shadow-[0_8px_24px_-12px_rgb(24_24_27/0.4)] group-hover:block ${side} ${below ? "top-full mt-1" : "bottom-full mb-1"}`}>
      <span className="block font-medium">{value}</span>
      <span className="block text-muted">{label}</span>
    </span>
  );
}

/** A dot at (x, y) percent from the top left, with a 28px hover area around it. */
export function Dot({ x, y, color, size = 12, value, label, className = "", children }: {
  x: number; y: number; color: string; size?: number; value: string; label: string; className?: string; children?: ReactNode;
}) {
  return (
    <span className={`group absolute grid size-7 -translate-1/2 place-items-center hover:z-10 ${className}`} style={{ left: `${x}%`, top: `${y}%` }}>
      <span className="rounded-full ring-2 ring-bg transition-transform group-hover:scale-125" style={{ width: size, height: size, background: color }} />
      {children}
      <Tip x={x} below={y < 25} value={value} label={label} />
    </span>
  );
}

/** Lines drawn in percent units, stretched to the plot with an even stroke. */
export function Lines({ children, className = "" }: { children: ReactNode; className?: string }) {
  return (
    <svg viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden className={`absolute inset-0 size-full overflow-visible [&_*]:[vector-effect:non-scaling-stroke] ${className}`}>
      {children}
    </svg>
  );
}

export function Table({ caption, head, rows }: { caption: string; head: string[]; rows: (string | number)[][] }) {
  return (
    <details className="mt-5 text-sm">
      <summary className="cursor-pointer text-accent">Show the table<span className="sr-only">: {caption}</span></summary>
      <div className="mt-3 overflow-x-auto">
        <table className="w-full text-left">
          <caption className="sr-only">{caption}</caption>
          <thead className="text-muted">
            <tr className="border-b border-line">
              {head.map((h, i) => (
                <th key={h} scope="col" className={`py-2 pr-3 font-normal last:pr-0 ${i ? "text-right" : ""}`}>{h}</th>
              ))}
            </tr>
          </thead>
          <tbody>
            {rows.map((row) => (
              <tr key={row[0]}>
                {row.map((cell, i) => i === 0
                  ? <th key={i} scope="row" className="py-1.5 pr-3 font-normal">{cell}</th>
                  : <td key={i} className="py-1.5 pr-3 text-right font-mono tabular-nums last:pr-0">{cell}</td>)}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </details>
  );
}

// ---------- 10-K charts ----------

/** Technology spend by bank, three fiscal years side by side. */
export function TechColumns({ banks, years }: { banks: Bank[]; years: number[] }) {
  const max = Math.max(...banks.flatMap((b) => b.tech_usd_m));
  return (
    <div>
      <Legend items={years.map((y, i) => [`FY${y}`, YEAR_COLOR[i]])} />
      <div role="img" aria-label={`Technology spend by bank, fiscal ${years[0]} to ${last(years)}. ${banks.map((b) => `${SHORT[b.ticker]} ${usdBn(last(b.tech_usd_m))}`).join(", ")} in fiscal ${last(years)}.`}>
        <div className="grid h-64 grid-cols-5 border-b border-line pt-8 md:h-80">
          {banks.map((b, i) => (
            <div key={b.ticker} className="flex h-full items-end justify-center gap-[2px]">
              {b.tech_usd_m.map((v, j) => (
                <div key={years[j]} className="group relative flex w-[clamp(12px,3.4vw,22px)] items-end hover:z-10" style={{ height: `${(v / max) * 100}%` }}>
                  <div className="grow-y size-full rounded-t-[4px] group-hover:brightness-110" style={{ background: YEAR_COLOR[j], animationDelay: `${i * 70 + j * 40}ms` }} />
                  {j === years.length - 1 && (
                    <span className="absolute right-1/2 bottom-full mb-1.5 translate-x-1/2 text-sm font-medium whitespace-nowrap group-hover:invisible">{usdBn(v)}</span>
                  )}
                  <Tip x={i * 25} value={`$${v.toLocaleString("en-US")}m`} label={`${SHORT[b.ticker]}, FY${years[j]}`} />
                </div>
              ))}
            </div>
          ))}
        </div>
        <div className="mt-2 grid grid-cols-5 text-center text-xs text-muted sm:text-sm">
          {banks.map((b) => <span key={b.ticker}>{SHORT[b.ticker]}</span>)}
        </div>
      </div>
    </div>
  );
}

/** Horizontal bars with the value at the end; an optional reference line and lighter remainder. */
function Bars({ rows, gate, label }: {
  label: string; gate?: { at: number; name: string };
  rows: { key: string; name: string; note?: string; pct: number; restPct?: number; value: string; tip: [string, string] }[];
}) {
  return (
    <div role="img" aria-label={label} className={`relative space-y-5 ${gate ? "pt-6" : ""}`}>
      {rows.map((r, i) => (
        <div key={r.key} className="grid grid-cols-[6.5rem_1fr_4rem] items-center gap-3 text-sm sm:grid-cols-[9rem_1fr_4rem]">
          <span>
            {r.name}
            {r.note && <span className="block text-xs text-muted">{r.note}</span>}
          </span>
          <span className="group relative flex h-6 items-center gap-[2px] hover:z-10">
            <span className="grow-x h-5 rounded-r-[4px] group-hover:brightness-110" style={{ width: `${r.pct}%`, background: "var(--viz-1)", animationDelay: `${i * 70}ms` }} />
            {r.restPct !== undefined && (
              <span className="grow-x h-5 rounded-r-[4px] bg-line" style={{ width: `${r.restPct}%`, animationDelay: `${i * 70}ms` }} />
            )}
            <Tip x={10} below={i === 0} value={r.tip[0]} label={r.tip[1]} />
          </span>
          <span className="text-right tabular-nums">{r.value}</span>
        </div>
      ))}
      {gate && (
        <div aria-hidden className="pointer-events-none absolute inset-y-0 right-[4.75rem] left-[7.25rem] sm:left-[9.75rem]">
          <span className="absolute inset-y-0 border-l-[1.5px] border-dashed border-muted" style={{ left: `${gate.at}%` }}>
            <span className="absolute -top-0.5 left-2 text-xs whitespace-nowrap text-muted">{gate.name}</span>
          </span>
        </div>
      )}
    </div>
  );
}

/** Technology as a part of each bank's total non-interest expense, latest year. */
export function SpendShare({ banks, years }: { banks: Bank[]; years: number[] }) {
  const max = Math.max(...banks.map((b) => last(b.expense_usd_m)));
  return (
    <div>
      <Legend items={[["Technology", "var(--viz-1)"], ["All other non-interest expense", "var(--line)"]]} />
      <Bars label={`Technology spend within non-interest expense, fiscal ${last(years)}`}
        rows={banks.map((b) => {
          const tech = last(b.tech_usd_m), all = last(b.expense_usd_m);
          return {
            key: b.ticker, name: SHORT[b.ticker], value: usdBn(tech),
            pct: (tech / max) * 100, restPct: ((all - tech) / max) * 100,
            tip: [`${((tech / all) * 100).toFixed(1)}% of expense`, `${usdBn(tech)} of ${usdBn(all)}`],
          };
        })} />
    </div>
  );
}

const PLOT = "relative h-[min(52vh,24rem)] min-h-72";

/** Technology spend per bank, first to last year, each line named at its end. */
export function TechSlope({ banks, years }: { banks: Bank[]; years: number[] }) {
  const L = 16, R = 66, top = 12000;
  const x = (i: number) => L + (i / (years.length - 1)) * (R - L);
  const y = (v: number) => 94 - (v / top) * 88;
  // JPMorgan and Citi start 1.5% apart, so their first labels are nudged off each other.
  const nudge: Record<string, string> = { JPM: "-90%", C: "-10%" };
  return (
    <div role="img" className={`mb-8 ${PLOT}`} aria-label={`Technology spend by bank, fiscal ${years[0]} to ${last(years)}; every bank ends higher than it started.`}>
      {years.map((yr, i) => (
        <span key={yr} className="absolute top-0 bottom-0 border-l border-line" style={{ left: `${x(i)}%` }}>
          <span className="absolute top-full -translate-x-1/2 pt-1 text-xs whitespace-nowrap text-muted">FY{yr}</span>
        </span>
      ))}
      <Lines className="wipe">
        {banks.map((b) => (
          <polyline key={b.ticker} fill="none" stroke="var(--viz-1)" strokeWidth={2} strokeLinejoin="round"
            points={b.tech_usd_m.map((v, i) => `${x(i)},${y(v)}`).join(" ")} />
        ))}
      </Lines>
      {banks.map((b) => {
        const first = b.tech_usd_m[0], end = last(b.tech_usd_m);
        return (
          <div key={b.ticker} className="fade">
            <span className="absolute text-xs text-muted tabular-nums" style={{ right: `${100 - L + 3}%`, top: `${y(first)}%`, transform: `translateY(${nudge[b.ticker] ?? "-50%"})` }}>
              {usdBn(first)}
            </span>
            {b.tech_usd_m.map((v, i) => (
              <Dot key={years[i]} x={x(i)} y={y(v)} color="var(--viz-1)" size={10} value={`$${v.toLocaleString("en-US")}m`} label={`${SHORT[b.ticker]}, FY${years[i]}`} />
            ))}
            <span className="absolute -translate-y-1/2 text-sm leading-tight" style={{ left: `${R + 4}%`, top: `${y(end)}%` }}>
              <span className="block font-medium">{SHORT[b.ticker]}</span>
              <span className="block text-xs text-muted tabular-nums">{usdBn(end)}, +{percent(end / first - 1)}</span>
            </span>
          </div>
        );
      })}
    </div>
  );
}

/** Passages mentioning AI per 10-K, one row per bank, one dot per year. */
export function AiDots({ banks, years }: { banks: Bank[]; years: number[] }) {
  const max = Math.max(...banks.flatMap((b) => b.ai_passages)) * 1.1;
  const x = (v: number) => (v / max) * 100;
  return (
    <div>
      <Legend items={years.map((y, i) => [`FY${y}`, YEAR_COLOR[i]])} />
      <div role="img" aria-label="Passages mentioning AI in each bank's 10-K by fiscal year; every bank rises in both years." className="space-y-2">
        {banks.map((b) => (
          <div key={b.ticker} className="grid grid-cols-[5.5rem_1fr_2rem] items-center gap-3 text-sm sm:grid-cols-[7rem_1fr_2rem]">
            <span>{SHORT[b.ticker]}</span>
            <span className="relative h-12">
              <span className="absolute inset-x-0 top-1/2 border-t border-line" />
              <span className="grow-x absolute top-1/2 h-[3px] -translate-y-1/2 rounded-full bg-muted/40"
                style={{ left: `${x(b.ai_passages[0])}%`, width: `${x(last(b.ai_passages)) - x(b.ai_passages[0])}%` }} />
              {b.ai_passages.map((v, i) => (
                <Dot key={years[i]} x={x(v)} y={50} color={YEAR_COLOR[i]} size={14} className="fade" value={`${v} passages`} label={`${SHORT[b.ticker]}, FY${years[i]}`} />
              ))}
            </span>
            <span className="text-right tabular-nums">{last(b.ai_passages)}</span>
          </div>
        ))}
      </div>
    </div>
  );
}

// ---------- diagnostic charts ----------

/** Maturity by area: one series, so no legend; the gate is a labelled reference line. */
export function MaturityBars({ dimensions, gate }: { dimensions: Dimension[]; gate: number }) {
  return (
    <Bars label={`AI maturity by area, scored 1 to 5. ${dimensions.filter((d) => d.gated).map((d) => d.name).join(" and ")} fall below the gate of ${gate}.`}
      gate={{ at: (gate / 5) * 100, name: `Gate, ${gate}` }}
      rows={dimensions.map((d) => ({
        key: d.id, name: d.name, note: d.gated ? "Below the gate" : undefined, pct: (d.score / 5) * 100,
        value: d.score.toFixed(2), tip: [`${d.score.toFixed(2)} of 5`, d.gated ? "Below the gate" : `${(d.score - gate).toFixed(2)} above the gate`],
      }))} />
  );
}

// Wave 1 is the point of the chart, so its four marks are named. Phones leave the names to the tooltip and table.
const NAMED: Record<string, { text: string; below?: boolean }> = {
  UC03: { text: "KYC documents" },
  UC05: { text: "Coding assistant", below: true },
  UC06: { text: "Testing", below: true },
  UC08: { text: "Cloud spend", below: true },
};

/** Value (NPV) against feasibility, coloured by delivery wave (three hues: the all-pairs-validated cap). */
export function PriorityScatter({ useCases }: { useCases: UseCase[] }) {
  const x0 = 1.25, x1 = 3.5, y0 = -50, y1 = 150;
  const x = (v: number) => ((v - x0) / (x1 - x0)) * 100;
  const y = (v: number) => 100 - ((v - y0) / (y1 - y0)) * 100;
  return (
    <div>
      <Legend items={[1, 2, 3].map((w) => [w === 1 ? "Wave 1, starts now" : `Wave ${w}`, WAVE_COLOR[w]])} />
      <div role="img" aria-label="Use cases by feasibility and net present value. The four in wave 1 are feasible now and worth the most." className="pb-10 pl-10">
        <div className={PLOT}>
          {[-50, 0, 50, 100, 150].map((t) => (
            <span key={t} className={`absolute inset-x-0 border-t ${t === 0 ? "border-muted/60" : "border-line"}`} style={{ top: `${y(t)}%` }}>
              <span className="absolute right-full -translate-y-1/2 pr-2 text-xs text-muted tabular-nums">{t}</span>
            </span>
          ))}
          {[1.5, 2, 2.5, 3, 3.5].map((t) => (
            <span key={t} className="absolute top-full -translate-x-1/2 pt-2 text-xs text-muted tabular-nums" style={{ left: `${x(t)}%` }}>{t.toFixed(1)}</span>
          ))}
          <span className="absolute top-full right-0 left-0 pt-7 text-center text-xs text-muted">Feasibility, 1 to 5</span>
          {useCases.toReversed().map((u) => (
            <Dot key={u.id} x={x(u.feasibility)} y={y(u.npv_cr)} color={WAVE_COLOR[u.wave]} size={u.wave === 1 ? 16 : 11} className="fade"
              value={`${crore(u.npv_cr)}, feasibility ${u.feasibility.toFixed(2)}`} label={`${u.name} (wave ${u.wave})`}>
              {NAMED[u.id] && (
                <span className={`absolute hidden text-xs font-medium whitespace-nowrap group-hover:invisible sm:block ${NAMED[u.id].below ? "top-full -mt-1" : "bottom-full -mb-1"}`}>
                  {NAMED[u.id].text}
                </span>
              )}
            </Dot>
          ))}
        </div>
      </div>
    </div>
  );
}

/** One-at-a-time sensitivity around the base case: diverging pair, downside red, upside blue. */
export function Tornado({ rows, base }: { rows: typeof diagnostic.sensitivity; base: number }) {
  const lo = Math.min(...rows.map((r) => r.downside_cr), base);
  const hi = Math.max(...rows.map((r) => r.upside_cr), base);
  const at = (v: number) => ((v - lo) / (hi - lo)) * 100;
  return (
    <div>
      <Legend items={[["Low case", "var(--viz-down)"], ["High case", "var(--viz-1)"]]} />
      <ul className="space-y-4">
        {rows.map((r) => (
          <li key={r.driver} className="grid gap-2 text-sm md:grid-cols-[15rem_1fr_9rem] md:items-center md:gap-4">
            <span>{r.driver}</span>
            <span aria-hidden className="relative h-5">
              <span className="absolute inset-y-0 rounded-l-[4px]"
                style={{ left: `${at(r.downside_cr)}%`, width: `calc(${at(base) - at(r.downside_cr)}% - 1px)`, background: "var(--viz-down)" }} />
              <span className="absolute inset-y-0 rounded-r-[4px]"
                style={{ left: `calc(${at(base)}% + 1px)`, width: `calc(${at(r.upside_cr) - at(base)}% - 1px)`, background: "var(--viz-1)" }} />
              <span className="absolute -inset-y-1.5 border-l border-fg/50" style={{ left: `${at(base)}%` }} />
            </span>
            <span className="font-mono text-muted tabular-nums md:text-right">
              {Math.round(r.downside_cr).toLocaleString("en-IN")} to {Math.round(r.upside_cr).toLocaleString("en-IN")}
            </span>
          </li>
        ))}
      </ul>
    </div>
  );
}

// ---------- evaluation ----------

/** Hit rate by question type: a dot for the score, a bar for the 95% interval. */
export function EvalChart({ rows }: { rows: { name: string; score: EvalScore }[] }) {
  return (
    <div role="img" aria-label={rows.map((r) => `${r.name}: ${r.score.hits} of ${r.score.n}, 95% interval ${percent(r.score.low)} to ${percent(r.score.high)}`).join(". ")}>
      <div className="space-y-1">
        {rows.map((r) => {
          const rate = r.score.hits / r.score.n;
          return (
            <div key={r.name} className="grid grid-cols-[6.5rem_1fr_4.5rem] items-center gap-4 text-sm sm:grid-cols-[9rem_1fr_4.5rem]">
              <span>{r.name}</span>
              <span className="relative h-12">
                {[0, 50, 100].map((t) => <span key={t} className="absolute inset-y-0 border-l border-line" style={{ left: `${t}%` }} />)}
                <span className="absolute top-1/2 h-1.5 -translate-y-1/2 rounded-full opacity-40"
                  style={{ left: `${r.score.low * 100}%`, width: `${(r.score.high - r.score.low) * 100}%`, background: "var(--viz-1)" }} />
                <Dot x={rate * 100} y={50} color="var(--viz-1)" size={14} value={`${percent(rate)} found`} label={`95% interval ${percent(r.score.low)} to ${percent(r.score.high)}`} />
              </span>
              <span className="text-right tabular-nums">{r.score.hits} of {r.score.n}</span>
            </div>
          );
        })}
      </div>
      <div className="mt-1 grid grid-cols-[6.5rem_1fr_4.5rem] gap-4 text-xs text-muted sm:grid-cols-[9rem_1fr_4.5rem]">
        <span />
        <span className="flex justify-between"><span>0%</span><span>50%</span><span>100%</span></span>
      </div>
    </div>
  );
}
