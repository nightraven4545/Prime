"use client";

import { motion } from "motion/react";
import { useState, type ReactNode } from "react";

export type Step = { title: string; body: ReactNode; chart: ReactNode; table: ReactNode };

/** Findings scroll past while one chart stays in place and changes. Below `lg`, each finding has its own chart.
    The charts are rendered on the server and passed in, so their data never reaches the browser bundle. */
export function Story({ steps }: { steps: Step[] }) {
  const [active, setActive] = useState(0);
  return (
    <div className="lg:grid lg:grid-cols-[5fr_7fr] lg:gap-16 [&>*]:min-w-0">
      <div className="space-y-24 lg:space-y-0">
        {steps.map((s, i) => (
          // A step is active while it crosses the middle of the screen.
          <motion.div key={s.title} viewport={{ margin: "-50% 0px -49% 0px" }} onViewportEnter={() => setActive(i)}
            className="lg:flex lg:min-h-[85vh] lg:flex-col lg:justify-center">
            <div className={`transition-colors duration-300 lg:border-l-2 lg:pl-6 ${i === active ? "lg:border-accent" : "lg:border-line"}`}>
              <h3 className="text-2xl leading-tight font-semibold tracking-tight md:text-3xl">{s.title}</h3>
              <div className="mt-4 max-w-[52ch] leading-relaxed text-muted">{s.body}</div>
              <div className="mt-8 lg:hidden">{s.chart}</div>
              {s.table}
            </div>
          </motion.div>
        ))}
      </div>
      <div className="hidden lg:block">
        <div className="sticky top-16 flex h-[calc(100dvh-4rem)] flex-col justify-center">
          <div key={active} className="fade">{steps[active].chart}</div>
        </div>
      </div>
    </div>
  );
}
