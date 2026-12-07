import { listAccounts } from "./db/accounts";
import { countUncategorized, countUnreconciled, rowsForPeriod } from "./db/transactions";
import { detectAnomalies, growth, margin, priorPeriod, totals, totalsByCategory, trendPoints, type Anomaly, type CategoryTotal, type TrendPoint, type Totals } from "./stats";

/**
 * Period wrappers: fetch rows, hand them to the pure functions in stats.ts,
 * and shape the answer for the page. There is no arithmetic in this file. If
 * a plus, minus, times or divide sign ever appears here, the maths is in the
 * wrong layer.
 */

/** How many earlier months the spend-spike check compares against. */
export const SPIKE_BASELINE_MONTHS = 3;

export type PeriodFigures = {
  period: string;
  prior: string;
  hasData: boolean;
  current: Totals;
  previous: Totals;
  netGrowth: number | null;
  incomeGrowth: number | null;
  expenseGrowth: number | null;
  margin: number | null;
  categories: CategoryTotal[];
  anomalies: Anomaly[];
  /** Unfinished bookkeeping across all periods; shown beside every total. */
  uncategorized: number;
  unreconciled: number;
};

export async function getPeriodFigures(period: string): Promise<PeriodFigures> {
  const prior = priorPeriod(period);
  const baselinePeriods = Array.from({ length: SPIKE_BASELINE_MONTHS }, (_, i) => priorPeriod(period, i + 1));
  const [accounts, rows, baselineRows, uncategorized, unreconciled] = await Promise.all([
    listAccounts(),
    rowsForPeriod(period),
    Promise.all(baselinePeriods.map((p) => rowsForPeriod(p))),
    countUncategorized(),
    countUnreconciled(),
  ]);
  const current = totals(rows);
  const baseline = baselineRows.map((r) => totals(r));
  const previous = baseline[0];
  const currentMargin = margin(current.incomeCents, current.expenseCents);
  return {
    period,
    prior,
    hasData: rows.length > 0,
    current,
    previous,
    netGrowth: growth(current.netCents, previous.netCents),
    incomeGrowth: growth(current.incomeCents, previous.incomeCents),
    expenseGrowth: growth(current.expenseCents, previous.expenseCents),
    margin: currentMargin,
    categories: totalsByCategory(accounts, rows),
    // Months with no transactions are left out of the baseline: an empty month is missing data, not a month of zero spending.
    anomalies: detectAnomalies({ currentExpenseCents: current.expenseCents, priorExpenseCents: baseline.filter((t) => t.count > 0).map((t) => t.expenseCents), margin: currentMargin }),
    uncategorized,
    unreconciled,
  };
}

/** How many months the trend chart and table cover, ending with the selected month. */
export const TREND_MONTHS = 6;

/** The selected month and the earlier ones, oldest first. A month with no rows comes back as missing, not zero. */
export async function getTrend(period: string): Promise<TrendPoint[]> {
  const periods = Array.from({ length: TREND_MONTHS }, (_, i) => priorPeriod(period, TREND_MONTHS - 1 - i));
  return trendPoints(await Promise.all(periods.map(async (p) => ({ period: p, rows: await rowsForPeriod(p) }))));
}
