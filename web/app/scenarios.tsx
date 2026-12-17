"use client";

import { animate, motion, useMotionValue, useReducedMotion, useTransform } from "motion/react";
import { useEffect, useState } from "react";
import type diagnostic from "@/data/diagnostic.json";
import { Dot, Lines, Table } from "./charts";
import { crore, percent } from "./format";

type Scenario = (typeof diagnostic.scenarios)[number];

const IMPACTS = ["low", "base", "high"];
const ADOPTIONS = [0.6, 0.7, 0.8, 0.9, 1];
const BASE = { impact: "base", adoption: 0.8, rate: 0.12, delay: 0 };

// The axis holds every scenario (-296 to 2,789 crore), so moving a slider moves the line, not the scale.
const LOW = -500, HIGH = 3000;
const YEARS = [0, 1, 2, 3, 4, 5];
const x = (year: number) => (year / 5) * 100;
const y = (value: number) => ((HIGH - value) / (HIGH - LOW)) * 100;
const running = (flows: number[]) => flows.map((_, i) => flows.slice(0, i + 1).reduce((a, b) => a + b, 0));
const line = (totals: number[]) => "M" + totals.map((v, i) => `${x(i)} ${y(v).toFixed(2)}`).join("L");

const years = (p: number | null) => (p === null ? "Not within 5 years" : `${p.toFixed(1)} years`);

/** A figure that counts to its new value when a slider moves. */
function Count({ value }: { value: number }) {
  const reduce = useReducedMotion();
  const shown = useMotionValue(value);
  const text = useTransform(shown, crore);
  useEffect(() => {
    const run = animate(shown, value, { duration: reduce ? 0 : 0.5, ease: "easeOut" });
    return () => run.stop();
  }, [shown, value, reduce]);
  return <motion.span>{text}</motion.span>;
}

function Slider({ id, label, values, value, onChange }: {
  id: string; label: string; values: number[]; value: number; onChange: (v: number) => void;
}) {
  return (
    <div>
      <div className="flex items-baseline justify-between text-sm">
        <label htmlFor={id}>{label}</label>
        <output htmlFor={id} className="font-medium tabular-nums">{percent(value)}</output>
      </div>
      <input id={id} type="range" min={0} max={values.length - 1} step={1} value={values.indexOf(value)}
        aria-valuetext={percent(value)} onChange={(e) => onChange(values[Number(e.target.value)])}
        className="mt-2 h-6 w-full cursor-pointer accent-accent" />
      <div aria-hidden className="flex justify-between text-xs text-muted tabular-nums">
        <span>{percent(values[0])}</span>
        <span>{percent(values[values.length - 1])}</span>
      </div>
    </div>
  );
}

export function Scenarios({ scenarios, rates }: { scenarios: Scenario[]; rates: number[] }) {
  const [pick, setPick] = useState(BASE);
  const set = (change: Partial<typeof BASE>) => setPick((p) => ({ ...p, ...change }));
  const reduce = useReducedMotion();
  const find = (p: typeof BASE) =>
    scenarios.find((s) => s.impact === p.impact && s.adoption === p.adoption && s.delay === p.delay)!; // the export holds every combination

  const now = find(pick);
  const npv = now.npv_cr[rates.indexOf(pick.rate)];
  const totals = running(now.cash_flows_cr);
  const baseTotals = running(find(BASE).cash_flows_cr);
  const isBase = Object.entries(BASE).every(([k, v]) => pick[k as keyof typeof BASE] === v);
  const move = { duration: reduce ? 0 : 0.5, ease: "easeOut" } as const;

  return (
    <div className="grid gap-12 lg:grid-cols-[19rem_1fr] lg:gap-16 [&>*]:min-w-0">
      <form className="space-y-7" onSubmit={(e) => e.preventDefault()}>
        <fieldset>
          <legend className="text-sm">Impact per use case</legend>
          <div className="mt-2 grid grid-cols-3 rounded-[8px] border border-line p-1">
            {IMPACTS.map((i) => (
              <label key={i} className="cursor-pointer rounded-[6px] py-1.5 text-center text-sm capitalize transition-colors has-checked:bg-accent has-checked:font-medium has-checked:text-on-accent has-focus-visible:outline-2 has-focus-visible:outline-offset-2 has-focus-visible:outline-accent">
                <input type="radio" name="impact" value={i} checked={pick.impact === i} onChange={() => set({ impact: i })} className="sr-only" />
                {i}
              </label>
            ))}
          </div>
        </fieldset>
        <Slider id="adoption" label="Adoption" values={ADOPTIONS} value={pick.adoption} onChange={(adoption) => set({ adoption })} />
        <Slider id="rate" label="Discount rate" values={rates} value={pick.rate} onChange={(rate) => set({ rate })} />
        <label className="flex cursor-pointer items-center gap-3 text-sm">
          <input type="checkbox" checked={pick.delay === 1} onChange={(e) => set({ delay: e.target.checked ? 1 : 0 })} className="size-5 accent-accent" />
          Every start slips by one year
        </label>
        <button type="button" onClick={() => setPick(BASE)} disabled={isBase}
          className="h-10 rounded-[8px] border border-line px-4 text-sm font-medium transition hover:border-fg/40 active:translate-y-px disabled:opacity-50">
          Reset to base case
        </button>
      </form>

      <div>
        <dl className="grid grid-cols-2 gap-x-6 gap-y-6 sm:grid-cols-[1.4fr_1fr_1fr]">
          <div className="col-span-2 sm:col-span-1">
            <dt className="text-sm text-muted">Net present value</dt>
            <dd className="mt-1 text-4xl font-semibold tracking-tight whitespace-nowrap"><Count value={npv} /></dd>
          </div>
          <div>
            <dt className="text-sm text-muted">Payback</dt>
            <dd className="mt-1 text-xl font-medium sm:pt-2">{years(now.payback_years)}</dd>
          </div>
          <div>
            <dt className="text-sm text-muted">Peak funding</dt>
            <dd className="mt-1 text-xl font-medium whitespace-nowrap sm:pt-2"><Count value={now.peak_funding_cr} /></dd>
          </div>
        </dl>
        <p className="sr-only" role="status">
          Net present value {crore(npv)}. Payback: {years(now.payback_years)}.
        </p>

        <figure className="mt-10">
          <figcaption className="text-sm font-medium">Cumulative cash flow, ₹ crore</figcaption>
          <ul aria-hidden className="mt-3 flex gap-5 text-sm">
            <li className="flex items-center gap-2"><span className="h-0.5 w-5" style={{ background: "var(--viz-1)" }} />Your scenario</li>
            <li className="flex items-center gap-2"><span className="w-5 border-t-[1.5px] border-dashed border-muted" />Base case</li>
          </ul>
          <div role="img" aria-label={`Cumulative cash flow from ${crore(totals[0])} in year 0 to ${crore(totals[5])} in year 5`} className="mt-6 mr-3 mb-8 ml-12">
            <div className="relative h-72 md:h-80">
              {[0, 1000, 2000, 3000].map((t) => (
                <span key={t} className={`absolute inset-x-0 border-t ${t === 0 ? "border-muted/60" : "border-line"}`} style={{ top: `${y(t)}%` }}>
                  <span className="absolute right-full -translate-y-1/2 pr-2 text-xs text-muted tabular-nums">{t.toLocaleString("en-IN")}</span>
                </span>
              ))}
              <Lines>
                <path d={line(baseTotals)} fill="none" stroke="var(--muted)" strokeWidth={1.5} strokeDasharray="6 4" />
                <motion.path initial={false} animate={{ d: `${line(totals)}L100 ${y(0)}L0 ${y(0)}Z` }} transition={move} fill="var(--viz-1)" fillOpacity={0.1} />
                <motion.path initial={false} animate={{ d: line(totals) }} transition={move} fill="none" stroke="var(--viz-1)" strokeWidth={2.5} strokeLinejoin="round" />
              </Lines>
              {totals.map((v, i) => (
                <Dot key={i} x={x(i)} y={y(v)} color="var(--viz-1)" size={10} value={crore(v)} label={`Total by the end of year ${i}`}
                  className="transition-[top] duration-500 ease-out motion-reduce:transition-none" />
              ))}
              {now.payback_years !== null && (
                <span className="absolute transition-[left] duration-500 ease-out motion-reduce:transition-none" style={{ left: `${x(now.payback_years)}%`, top: `${y(0)}%` }}>
                  <span className="absolute size-3.5 -translate-1/2 rounded-full border-[3px] border-fg bg-bg" />
                  <span className={`absolute top-3 text-xs font-medium whitespace-nowrap ${now.payback_years > 3.5 ? "right-0" : "left-0"}`}>Pays back here</span>
                </span>
              )}
              {YEARS.map((t) => (
                <span key={t} className="absolute top-full -translate-x-1/2 pt-2 text-xs whitespace-nowrap text-muted" style={{ left: `${x(t)}%` }}>
                  <span className="hidden sm:inline">Year </span>{t}
                </span>
              ))}
            </div>
          </div>
          <Table caption="Cumulative cash flow by year" head={["Year", "Your scenario", "Base case"]}
            rows={YEARS.map((t) => [t, Math.round(totals[t]).toLocaleString("en-IN"), Math.round(baseTotals[t]).toLocaleString("en-IN")])} />
        </figure>
      </div>
    </div>
  );
}
