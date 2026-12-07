import { describeAnomaly } from "./anomaly-text";
import { buildCommentaryPrompt, checkCommentary } from "./commentary";
import type { Explain } from "./ai";
import type { PeriodFigures } from "./dashboard";
import { formatCents, formatRatio } from "./money";
import type { TrendPoint } from "./stats";

export type CommentaryResult =
  | { status: "ok"; text: string }
  | { status: "withheld"; unsupported: string[] }
  | { status: "unavailable"; message: string }
  | { status: "no-data" };

/**
 * Asks the model to explain a month, then checks every number in what came back against the figures the code
 * produced. Text with a number the code did not produce is withheld, not shown and not saved.
 */
export async function generateCommentary(f: PeriodFigures, explain: Explain): Promise<CommentaryResult> {
  if (!f.hasData) return { status: "no-data" };
  const r = await explain(buildCommentaryPrompt(f));
  if (!r.ok) return { status: "unavailable", message: r.message };
  const check = checkCommentary(r.text, f);
  return check.ok ? { status: "ok", text: r.text } : { status: "withheld", unsupported: check.unsupported };
}

const cell = (cents: number | null) => (cents === null ? "no data" : formatCents(cents));

/** The report as Markdown. Every figure comes from the same fields the pages show; the model's words are labelled as such. */
export function buildReportMarkdown(f: PeriodFigures, trend: TrendPoint[], commentary: { text: string; createdAt: string } | null): string {
  const out: string[] = [`# Financial report: ${f.period}`, ""];
  out.push(f.uncategorized === 0 && f.unreconciled === 0 ? "Every transaction is categorized and reconciled." : `Unfinished: ${f.uncategorized} uncategorized, ${f.unreconciled} unreconciled. Totals include these rows.`, "");
  if (!f.hasData) {
    out.push(`No transactions are dated in ${f.period}, so no figures are shown.`, "");
  } else {
    out.push("## Figures", "");
    out.push(`- Income: ${formatCents(f.current.incomeCents)}`, `- Expenses: ${formatCents(f.current.expenseCents)}`, `- Net: ${formatCents(f.current.netCents)}`, `- Margin: ${formatRatio(f.margin)}`);
    out.push(`- Net growth versus ${f.prior}: ${formatRatio(f.netGrowth)}`, `- Income growth versus ${f.prior}: ${formatRatio(f.incomeGrowth)}`, `- Expense growth versus ${f.prior}: ${formatRatio(f.expenseGrowth)}`, "");
    out.push("## Needs attention", "");
    if (f.anomalies.length === 0) out.push("Nothing flagged.");
    for (const a of f.anomalies) {
      const d = describeAnomaly(a);
      out.push(`- ${d.title}. ${d.detail}`);
    }
    out.push("", "## By category", "", "| Account | Type | Rows | Total |", "|---|---|---|---|");
    for (const c of f.categories) out.push(`| ${c.name} | ${c.type} | ${c.count} | ${formatCents(c.cents)} |`);
    out.push("");
  }
  out.push("## Trend", "", "| Month | Income | Expenses | Net |", "|---|---|---|---|");
  for (const t of trend) out.push(`| ${t.period} | ${cell(t.incomeCents)} | ${cell(t.expenseCents)} | ${cell(t.netCents)} |`);
  out.push("", "## Commentary", "");
  out.push(commentary ? `Commentary (written by Claude from the figures above; every number in it was checked against them; saved ${commentary.createdAt})` : "No commentary has been generated for this month.");
  if (commentary) out.push("", commentary.text);
  out.push("", "---", "Figures computed by code from your transactions. No figure was written by a language model.");
  return out.join("\n") + "\n";
}
