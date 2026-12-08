import d from "@/data/diagnostic.json";

type Dimension = (typeof d.dimensions)[number];
type UseCase = (typeof d.use_cases)[number];

export const crore = (x: number) => {
  const n = Math.round(x); // sign from the rounded value, so -0.4 reads "₹0", not "-₹0"
  return `${n < 0 ? "-" : ""}₹${Math.abs(n).toLocaleString("en-IN")} crore`;
};
const WAVE_COLOR = ["", "var(--viz-1)", "var(--viz-2)", "var(--viz-3)"];

/** Maturity by area: one series, so no legend; the gate is a labelled reference line. */
export function MaturityBars({ dimensions, gate }: { dimensions: Dimension[]; gate: number }) {
  const pct = (s: number) => `${(s / 5) * 100}%`;
  return (
    <figure>
      <figcaption className="text-sm text-muted">
        AI maturity by area, scored 1 to 5. Areas below the gate of {gate} hold back the use cases that
        depend on them.
      </figcaption>
      <div className="relative mt-6">
        <ul className="space-y-4">
          {dimensions.map((dim) => (
            <li key={dim.id} className="grid grid-cols-[8.5rem_1fr_3.5rem] items-center gap-3 text-sm">
              <span>{dim.name}</span>
              <span className="relative h-2" title={`${dim.name}: ${dim.score} of 5`}>
                <span
                  className="absolute inset-y-0 left-0 rounded-r-[4px]"
                  style={{ width: pct(dim.score), background: "var(--viz-1)" }}
                />
              </span>
              <span className="text-right font-mono tabular-nums">{dim.score.toFixed(2)}</span>
              {dim.gated && (
                <span className="col-start-2 -mt-3 text-xs text-muted">Below the gate</span>
              )}
            </li>
          ))}
        </ul>
        {/* Gate line, aligned to the bar column (label column 8.5rem + gap 0.75rem; value column 3.5rem). */}
        <div
          aria-hidden
          className="pointer-events-none absolute inset-y-0 border-l border-dashed border-muted/60"
          style={{ left: `calc(9.25rem + (100% - 9.25rem - 4.25rem) * ${gate / 5})` }}
        >
          <span className="absolute -top-5 -translate-x-1/2 font-mono text-xs text-muted">gate</span>
        </div>
      </div>
    </figure>
  );
}

/** Value (NPV) against feasibility, coloured by delivery wave (three hues: the all-pairs-validated cap). */
export function PriorityScatter({ useCases }: { useCases: UseCase[] }) {
  const W = 640, H = 380, m = { t: 16, r: 20, b: 52, l: 64 };
  const xs = useCases.map((u) => u.feasibility);
  const ys = useCases.map((u) => u.npv_cr);
  const x0 = Math.floor(Math.min(...xs) * 2) / 2, x1 = Math.ceil(Math.max(...xs) * 2) / 2;
  const y0 = Math.min(0, Math.floor(Math.min(...ys) / 50) * 50), y1 = Math.ceil(Math.max(...ys) / 50) * 50;
  const sx = (v: number) => m.l + ((v - x0) / (x1 - x0)) * (W - m.l - m.r);
  const sy = (v: number) => H - m.b - ((v - y0) / (y1 - y0)) * (H - m.t - m.b);
  const xTicks = Array.from({ length: Math.round((x1 - x0) * 2) + 1 }, (_, i) => x0 + i / 2);
  const yTicks = Array.from({ length: Math.round((y1 - y0) / 50) + 1 }, (_, i) => y0 + i * 50);
  const waves = [1, 2, 3];
  return (
    <figure>
      <figcaption className="text-sm text-muted">
        Each use case by value (net present value) and feasibility. Wave 1 can start now; later waves wait
        for foundations.
      </figcaption>
      <ul className="mt-4 flex flex-wrap gap-x-5 gap-y-1 text-sm" aria-label="Legend">
        {waves.map((w) => (
          <li key={w} className="flex items-center gap-2">
            <span className="size-2.5 rounded-full" style={{ background: WAVE_COLOR[w] }} />
            Wave {w}
          </li>
        ))}
      </ul>
      <div className="mt-2 overflow-x-auto">
        <svg viewBox={`0 0 ${W} ${H}`} className="w-full min-w-[540px]" role="img"
          aria-label="Scatter of use cases by feasibility and net present value; the table below lists every point">
          {yTicks.map((t) => (
            <g key={t}>
              <line x1={m.l} x2={W - m.r} y1={sy(t)} y2={sy(t)} stroke="var(--viz-grid)"
                strokeWidth={t === 0 ? 1.5 : 1} />
              <text x={m.l - 10} y={sy(t)} dy="0.32em" textAnchor="end" className="fill-muted font-mono text-[12px]">
                {t}
              </text>
            </g>
          ))}
          {xTicks.map((t) => (
            <text key={t} x={sx(t)} y={H - m.b + 20} textAnchor="middle" className="fill-muted font-mono text-[12px]">
              {t.toFixed(1)}
            </text>
          ))}
          <text x={(m.l + W - m.r) / 2} y={H - 8} textAnchor="middle" className="fill-muted text-[12px]">
            Feasibility (1 to 5)
          </text>
          <text transform={`translate(14 ${(m.t + H - m.b) / 2}) rotate(-90)`} textAnchor="middle"
            className="fill-muted text-[12px]">
            Value, ₹ crore
          </text>
          {useCases.map((u) => (
            <g key={u.id}>
              <circle cx={sx(u.feasibility)} cy={sy(u.npv_cr)} r={6} fill={WAVE_COLOR[u.wave]}
                stroke="var(--bg)" strokeWidth={2}>
                <title>{`${u.name}: wave ${u.wave}, value ${crore(u.npv_cr)}, feasibility ${u.feasibility}`}</title>
              </circle>
              {u.wave === 1 && (
                <text x={sx(u.feasibility) + 10} y={sy(u.npv_cr)} dy="0.32em" className="fill-fg text-[12px]">
                  {u.id}
                </text>
              )}
            </g>
          ))}
        </svg>
      </div>
      <details className="mt-3 text-sm">
        <summary className="cursor-pointer text-accent">Show the table</summary>
        <div className="mt-3 overflow-x-auto">
          <table className="w-full min-w-[540px] text-left">
            <thead className="text-muted">
              <tr className="border-b border-line">
                <th className="py-2 pr-3 font-normal">Use case</th>
                <th className="py-2 pr-3 font-normal">Wave</th>
                <th className="py-2 pr-3 text-right font-normal">Feasibility</th>
                <th className="py-2 text-right font-normal">Value, ₹ crore</th>
              </tr>
            </thead>
            <tbody>
              {useCases.map((u) => (
                <tr key={u.id}>
                  <td className="py-1.5 pr-3"><span className="font-mono text-muted">{u.id}</span> {u.name}</td>
                  <td className="py-1.5 pr-3 font-mono">{u.wave}</td>
                  <td className="py-1.5 pr-3 text-right font-mono tabular-nums">{u.feasibility.toFixed(2)}</td>
                  <td className="py-1.5 text-right font-mono tabular-nums">{Math.round(u.npv_cr).toLocaleString("en-IN")}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </details>
    </figure>
  );
}

/** One-at-a-time sensitivity around the base case: diverging pair, downside red, upside blue. */
export function Tornado({ rows, base }: { rows: typeof d.sensitivity; base: number }) {
  const lo = Math.min(...rows.map((r) => r.downside_cr), base);
  const hi = Math.max(...rows.map((r) => r.upside_cr), base);
  const at = (v: number) => ((v - lo) / (hi - lo)) * 100;
  return (
    <figure>
      <figcaption className="text-sm text-muted">
        Portfolio value with one assumption moved to its low and high case, the rest at base ({crore(base)}).
      </figcaption>
      <ul className="mt-4 flex gap-5 text-sm" aria-label="Legend">
        <li className="flex items-center gap-2"><span className="h-2.5 w-4 rounded-[2px]" style={{ background: "var(--viz-down)" }} />Low case</li>
        <li className="flex items-center gap-2"><span className="h-2.5 w-4 rounded-[2px]" style={{ background: "var(--viz-1)" }} />High case</li>
      </ul>
      <ul className="mt-6 space-y-5">
        {rows.map((r) => (
          <li key={r.driver} className="grid gap-2 text-sm md:grid-cols-[16rem_1fr_11rem] md:items-center md:gap-4">
            <span>{r.driver}</span>
            <span className="relative h-3" title={`${r.driver}: ${crore(r.downside_cr)} to ${crore(r.upside_cr)}`}>
              <span className="absolute inset-y-0 rounded-l-[4px]"
                style={{ left: `${at(r.downside_cr)}%`, width: `calc(${at(base) - at(r.downside_cr)}% - 1px)`, background: "var(--viz-down)" }} />
              <span className="absolute inset-y-0 rounded-r-[4px]"
                style={{ left: `calc(${at(base)}% + 1px)`, width: `calc(${at(r.upside_cr) - at(base)}% - 1px)`, background: "var(--viz-1)" }} />
              <span aria-hidden className="absolute -inset-y-1.5 border-l border-fg/40" style={{ left: `${at(base)}%` }} />
            </span>
            <span className="font-mono text-muted tabular-nums md:text-right">
              {Math.round(r.downside_cr).toLocaleString("en-IN")} to {Math.round(r.upside_cr).toLocaleString("en-IN")}
            </span>
          </li>
        ))}
      </ul>
    </figure>
  );
}
