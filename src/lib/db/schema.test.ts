import { afterAll, beforeAll, describe, expect, it } from "vitest";
import type { Db } from "./connection";
import { freshTestDb } from "./test-db";

let db: Db;
let close: () => Promise<void>;
beforeAll(async () => ({ db, close } = await freshTestDb()));
afterAll(() => close());

const rejects = (sql: string, params?: unknown[]) => expect(db.query(sql, params)).rejects.toThrow();

describe("schema QA (written before the build; see docs/04-schema-qa.md)", () => {
  it("has exactly the four tables", async () => {
    const r = await db.query<{ table_name: string }>("select table_name from information_schema.tables where table_schema = 'public' order by 1");
    expect(r.rows.map((x) => x.table_name)).toEqual(["accounts", "reports", "statements", "transactions"]);
  });

  it("stores no aggregate: no total, balance, sum, growth, margin or count column anywhere", async () => {
    const r = await db.query<{ column_name: string }>("select column_name from information_schema.columns where table_schema = 'public'");
    const banned = new Set(["total", "totals", "balance", "sum", "growth", "margin", "count", "net", "profit", "average", "avg"]);
    expect(r.rows.map((x) => x.column_name).filter((c) => c.split("_").some((word) => banned.has(word)))).toEqual([]);
  });

  it("has no users table: the owner lives in the auth service", async () => {
    const r = await db.query("select 1 from information_schema.tables where table_schema = 'public' and table_name in ('users', 'profiles', 'owners')");
    expect(r.rows).toEqual([]);
  });

  it("accepts only the five account types", async () => {
    for (const [i, t] of ["asset", "liability", "income", "expense", "equity"].entries()) await db.query("insert into accounts (name, type, code) values ($1, $2, $3)", [`A ${t}`, t, `T${i}`]);
    await rejects("insert into accounts (name, type, code) values ('Bad', 'revenue', 'X1')");
  });

  it("keeps account codes unique", async () => {
    await rejects("insert into accounts (name, type, code) values ('Dup', 'asset', 'T0')");
  });

  it("refuses a zero or negative amount, and a type other than income or expense", async () => {
    await rejects("insert into transactions (date, description, amount, type) values ('2026-01-05', 'Zero', 0, 'expense')");
    await rejects("insert into transactions (date, description, amount, type) values ('2026-01-05', 'Negative', -10, 'expense')");
    await rejects("insert into transactions (date, description, amount, type) values ('2026-01-05', 'Refund', 10, 'refund')");
  });

  it("allows a transaction with no account, and defaults reconciled to false", async () => {
    const r = await db.query<{ account_id: number | null; reconciled: boolean }>("insert into transactions (date, description, amount, type) values ('2026-01-05', 'Coffee', 4.50, 'expense') returning account_id, reconciled");
    expect(r.rows[0]).toEqual({ account_id: null, reconciled: false });
  });

  it("refuses a transaction that points at an account that does not exist", async () => {
    await rejects("insert into transactions (date, description, amount, type, account_id) values ('2026-01-05', 'Ghost', 5, 'expense', 99999)");
  });

  it("refuses a period that is not a real month", async () => {
    await rejects("insert into statements (name, period, source) values ('Jan', '2026-13', 'csv')");
    await rejects("insert into reports (period) values ('January')");
  });

  it("turns row-level security on for every table", async () => {
    const r = await db.query<{ relname: string }>("select relname from pg_class where relnamespace = 'public'::regnamespace and relkind = 'r' and not relrowsecurity");
    expect(r.rows).toEqual([]);
  });
});
