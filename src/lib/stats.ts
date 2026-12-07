import { toCents } from "./money";

/**
 * Every figure the app shows is computed here, in pure functions over rows.
 * Nothing in this file reads the database, the clock or a model. Money is in
 * whole cents. A value that cannot be computed is null, never zero and never
 * a guess; the page renders null as "N/A".
 */

export type StatRow = { amount: string; type: "income" | "expense"; account_id: number | null };
export type StatAccount = { id: number; name: string; type: string };
export type CategoryTotal = { accountId: number | null; name: string; type: string; cents: number; count: number };
export type Totals = { incomeCents: number; expenseCents: number; netCents: number; count: number };

/** Income, expenses and net for a set of rows. An empty set is zero across the board. */
export function totals(rows: StatRow[]): Totals {
  let incomeCents = 0;
  let expenseCents = 0;
  for (const r of rows) {
    if (r.type === "income") incomeCents += toCents(r.amount);
    else expenseCents += toCents(r.amount);
  }
  return { incomeCents, expenseCents, netCents: incomeCents - expenseCents, count: rows.length };
}

/**
 * One line per income or expense account, including accounts with no rows
 * (shown as zero, not left out), plus an "Uncategorized" line when any row has
 * no account. Sorted by amount, largest first, then by name.
 */
export function totalsByCategory(accounts: StatAccount[], rows: StatRow[]): CategoryTotal[] {
  const byId = new Map<number | null, CategoryTotal>();
  for (const a of accounts) if (a.type === "income" || a.type === "expense") byId.set(a.id, { accountId: a.id, name: a.name, type: a.type, cents: 0, count: 0 });
  for (const r of rows) {
    const key = r.account_id !== null && byId.has(r.account_id) ? r.account_id : null;
    if (key === null && !byId.has(null)) byId.set(null, { accountId: null, name: "Uncategorized", type: "uncategorized", cents: 0, count: 0 });
    const line = byId.get(key)!;
    line.cents += toCents(r.amount);
    line.count += 1;
  }
  return [...byId.values()].sort((a, b) => b.cents - a.cents || a.name.localeCompare(b.name));
}

/** (current - prior) / |prior|. Null when there is no prior figure to compare against. Negative growth is a valid answer. */
export function growth(currentCents: number, priorCents: number): number | null {
  if (priorCents === 0) return null;
  return (currentCents - priorCents) / Math.abs(priorCents);
}

/** (income - expenses) / income. Null when there is no income. A negative margin is a valid answer. */
export function margin(incomeCents: number, expenseCents: number): number | null {
  if (incomeCents === 0) return null;
  return (incomeCents - expenseCents) / incomeCents;
}

/** Spending counts as a spike above this multiple of the average of the earlier periods. */
export const SPEND_SPIKE_MULTIPLE = 1.5;
/** A margin below this is flagged. */
export const MARGIN_FLOOR = 0.1;

export type Anomaly =
  | { kind: "spend_spike"; currentCents: number; averageCents: number; multiple: number }
  | { kind: "margin_floor"; margin: number; floor: number };

/** Flags spending above 1.5 times the average of the earlier periods. No earlier periods, or an average of zero, means no baseline and no flag. */
export function spendSpike(currentExpenseCents: number, priorExpenseCents: number[]): Anomaly | null {
  if (priorExpenseCents.length === 0) return null;
  const averageCents = priorExpenseCents.reduce((a, b) => a + b, 0) / priorExpenseCents.length;
  if (averageCents <= 0) return null;
  return currentExpenseCents > SPEND_SPIKE_MULTIPLE * averageCents ? { kind: "spend_spike", currentCents: currentExpenseCents, averageCents: Math.round(averageCents), multiple: currentExpenseCents / averageCents } : null;
}

/** Flags a margin under 10%. A margin that cannot be computed is not a breach. */
export function marginFloor(marginValue: number | null): Anomaly | null {
  if (marginValue === null) return null;
  return marginValue < MARGIN_FLOOR ? { kind: "margin_floor", margin: marginValue, floor: MARGIN_FLOOR } : null;
}

/** Every flag the code raises for a period. An empty list means the checks ran and found nothing. */
export function detectAnomalies(input: { currentExpenseCents: number; priorExpenseCents: number[]; margin: number | null }): Anomaly[] {
  return [spendSpike(input.currentExpenseCents, input.priorExpenseCents), marginFloor(input.margin)].filter((a): a is Anomaly => a !== null);
}

/** The reconciled net movement on a statement against the closing balance the owner typed in. Balanced only at exactly zero. */
export function closingBalanceCheck(reconciledNetCents: number, closingBalanceCents: number): { differenceCents: number; balanced: boolean } {
  const differenceCents = reconciledNetCents - closingBalanceCents;
  return { differenceCents, balanced: differenceCents === 0 };
}

/** "2026-01" -> "2025-12". */
export function priorPeriod(period: string, back = 1): string {
  const [y, m] = period.split("-").map(Number);
  const index = y * 12 + (m - 1) - back;
  return `${Math.floor(index / 12)}-${String((index % 12) + 1).padStart(2, "0")}`;
}

export type TrendPoint = { period: string; hasData: boolean; incomeCents: number | null; expenseCents: number | null; netCents: number | null };

/** One point per month, in the order given. A month with no rows is missing data: its figures are null, not zero. */
export function trendPoints(periods: { period: string; rows: StatRow[] }[]): TrendPoint[] {
  return periods.map(({ period, rows }) => {
    if (rows.length === 0) return { period, hasData: false, incomeCents: null, expenseCents: null, netCents: null };
    const t = totals(rows);
    return { period, hasData: true, incomeCents: t.incomeCents, expenseCents: t.expenseCents, netCents: t.netCents };
  });
}
