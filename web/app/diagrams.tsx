import type { CSSProperties } from "react";
import { ArrowDownIcon, ArrowRightIcon } from "@phosphor-icons/react/dist/ssr";
import type diagnostic from "@/data/diagnostic.json";
import { src } from "./format";

// ---------- architecture ----------

export type FlowStep = { title: string; body: string; file?: string; planned?: boolean };

/** A pipeline, left to right on a wide screen and top to bottom below that. Each box links to its source. */
export function Flow({ name, steps }: { name: string; steps: FlowStep[] }) {
  return (
    <div>
      <h3 className="text-lg font-medium">{name}</h3>
      <ol className="mt-5 grid gap-2 lg:auto-cols-fr lg:grid-flow-col lg:gap-0">
        {steps.map((s, i) => (
          <li key={s.title} className="flex flex-col items-center gap-2 lg:flex-row lg:gap-0 [&>div]:min-w-0">
            <div className={`flex size-full flex-col rounded-[8px] border p-4 ${s.planned ? "border-dashed border-muted" : "border-line bg-subtle"}`}>
              <p className="font-medium">{s.title}</p>
              <p className="mt-1.5 text-sm leading-snug text-muted">{s.body}</p>
              {s.planned && <p className="mt-auto pt-3 text-xs font-medium">Planned, not built yet</p>}
              {s.file && (
                <a href={src(s.file)} title={s.file} className="mt-auto pt-3 text-xs break-words text-accent hover:underline">
                  {s.file.split("/").pop()}
                </a>
              )}
            </div>
            {i < steps.length - 1 && (
              <span aria-hidden className="shrink-0 text-muted lg:px-1">
                <ArrowDownIcon size={16} className="lg:hidden" />
                <ArrowRightIcon size={14} className="hidden lg:block" />
              </span>
            )}
          </li>
        ))}
      </ol>
    </div>
  );
}

// ---------- roadmap ----------

// Spans in years, read from the model: wave n starts in year n - 1, and the milestones give the end dates
// (foundations release by month 9, wave 1 is out by month 12, wave 2 by month 24, wave 3 during year 3).
const WAVES = [
  { wave: 0, title: "Foundations", when: "First release by month 9", start: 0, end: 0.75, color: "var(--muted)" },
  { wave: 1, title: "Wave 1", when: "Live by month 6, full rollout by month 12", start: 0, end: 1, color: "var(--viz-1)" },
  { wave: 2, title: "Wave 2", when: "Live by month 24", start: 1, end: 2, color: "var(--viz-2)" },
  { wave: 3, title: "Wave 3", when: "Design in year 2, live in year 3", start: 2, end: 4, color: "var(--viz-3)" },
];
const SPAN = 4;

/** The roadmap against time: a Gantt grid from `md`, a vertical timeline on a phone. */
export function Roadmap({ items }: { items: typeof diagnostic.roadmap }) {
  return (
    <div className="relative">
      <div aria-hidden className="absolute inset-y-0 right-0 left-36 hidden md:block">
        {Array.from({ length: SPAN + 1 }, (_, i) => (
          <span key={i} className="absolute inset-y-0 border-l border-line" style={{ left: `${(i / SPAN) * 100}%` }}>
            <span className={`absolute top-0 text-xs whitespace-nowrap text-muted ${i === SPAN ? "right-2" : "left-2"}`}>{i === 0 ? "Start" : `Year ${i}`}</span>
          </span>
        ))}
      </div>
      <ol className="relative space-y-10 border-l border-line pl-6 md:space-y-8 md:border-l-0 md:pt-10 md:pl-0">
        {WAVES.map((w) => {
          const rows = items.filter((r) => r.wave === w.wave);
          return (
            <li key={w.wave} className="relative md:grid md:grid-cols-[9rem_1fr] [&>*]:min-w-0">
              <span aria-hidden className="absolute top-2 -left-[29px] size-2.5 rounded-full ring-4 ring-bg md:hidden" style={{ background: w.color }} />
              <h3 className="font-medium">{w.title}</h3>
              <div className="md:ml-(--start)" style={{ "--start": `${(w.start / SPAN) * 100}%` } as CSSProperties}>
                <div className="hidden h-5 rounded-[4px] draw-on-scroll md:block"
                  style={{ background: w.color, width: `${((w.end - w.start) / (SPAN - w.start)) * 100}%` }} />
                <p className="w-fit bg-bg text-sm text-muted md:mt-2 md:ml-2">{w.when}</p>
                <ul className={`mt-3 gap-x-8 text-sm leading-snug md:pl-2 ${rows.length > 6 ? "sm:columns-2" : ""}`}>
                  {rows.map((r) => (
                    <li key={r.item} className="w-fit break-inside-avoid bg-bg pb-2">
                      {r.item}
                      {r.milestone.startsWith("Hold") && <span className="text-muted"> (on hold: negative value)</span>}
                    </li>
                  ))}
                </ul>
              </div>
            </li>
          );
        })}
      </ol>
    </div>
  );
}
