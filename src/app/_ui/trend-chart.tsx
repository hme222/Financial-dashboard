import { scaleBars } from "@/lib/chart";
import type { TrendPoint } from "@/lib/stats";

const H = 120;
const COL = 56;

/**
 * Income and expenses for the last months as paired bars. The bars carry no numbers of their own: the table next
 * to it has every figure. A month with no data is drawn as a gap labelled "no data", never as a zero bar.
 * Income is solid and expenses are hatched, so the two read apart without colour.
 */
export function TrendChart({ points }: { points: TrendPoint[] }) {
  const heights = scaleBars(points.flatMap((p) => [p.incomeCents, p.expenseCents]), H);
  const width = points.length * COL;
  return (
    <figure className="mt-2">
      <svg viewBox={`0 0 ${width} ${H + 28}`} role="img" aria-label="Bar chart of income and expenses by month. The same figures are in the table below." className="w-full max-w-xl">
        <defs>
          <pattern id="hatch" width="6" height="6" patternUnits="userSpaceOnUse" patternTransform="rotate(45)">
            <rect width="6" height="6" fill="#fff" />
            <rect width="3" height="6" fill="#52525b" />
          </pattern>
        </defs>
        {points.map((p, i) => {
          const x = i * COL;
          const inc = heights[i * 2];
          const exp = heights[i * 2 + 1];
          return (
            <g key={p.period}>
              {inc === null || exp === null ? (
                <text x={x + COL / 2} y={H - 4} textAnchor="middle" fontSize="9" fill="#52525b">no data</text>
              ) : (
                <>
                  <rect x={x + 8} y={H - inc} width={18} height={inc} fill="#18181b" />
                  <rect x={x + 28} y={H - exp} width={18} height={exp} fill="url(#hatch)" stroke="#52525b" strokeWidth="1" />
                </>
              )}
              <text x={x + COL / 2} y={H + 14} textAnchor="middle" fontSize="10" fill="#27272a">{p.period.slice(2)}</text>
            </g>
          );
        })}
        <line x1="0" y1={H} x2={width} y2={H} stroke="#a1a1aa" />
      </svg>
      <figcaption className="mt-1 flex gap-4 text-xs text-zinc-700">
        <span><span aria-hidden className="mr-1 inline-block h-2 w-3 bg-zinc-900" />Income (solid)</span>
        <span><span aria-hidden className="mr-1 inline-block h-2 w-3 border border-zinc-600" />Expenses (hatched)</span>
      </figcaption>
    </figure>
  );
}
