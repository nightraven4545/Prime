import { ImageResponse } from "next/og";
import d from "@/data/diagnostic.json";
import { crore } from "./charts";

export const alt = "Prime: where AI pays off in a bank, and what it is worth";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

export default function Image() {
  const h = d.headline;
  const stats = [
    [`${h.maturity.toFixed(1)} of 5`, "AI maturity"],
    [`${h.ready_now} of ${h.use_cases}`, "Use cases ready now"],
    [crore(h.npv_cr), "Net present value"],
    [`${h.payback_years.toFixed(1)} years`, "Payback"],
  ];
  return new ImageResponse(
    (
      <div style={{ display: "flex", flexDirection: "column", justifyContent: "space-between", width: "100%",
        height: "100%", padding: 72, background: "#fafafa", color: "#18181b" }}>
        <div style={{ display: "flex", fontSize: 28, color: "#1f66be", fontWeight: 600 }}>Prime</div>
        <div style={{ display: "flex", fontSize: 64, fontWeight: 600, lineHeight: 1.1, maxWidth: 900 }}>
          Where AI pays off in a bank, and what it is worth.
        </div>
        <div style={{ display: "flex", gap: 56 }}>
          {stats.map(([value, label]) => (
            <div key={label} style={{ display: "flex", flexDirection: "column" }}>
              <div style={{ fontSize: 22, color: "#52525b" }}>{label}</div>
              <div style={{ fontSize: 40, fontWeight: 600 }}>{value}</div>
            </div>
          ))}
        </div>
      </div>
    ),
    size,
  );
}
