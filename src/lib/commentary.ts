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

const NUMBER = /\d[\d,]*(?:\.\d+)?/g;
const clean = (token: string) => token.replace(/,/g, "");

/** Every number in the text must appear in the facts. Anything else is returned as unsupported. */
export function checkCommentary(text: string, f: PeriodFigures): { ok: boolean; unsupported: string[] } {
  const allowed = new Set(commentaryFacts(f).flatMap((line) => (line.match(NUMBER) ?? []).map(clean)));
  const unsupported = (text.match(NUMBER) ?? []).map(clean).filter((n) => !allowed.has(n));
  return { ok: unsupported.length === 0, unsupported };
}
