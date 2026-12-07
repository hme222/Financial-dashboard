import { readFileSync } from "node:fs";
import path from "node:path";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { parseStatementCsv } from "../csv";
import { getPeriodFigures } from "../dashboard";
import { toCents } from "../money";
import { closingBalanceCheck } from "../stats";
import { createAccount, deleteAccount } from "./accounts";
import { importStatement, listStatementProgress, statementSums } from "./statements";
import { freshTestDb } from "./test-db";
import { categorize, countTransactions, countUncategorized, countUnreconciled, findTransactions, periodsWithData, setReconciled } from "./transactions";

/**
 * The Module 2 lab, end to end, as the restricted database user: import the
 * five-row sample, categorize, reconcile, and check the numbers against a
 * hand calculation (see docs/05-bookkeeping-qa.md).
 */
const SAMPLE = readFileSync(path.resolve(import.meta.dirname, "../../../docs/sample-statement.csv"), "utf8");

let close: () => Promise<void>;
let statementId: number;
const account: Record<string, number> = {};

beforeAll(async () => {
  ({ close } = await freshTestDb({ asAppUser: true }));
  for (const [name, type, code] of [["Sales", "income", "4000"], ["Rent", "expense", "5000"], ["Software", "expense", "5100"], ["Meals", "expense", "5200"], ["Checking", "asset", "1000"]] as const) {
    account[name] = (await createAccount({ name, type, code })).id;
  }
});
afterAll(() => close());

describe("import", () => {
  it("creates one statement and five transactions in one go", async () => {
    const { rows, skipped } = parseStatementCsv(SAMPLE);
    expect(skipped).toEqual([]);
    const r = await importStatement({ name: "January checking", period: "2026-01", source: "csv", rows });
    statementId = r.statement.id;
    expect(r.imported).toBe(5);
    expect(await countTransactions()).toBe(5); // check 1 of 3: the count
  });

  it("leaves every imported row uncategorized and unreconciled, and says so", async () => {
    expect(await countUncategorized()).toBe(5); // check 2 of 3: the uncategorized count
    expect(await countUnreconciled()).toBe(5);
    expect(await listStatementProgress()).toMatchObject([{ id: statementId, name: "January checking", transactions: 5, unreconciled: 5, uncategorized: 5 }]);
  });

  it("imports nothing when asked to import nothing, or into a period that is not a month", async () => {
    await expect(importStatement({ name: "Empty", period: "2026-01", source: "csv", rows: [] })).rejects.toThrow(/no rows/);
    await expect(importStatement({ name: "Bad", period: "January", source: "csv", rows: parseStatementCsv(SAMPLE).rows })).rejects.toThrow(/YYYY-MM/);
    expect(await countTransactions()).toBe(5);
  });

  it("lands whole or not at all: one bad row stops the entire import", async () => {
    const rows = [...parseStatementCsv(SAMPLE).rows, { date: "2026-01-30", description: "Broken", amount: "-5.00", type: "expense" as const }];
    await expect(importStatement({ name: "Partial?", period: "2026-01", source: "csv", rows })).rejects.toThrow();
    expect(await countTransactions()).toBe(5);
    expect(await listStatementProgress()).toHaveLength(1);
  });
});

describe("categorize", () => {
  const byDescription = async () => Object.fromEntries((await findTransactions({ statementId })).map((t) => [t.description, t]));

  it("puts several rows in an account with one update", async () => {
    const t = await byDescription();
    expect(await categorize([t["Client invoice 1001"].id, t["Client invoice 1002"].id], account.Sales)).toEqual({ updated: 2 });
    expect(await categorize([t["Office rent"].id], account.Rent)).toEqual({ updated: 1 });
    expect(await categorize([t["Software subscription"].id], account.Software)).toEqual({ updated: 1 });
    expect(await countUncategorized()).toBe(1);
    expect((await findTransactions({ uncategorized: true })).map((x) => x.description)).toEqual(["Coffee with client, downtown"]);
  });

  it("makes the type follow the account, so a row is never counted on both sides", async () => {
    const t = await byDescription();
    // Put an expense row in the income account by mistake: it becomes income, visibly, rather than an expense hiding in Sales.
    await categorize([t["Coffee with client, downtown"].id], account.Sales);
    expect((await byDescription())["Coffee with client, downtown"].type).toBe("income");
    await categorize([t["Coffee with client, downtown"].id], account.Meals);
    expect((await byDescription())["Coffee with client, downtown"]).toMatchObject({ type: "expense", account_id: account.Meals });
  });

  it("refuses an account that is not income or expense, and one that does not exist", async () => {
    const t = await byDescription();
    await expect(categorize([t["Office rent"].id], account.Checking)).rejects.toThrow(/income or expense account. This one is an asset account/);
    await expect(categorize([t["Office rent"].id], 99999)).rejects.toThrow(/does not exist/);
    expect((await byDescription())["Office rent"].account_id).toBe(account.Rent);
  });

  it("can remove a category again, and ignores ids that are not ids", async () => {
    const t = await byDescription();
    expect(await categorize([t["Office rent"].id], null)).toEqual({ updated: 1 });
    expect(await countUncategorized()).toBe(1);
    await categorize([t["Office rent"].id], account.Rent);
    expect(await categorize([0, -1, 1.5, Number.NaN], account.Rent)).toEqual({ updated: 0 });
    expect(await countUncategorized()).toBe(0);
  });

  it("will not delete an account that now has transactions", async () => {
    expect((await deleteAccount(account.Sales)).deleted).toBe(false);
  });
});

describe("reconcile", () => {
  it("sums reconciled and unreconciled amounts in SQL", async () => {
    const all = await findTransactions({ statementId });
    const rent = all.find((t) => t.description === "Office rent")!;
    expect(await setReconciled(all.filter((t) => t.id !== rent.id).map((t) => t.id), true)).toEqual({ updated: 4 });
    // By hand: reconciled income 2500.00 + 1750.50 = 4250.50; reconciled expenses 89.99 + 18.75 = 108.74; rent 1200.00 still open.
    expect(await statementSums(statementId)).toEqual({ reconciledIncome: "4250.50", reconciledExpense: "108.74", unreconciledIncome: "0.00", unreconciledExpense: "1200.00", unreconciledCount: 1 });
    expect(await countUnreconciled()).toBe(1);
  });

  it("does not balance against the statement until the last row is reconciled", async () => {
    const closing = toCents("2941.76"); // the statement's net movement, added by hand
    const net = async () => {
      const s = await statementSums(statementId);
      return toCents(s.reconciledIncome) - toCents(s.reconciledExpense);
    };
    expect(closingBalanceCheck(await net(), closing)).toEqual({ differenceCents: 120000, balanced: false });
    const rent = (await findTransactions({ statementId })).find((t) => t.description === "Office rent")!;
    await setReconciled([rent.id], true);
    expect(closingBalanceCheck(await net(), closing)).toEqual({ differenceCents: 0, balanced: true }); // check 3 of 3
    expect((await listStatementProgress())[0]).toMatchObject({ unreconciled: 0, uncategorized: 0 });
  });

  it("can be undone", async () => {
    const one = (await findTransactions({ statementId }))[0];
    await setReconciled([one.id], false);
    expect(await countUnreconciled()).toBe(1);
    await setReconciled([one.id], true);
  });
});

describe("the figures page -> wrappers -> stats -> rows", () => {
  it("returns the hand-calculated figures for January 2026", async () => {
    const f = await getPeriodFigures("2026-01");
    expect(f.current).toEqual({ incomeCents: 425050, expenseCents: 130874, netCents: 294176, count: 5 });
    expect(f.margin).toBeCloseTo(0.6921, 4);
    expect(f.categories.map((c) => [c.name, c.cents])).toEqual([["Sales", 425050], ["Rent", 120000], ["Software", 8999], ["Meals", 1875]]);
    expect(f).toMatchObject({ hasData: true, prior: "2025-12", uncategorized: 0, unreconciled: 0 });
  });

  it("says growth cannot be computed when the month before has no data, and raises no anomaly without a baseline", async () => {
    const f = await getPeriodFigures("2026-01");
    expect([f.netGrowth, f.incomeGrowth, f.expenseGrowth]).toEqual([null, null, null]);
    expect(f.anomalies).toEqual([]);
  });

  it("shows an empty month as empty, not as an error and not as zeros dressed up as data", async () => {
    const f = await getPeriodFigures("2026-06");
    expect(f.hasData).toBe(false);
    expect(f.current).toEqual({ incomeCents: 0, expenseCents: 0, netCents: 0, count: 0 });
    expect(f.margin).toBeNull();
  });

  it("compares against the month before, and flags a spending spike, once there is a second month", async () => {
    await importStatement({ name: "February checking", period: "2026-02", source: "csv", rows: [
      { date: "2026-02-03", description: "Client invoice 1003", amount: "3000.00", type: "income" },
      { date: "2026-02-10", description: "New laptop", amount: "2900.00", type: "expense" },
    ] });
    const f = await getPeriodFigures("2026-02");
    // By hand: net 3000.00 - 2900.00 = 100.00; growth (100.00 - 2941.76) / 2941.76 = -0.96601; margin 100 / 3000 = 0.03333.
    expect(f.current.netCents).toBe(10000);
    expect(f.netGrowth).toBeCloseTo(-0.96601, 4);
    expect(f.margin).toBeCloseTo(0.03333, 4);
    // Spending 2900.00 against a one-month baseline of 1308.74: 1.5 x 1308.74 = 1963.11, so it is a spike. Margin 3.3% is under the 10% floor.
    expect(f.anomalies.map((a) => a.kind)).toEqual(["spend_spike", "margin_floor"]);
    expect(f.uncategorized).toBe(2);
    expect(await periodsWithData()).toEqual(["2026-02", "2026-01"]);
  });
});
