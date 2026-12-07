import type { PeriodFigures } from "./dashboard";
import { formatCents, formatRatio } from "./money";

/**
 * The grounding layer for report commentary. The model never sees raw rows and
 * never computes: it is handed the facts below, already worked out by
 * stats.ts, and whatever it writes is checked against them before it is kept.
 * This module makes no model call and no arithmetic.
 */

/** The figures a model may talk about, one line each, formatted as the page shows them. */
export function commentaryFacts(f: PeriodFigures): string[] {
  if (!f.hasData) return [`No transactions are recorded for ${f.period}.`];
  const growth = (v: number | null) => formatRatio(v);
  return [
    `Period: ${f.period}`,
    `Income: ${formatCents(f.current.incomeCents)}`,
    `Expenses: ${formatCents(f.current.expenseCents)}`,
    `Net: ${formatCents(f.current.netCents)}`,
    `Margin: ${formatRatio(f.margin)}`,
    `Net growth versus ${f.prior}: ${growth(f.netGrowth)}`,
    `Income growth versus ${f.prior}: ${growth(f.incomeGrowth)}`,
    `Expense growth versus ${f.prior}: ${growth(f.expenseGrowth)}`,
    ...f.categories.map((c) => `${c.name}: ${formatCents(c.cents)} (${c.count} transactions)`),
    ...f.anomalies.map((a) => `Flag: ${a.kind}`),
    `Unfinished: ${f.uncategorized} uncategorized, ${f.unreconciled} unreconciled`,
  ];
}

export function buildCommentaryPrompt(f: PeriodFigures): string {
  return [
    "Write two or three plain sentences about this month for the owner of the books.",
    "Use only the figures below, written exactly as shown.",
    "Do not add, subtract, compare or estimate any number.",
    "If a figure is not listed, say it is not available.",
    "",
    ...commentaryFacts(f),
  ].join("\n");
}

/**
 * A figure is a dollar amount ($1,308.74), a percentage (69.2%) or a plain number (a count, a date part).
 * Each kind is checked against the same kind in the facts, so a "$2" cannot pass because "2 uncategorized" is listed.
 */
const FIGURE = /(\$)?(\d[\d,]*(?:\.\d+)?)(%)?/g;
type Figure = { kind: "money" | "percent" | "plain"; value: string };

function figures(text: string): Figure[] {
  return [...text.matchAll(FIGURE)].map((m) => ({ kind: m[1] ? "money" : m[3] ? "percent" : "plain", value: m[2].replace(/,/g, "") }));
}
const tag = (f: Figure) => `${f.kind}:${f.value}`;

/** Every number in the text must appear, as the same kind of figure, in the facts. Anything else is returned as unsupported. */
export function checkCommentary(text: string, f: PeriodFigures): { ok: boolean; unsupported: string[] } {
  const allowed = new Set(commentaryFacts(f).flatMap((line) => figures(line).map(tag)));
  const unsupported = figures(text).filter((x) => !allowed.has(tag(x))).map((x) => x.value);
  return { ok: unsupported.length === 0, unsupported };
}
