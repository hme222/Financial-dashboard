import { toCents } from "./money";
import type { ParsedRow } from "./csv";

/**
 * "Ask your data": the model turns a question into a small chart spec chosen from fixed lists; the code does the
 * counting. The model sees the question and the allowed options, never the rows. A spec with anything outside the
 * lists is refused, so the model cannot ask for anything the code does not already do.
 */

const GROUP_BY = ["month", "description", "type"] as const;
const MEASURE = ["sum", "count"] as const;
const TYPE = ["income", "expense"] as const;
const CHART = ["bar", "line"] as const;
const KEYS = ["groupBy", "measure", "type", "chart", "title"];

export type ChartSpec = { groupBy: (typeof GROUP_BY)[number]; measure: (typeof MEASURE)[number]; type?: (typeof TYPE)[number]; chart: (typeof CHART)[number]; title: string };
export type Group = { label: string; value: number; kind: "money" | "count" };

export function buildSpecPrompt(question: string): string {
  return [
    "Turn the question into one chart spec. Reply with a single JSON object and nothing else.",
    "You do not see the data and must not answer the question yourself; only choose how to chart it.",
    `Fields: groupBy (one of: ${GROUP_BY.join(", ")}), measure (one of: ${MEASURE.join(", ")}), type (optional: ${TYPE.join(" or ")}; required when measure is sum), chart (one of: ${CHART.join(", ")}), title (under 80 characters, no numbers).`,
    "",
    `Question: ${question}`,
  ].join("\n");
}

const oneOf = <T extends string>(list: readonly T[], v: unknown): v is T => typeof v === "string" && (list as readonly string[]).includes(v);

export function parseChartSpec(raw: string): { ok: true; spec: ChartSpec } | { ok: false; reason: string } {
  const start = raw.indexOf("{");
  const end = raw.lastIndexOf("}");
  let o: Record<string, unknown>;
  try {
    if (start < 0 || end < start) throw new Error("none");
    o = JSON.parse(raw.slice(start, end + 1)) as Record<string, unknown>;
  } catch {
    return { ok: false, reason: "The reply was not a chart spec." };
  }
  for (const k of Object.keys(o)) if (!KEYS.includes(k)) return { ok: false, reason: `Unknown field "${k}".` };
  if (!oneOf(GROUP_BY, o.groupBy)) return { ok: false, reason: `groupBy must be one of: ${GROUP_BY.join(", ")}.` };
  if (!oneOf(MEASURE, o.measure)) return { ok: false, reason: `measure must be one of: ${MEASURE.join(", ")}.` };
  if (!oneOf(CHART, o.chart)) return { ok: false, reason: `chart must be one of: ${CHART.join(", ")}.` };
  if (o.type !== undefined && !oneOf(TYPE, o.type)) return { ok: false, reason: `type must be income or expense.` };
  if (typeof o.title !== "string" || o.title.length === 0 || o.title.length > 80) return { ok: false, reason: "title must be 1 to 80 characters." };
  if (o.measure === "sum" && o.type === undefined) return { ok: false, reason: "A sum needs a type: income or expense." };
  return { ok: true, spec: { groupBy: o.groupBy, measure: o.measure, ...(o.type ? { type: o.type } : {}), chart: o.chart, title: o.title } };
}

/** Groups the rows and adds them up. Months run oldest first; everything else largest first, then by name. */
export function runSpec(spec: ChartSpec, rows: ParsedRow[]): Group[] {
  const by = new Map<string, number>();
  for (const r of rows) {
    if (spec.type && r.type !== spec.type) continue;
    const label = spec.groupBy === "month" ? r.date.slice(0, 7) : spec.groupBy === "type" ? r.type : r.description;
    by.set(label, (by.get(label) ?? 0) + (spec.measure === "sum" ? toCents(r.amount) : 1));
  }
  const kind = spec.measure === "sum" ? "money" : "count";
  const groups = [...by].map(([label, value]) => ({ label, value, kind }) as Group);
  return groups.sort(spec.groupBy === "month" ? (a, b) => a.label.localeCompare(b.label) : (a, b) => b.value - a.value || a.label.localeCompare(b.label));
}
