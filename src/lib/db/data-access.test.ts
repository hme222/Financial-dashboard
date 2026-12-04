import { afterAll, beforeAll, describe, expect, it } from "vitest";
import type { Db } from "./connection";
import { countAccounts, createAccount, deleteAccount, getAccount, listAccounts } from "./accounts";
import { createReport, latestReport } from "./reports";
import { createStatement, listStatements } from "./statements";
import { freshTestDb } from "./test-db";
import { countTransactions, countUncategorized, createTransaction, listTransactions } from "./transactions";

let db: Db;
let close: () => Promise<void>;
beforeAll(async () => ({ db, close } = await freshTestDb({ asAppUser: true })));
afterAll(() => close());

describe("data-access layer against a real Postgres, signed in as the restricted app user", () => {
  it("is running as findash_app", async () => {
    expect((await db.query<{ u: string }>("select current_user as u")).rows[0].u).toBe("findash_app");
  });

  it("cannot read or write another app's table in the same database", async () => {
    await expect(db.query("select * from public.other_apps_data")).rejects.toThrow(/permission denied/);
    await expect(db.query("insert into public.other_apps_data values (2, 'x')")).rejects.toThrow(/permission denied/);
    await expect(db.query("delete from public.other_apps_data")).rejects.toThrow(/permission denied/);
  });

  it("cannot change the shape of the database, in its own schema or outside it", async () => {
    await expect(db.query("create table findash.extra (id int)")).rejects.toThrow(/permission denied/);
    await expect(db.query("drop table findash.accounts")).rejects.toThrow(/must be owner/);
    await expect(db.query("alter table findash.accounts add column balance numeric")).rejects.toThrow(/must be owner/);
    await expect(db.query("drop table public.other_apps_data")).rejects.toThrow(/must be owner|permission denied/);
  });

  it("starts empty: no seed rows", async () => {
    expect(await countAccounts()).toBe(0);
    expect(await countTransactions()).toBe(0);
  });

  it("creates and reads accounts", async () => {
    const sales = await createAccount({ name: " Sales ", type: "income", code: "4000" });
    await createAccount({ name: "Rent", type: "expense", code: "5000" });
    expect(sales).toMatchObject({ id: expect.any(Number), name: "Sales", type: "income", code: "4000" });
    expect((await listAccounts()).map((a) => a.code)).toEqual(["4000", "5000"]);
    expect(await getAccount(sales.id)).toMatchObject({ name: "Sales" });
    expect(await getAccount(123456)).toBeNull();
  });

  it("refuses an account type that is not one of the five", async () => {
    await expect(createAccount({ name: "X", type: "revenue" as never, code: "9" })).rejects.toThrow(/one of/);
  });

  it("stores a transaction exactly as entered, amount as a two-decimal string", async () => {
    const [sales] = await listAccounts();
    const t = await createTransaction({ date: "2026-01-15", description: "Invoice 1", amount: "1250", type: "income", account_id: sales.id });
    expect(t).toMatchObject({ date: "2026-01-15", description: "Invoice 1", amount: "1250.00", type: "income", account_id: sales.id, reconciled: false, statement_id: null });
  });

  it("refuses bad input before it reaches the database", async () => {
    const ok = { date: "2026-01-15", description: "x", amount: "10.00", type: "expense" as const };
    await expect(createTransaction({ ...ok, amount: "-10" })).rejects.toThrow(/positive/);
    await expect(createTransaction({ ...ok, amount: "$10" })).rejects.toThrow(/positive/);
    await expect(createTransaction({ ...ok, amount: "10.999" })).rejects.toThrow(/positive/);
    await expect(createTransaction({ ...ok, date: "01/15/2026" })).rejects.toThrow(/YYYY-MM-DD/);
    await expect(createTransaction({ ...ok, type: "refund" as never })).rejects.toThrow(/income or expense/);
    await expect(createTransaction({ ...ok, description: "  " })).rejects.toThrow(/required/);
  });

  it("counts uncategorized rows in SQL, and lists newest first", async () => {
    await createTransaction({ date: "2026-01-20", description: "Coffee", amount: "4.50", type: "expense" });
    expect(await countTransactions()).toBe(2);
    expect(await countUncategorized()).toBe(1);
    expect((await listTransactions()).map((t) => t.description)).toEqual(["Coffee", "Invoice 1"]);
  });

  it("will not delete an account that has transactions, and says why", async () => {
    const [sales, rent] = await listAccounts();
    expect(await deleteAccount(sales.id)).toEqual({ deleted: false, reason: "This account has 1 transaction. Move them to another account first." });
    expect(await deleteAccount(rent.id)).toEqual({ deleted: true });
    expect(await deleteAccount(rent.id)).toEqual({ deleted: false, reason: "No account with that id." });
    expect(await countAccounts()).toBe(1);
  });

  it("stores statements and report prose", async () => {
    const s = await createStatement({ name: "January checking", period: "2026-01", source: "csv" });
    expect(s).toMatchObject({ period: "2026-01", source: "csv" });
    expect(await listStatements()).toHaveLength(1);
    await expect(createStatement({ name: "Bad", period: "Jan 2026", source: "csv" })).rejects.toThrow(/YYYY-MM/);
    expect(await latestReport("2026-01")).toBeNull();
    await createReport({ period: "2026-01", summary: "First" });
    await createReport({ period: "2026-01", summary: "Second" });
    expect((await latestReport("2026-01"))?.summary).toBe("Second");
  });
});
