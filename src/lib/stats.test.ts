import { describe, expect, it } from "vitest";
import { closingBalanceCheck, detectAnomalies, growth, margin, MARGIN_FLOOR, marginFloor, priorPeriod, SPEND_SPIKE_MULTIPLE, spendSpike, totals, totalsByCategory, type StatRow } from "./stats";

/**
 * The five rows of docs/sample-statement.csv, categorized. Expected values
 * were added by hand before these assertions were written:
 *   income   2500.00 + 1750.50         = 4250.50
 *   expenses 1200.00 + 89.99 + 18.75   = 1308.74
 *   net      4250.50 - 1308.74         = 2941.76
 *   margin   2941.76 / 4250.50         = 0.69210 (to five places)
 */
const SALES = 1, RENT = 2, SOFTWARE = 3, MEALS = 4, TRAVEL = 5;
const ACCOUNTS = [
  { id: SALES, name: "Sales", type: "income" },
  { id: RENT, name: "Rent", type: "expense" },
  { id: SOFTWARE, name: "Software", type: "expense" },
  { id: MEALS, name: "Meals", type: "expense" },
  { id: TRAVEL, name: "Travel", type: "expense" },
  { id: 9, name: "Checking", type: "asset" },
];
const ROWS: StatRow[] = [
  { amount: "2500.00", type: "income", account_id: SALES },
  { amount: "1200.00", type: "expense", account_id: RENT },
  { amount: "89.99", type: "expense", account_id: SOFTWARE },
  { amount: "1750.50", type: "income", account_id: SALES },
  { amount: "18.75", type: "expense", account_id: MEALS },
];

describe("totals", () => {
  it("matches the hand calculation for the sample statement", () => {
    expect(totals(ROWS)).toEqual({ incomeCents: 425050, expenseCents: 130874, netCents: 294176, count: 5 });
  });
  it("is zero for no rows", () => {
    expect(totals([])).toEqual({ incomeCents: 0, expenseCents: 0, netCents: 0, count: 0 });
  });
  it("can be negative", () => {
    expect(totals([{ amount: "10.00", type: "income", account_id: null }, { amount: "25.00", type: "expense", account_id: null }]).netCents).toBe(-1500);
  });
});

describe("totals by category", () => {
  it("lists every income and expense account, largest first, with zero for an unused one", () => {
    expect(totalsByCategory(ACCOUNTS, ROWS)).toEqual([
      { accountId: SALES, name: "Sales", type: "income", cents: 425050, count: 2 },
      { accountId: RENT, name: "Rent", type: "expense", cents: 120000, count: 1 },
      { accountId: SOFTWARE, name: "Software", type: "expense", cents: 8999, count: 1 },
      { accountId: MEALS, name: "Meals", type: "expense", cents: 1875, count: 1 },
      { accountId: TRAVEL, name: "Travel", type: "expense", cents: 0, count: 0 },
    ]);
  });
  it("shows uncategorized rows on their own line instead of hiding them", () => {
    const lines = totalsByCategory(ACCOUNTS, [...ROWS, { amount: "40.00", type: "expense", account_id: null }, { amount: "2.50", type: "expense", account_id: 999 }]);
    expect(lines.find((l) => l.accountId === null)).toEqual({ accountId: null, name: "Uncategorized", type: "uncategorized", cents: 4250, count: 2 });
  });
  it("has no uncategorized line when everything is categorized, and no lines at all with no accounts and no rows", () => {
    expect(totalsByCategory(ACCOUNTS, ROWS).some((l) => l.accountId === null)).toBe(false);
    expect(totalsByCategory([], [])).toEqual([]);
  });
  it("adds up to the same total as totals()", () => {
    const lines = totalsByCategory(ACCOUNTS, ROWS);
    expect(lines.filter((l) => l.type === "expense").reduce((a, l) => a + l.cents, 0)).toBe(totals(ROWS).expenseCents);
  });
});

describe("growth", () => {
  it("is the change over the prior figure", () => {
    expect(growth(150000, 100000)).toBe(0.5);
    expect(growth(50000, 100000)).toBe(-0.5); // a fall is a valid answer, not clamped to zero
    expect(growth(100000, 100000)).toBe(0);
  });
  it("cannot be computed without a prior figure", () => {
    expect(growth(150000, 0)).toBeNull();
    expect(growth(0, 0)).toBeNull();
  });
  it("reads a smaller loss as an improvement", () => {
    expect(growth(-5000, -10000)).toBe(0.5);
  });
});

describe("margin", () => {
  it("matches the hand calculation for the sample statement", () => {
    expect(margin(425050, 130874)).toBeCloseTo(0.6921, 4);
  });
  it("can be negative, and cannot be computed with no income", () => {
    expect(margin(100000, 150000)).toBe(-0.5);
    expect(margin(0, 5000)).toBeNull();
  });
});

describe("anomalies are decided by code", () => {
  const prior = [100000, 120000, 80000]; // average 100000 by hand
  it("flags spending above 1.5 times the average, and not at exactly 1.5 times", () => {
    expect(SPEND_SPIKE_MULTIPLE).toBe(1.5);
    expect(spendSpike(150000, prior)).toBeNull();
    expect(spendSpike(150001, prior)).toEqual({ kind: "spend_spike", currentCents: 150001, averageCents: 100000, multiple: 1.50001 });
  });
  it("raises no spike without a baseline", () => {
    expect(spendSpike(999999, [])).toBeNull();
    expect(spendSpike(999999, [0, 0])).toBeNull();
  });
  it("flags a margin under 10%, and not at exactly 10%", () => {
    expect(MARGIN_FLOOR).toBe(0.1);
    expect(marginFloor(0.1)).toBeNull();
    expect(marginFloor(0.0999)).toEqual({ kind: "margin_floor", margin: 0.0999, floor: 0.1 });
    expect(marginFloor(-0.5)).toEqual({ kind: "margin_floor", margin: -0.5, floor: 0.1 });
  });
  it("does not call an unknown margin a breach", () => {
    expect(marginFloor(null)).toBeNull();
  });
  it("returns an empty list when the checks ran and found nothing", () => {
    expect(detectAnomalies({ currentExpenseCents: 130874, priorExpenseCents: [], margin: margin(425050, 130874) })).toEqual([]);
    expect(detectAnomalies({ currentExpenseCents: 200000, priorExpenseCents: prior, margin: 0.05 }).map((a) => a.kind)).toEqual(["spend_spike", "margin_floor"]);
  });
});

describe("closing balance check", () => {
  it("is balanced only at exactly zero", () => {
    expect(closingBalanceCheck(294176, 294176)).toEqual({ differenceCents: 0, balanced: true });
    expect(closingBalanceCheck(294176, 294177)).toEqual({ differenceCents: -1, balanced: false });
    expect(closingBalanceCheck(294176, 290000)).toEqual({ differenceCents: 4176, balanced: false });
  });
});

describe("prior period", () => {
  it("steps back across a year boundary", () => {
    expect(priorPeriod("2026-03")).toBe("2026-02");
    expect(priorPeriod("2026-01")).toBe("2025-12");
    expect(priorPeriod("2026-02", 3)).toBe("2025-11");
  });
});

import { trendPoints } from "./stats";

describe("trendPoints", () => {
  // 2026-09: income 1,000.00, expense 400.25 -> net 599.75. 2026-10: no rows. 2026-11: income 100.10 + 200.20 = 300.30, expense 50.05 -> net 250.25.
  const pts = trendPoints([
    { period: "2026-09", rows: [{ amount: "1000.00", type: "income", account_id: null }, { amount: "400.25", type: "expense", account_id: null }] },
    { period: "2026-10", rows: [] },
    { period: "2026-11", rows: [{ amount: "100.10", type: "income", account_id: 1 }, { amount: "200.20", type: "income", account_id: 1 }, { amount: "50.05", type: "expense", account_id: 2 }] },
  ]);
  it("totals each month in whole cents, in the order given", () => {
    expect(pts[0]).toEqual({ period: "2026-09", hasData: true, incomeCents: 100000, expenseCents: 40025, netCents: 59975 });
    expect(pts[2]).toEqual({ period: "2026-11", hasData: true, incomeCents: 30030, expenseCents: 5005, netCents: 25025 });
  });
  it("marks a month with no rows as missing (null), never as zero", () => {
    expect(pts[1]).toEqual({ period: "2026-10", hasData: false, incomeCents: null, expenseCents: null, netCents: null });
  });
});
