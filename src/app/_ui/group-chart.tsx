import { scaleBars } from "@/lib/chart";
import type { Group } from "@/lib/ask-data";
import { formatCents } from "@/lib/money";

const show = (g: Group) => (g.kind === "money" ? formatCents(g.value) : String(g.value));

/** A chart of grouped totals plus the table with every value. The values were counted by code; the model only picked the grouping. */
export function GroupChart({ groups, chart, title }: { groups: Group[]; chart: "bar" | "line"; title: string }) {
  const W = 40;
  const H = 100;
  const heights = scaleBars(groups.map((g) => g.value), H);
  const width = Math.max(groups.length, 1) * W;
  return (
    <section aria-label={title} className="mt-6">
      <h2 className="text-lg font-semibold">{title}</h2>
      <svg viewBox={`0 0 ${width} ${H + 20}`} role="img" aria-label={`${chart === "bar" ? "Bar" : "Line"} chart. The same values are in the table below.`} className="mt-2 w-full max-w-xl">
        {chart === "bar" ? (
          groups.map((g, i) => <rect key={g.label} x={i * W + 8} y={H - (heights[i] ?? 0)} width={W - 16} height={heights[i] ?? 0} fill="#18181b" />)
        ) : (
          <polyline fill="none" stroke="#18181b" strokeWidth="2" points={groups.map((_, i) => `${i * W + W / 2},${H - (heights[i] ?? 0)}`).join(" ")} />
        )}
        <line x1="0" y1={H} x2={width} y2={H} stroke="#a1a1aa" />
      </svg>
      <table className="mt-3 w-full max-w-xl text-left text-sm">
        <caption className="sr-only">{title}</caption>
        <thead className="border-b border-zinc-300 text-zinc-600">
          <tr><th scope="col" className="py-2 pr-3 font-medium">Group</th><th scope="col" className="py-2 text-right font-medium">Value</th></tr>
        </thead>
        <tbody className="divide-y divide-zinc-200">
          {groups.map((g) => (
            <tr key={g.label}><th scope="row" className="py-2 pr-3 font-normal">{g.label}</th><td className="py-2 text-right tabular-nums">{show(g)}</td></tr>
          ))}
        </tbody>
      </table>
    </section>
  );
}
