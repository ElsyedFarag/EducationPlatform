import type { MonthPoint } from "./api";

const monthLabel = (m: string) => new Date(`${m}-15T00:00:00`).toLocaleDateString("ar", { month: "short" });

/** Small dependency-free bar chart. Every bar carries its own value, so no tooltip or axis is needed. */
export function BarChart({ data, unit, tone = "indigo" }: { data: MonthPoint[]; unit?: string; tone?: "indigo" | "pencil" }) {
  const max = Math.max(1, ...data.map((d) => d.value));
  const W = 320;
  const H = 150;
  const slot = W / data.length;
  const bar = slot * 0.56;
  const fill = tone === "pencil" ? "#f5b83d" : "#2f4fb0";
  const summary = data.map((d) => `${monthLabel(d.month)}: ${d.value}${unit ? ` ${unit}` : ""}`).join("، ");

  return (
    <svg viewBox={`0 0 ${W} ${H + 34}`} className="w-full" role="img" aria-label={summary}>
      <line x1="0" x2={W} y1={H} y2={H} stroke="#e2e8f0" />
      {data.map((d, i) => {
        const h = d.value === 0 ? 2 : Math.max(4, (d.value / max) * (H - 24));
        const x = W - (i + 1) * slot + (slot - bar) / 2; // RTL: oldest month on the right
        return (
          <g key={d.month}>
            <rect x={x} y={H - h} width={bar} height={h} rx="5" fill={fill} opacity={d.value === 0 ? 0.25 : 1} />
            <text x={x + bar / 2} y={H - h - 6} textAnchor="middle" fontSize="11" fontWeight="600" fill="#334155">
              {d.value.toLocaleString("en-US")}
            </text>
            <text x={x + bar / 2} y={H + 18} textAnchor="middle" fontSize="11" fill="#64748b">
              {monthLabel(d.month)}
            </text>
          </g>
        );
      })}
    </svg>
  );
}
