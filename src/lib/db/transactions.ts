import { db } from "./connection";

export const TRANSACTION_TYPES = ["income", "expense"] as const;
export type TransactionType = (typeof TRANSACTION_TYPES)[number];

/** `amount` is a decimal string exactly as stored ("1250.00"). It is always positive; `type` gives the direction. */
export type Transaction = {
  id: number;
  date: string; // YYYY-MM-DD
  description: string;
  amount: string;
  account_id: number | null;
  type: TransactionType;
  reconciled: boolean;
  statement_id: number | null;
  created_at: Date;
};

const COLUMNS = "id::int as id, to_char(date, 'YYYY-MM-DD') as date, description, amount::text as amount, account_id::int as account_id, type, reconciled, statement_id::int as statement_id, created_at";

export type NewTransaction = { date: string; description: string; amount: string; type: TransactionType; account_id?: number | null; statement_id?: number | null };

function check(t: NewTransaction): void {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(t.date) || Number.isNaN(Date.parse(t.date))) throw new Error("Date must be a real date written YYYY-MM-DD.");
  if (!/^\d{1,12}(\.\d{1,2})?$/.test(t.amount) || Number(t.amount) <= 0) throw new Error("Amount must be a positive number with at most two decimals, for example 1250.00.");
  if (!(TRANSACTION_TYPES as readonly string[]).includes(t.type)) throw new Error("Type must be income or expense.");
  if (!t.description.trim()) throw new Error("Description is required.");
}

export async function createTransaction(t: NewTransaction): Promise<Transaction> {
  check(t);
  const r = await db().query<Transaction>(
    `insert into findash.transactions (date, description, amount, type, account_id, statement_id) values ($1, $2, $3, $4, $5, $6) returning ${COLUMNS}`,
    [t.date, t.description.trim(), t.amount, t.type, t.account_id ?? null, t.statement_id ?? null],
  );
  return r.rows[0];
}

export async function listTransactions(opts: { limit?: number } = {}): Promise<Transaction[]> {
  const limit = Math.min(Math.max(Math.trunc(opts.limit ?? 100), 1), 500);
  return (await db().query<Transaction>(`select ${COLUMNS} from findash.transactions order by date desc, id desc limit $1`, [limit])).rows;
}

export async function countTransactions(): Promise<number> {
  return (await db().query<{ n: number }>("select count(*)::int as n from findash.transactions")).rows[0].n;
}

/** Unfinished work is shown, never hidden: rows with no account yet. */
export async function countUncategorized(): Promise<number> {
  return (await db().query<{ n: number }>("select count(*)::int as n from findash.transactions where account_id is null")).rows[0].n;
}

export type TransactionFilter = { statementId?: number; uncategorized?: boolean; period?: string; limit?: number };

/** Newest first, optionally narrowed to one statement, one month, or the rows still waiting for a category. */
export async function findTransactions(filter: TransactionFilter = {}): Promise<Transaction[]> {
  const where: string[] = [];
  const params: unknown[] = [];
  if (filter.statementId !== undefined) where.push(`statement_id = $${params.push(filter.statementId)}`);
  if (filter.uncategorized) where.push("account_id is null");
  if (filter.period !== undefined) {
    const p = params.push(`${filter.period}-01`);
    where.push(`date >= $${p}::date and date < ($${p}::date + interval '1 month')`);
  }
  const limit = Math.min(Math.max(Math.trunc(filter.limit ?? 200), 1), 1000);
  const sql = `select ${COLUMNS} from findash.transactions ${where.length ? `where ${where.join(" and ")}` : ""} order by date desc, id desc limit $${params.push(limit)}`;
  return (await db().query<Transaction>(sql, params)).rows;
}

/** The rows the figures are computed from, for one month (YYYY-MM). No limit: a total over a truncated list would be wrong. */
export async function rowsForPeriod(period: string): Promise<Pick<Transaction, "amount" | "type" | "account_id">[]> {
  return (
    await db().query<Pick<Transaction, "amount" | "type" | "account_id">>(
      "select amount::text as amount, type, account_id::int as account_id from findash.transactions where date >= $1::date and date < ($1::date + interval '1 month')",
      [`${period}-01`],
    )
  ).rows;
}

/**
 * Puts transactions into an account, in one UPDATE. The transaction's type
 * follows the account's type, so a row can never be counted as income while
 * sitting in an expense account. Only income and expense accounts take
 * transactions. Passing null removes the category and leaves the type alone.
 */
export async function categorize(ids: number[], accountId: number | null): Promise<{ updated: number }> {
  const clean = [...new Set(ids.filter((n) => Number.isSafeInteger(n) && n > 0))];
  if (clean.length === 0) return { updated: 0 };
  if (accountId === null) {
    const r = await db().query<{ id: number }>("update findash.transactions set account_id = null where id = any($1::bigint[]) returning id::int as id", [clean]);
    return { updated: r.rows.length };
  }
  const account = (await db().query<{ type: string }>("select type from findash.accounts where id = $1", [accountId])).rows[0];
  if (!account) throw new Error("That account does not exist.");
  if (account.type !== "income" && account.type !== "expense") throw new Error(`Transactions can only be put in an income or expense account. This one is ${account.type === "asset" || account.type === "equity" ? "an" : "a"} ${account.type} account.`);
  const r = await db().query<{ id: number }>("update findash.transactions set account_id = $1, type = $2 where id = any($3::bigint[]) returning id::int as id", [accountId, account.type, clean]);
  return { updated: r.rows.length };
}

/** Records the owner's decision that these rows match the bank statement (or no longer do). One UPDATE. */
export async function setReconciled(ids: number[], reconciled: boolean): Promise<{ updated: number }> {
  const clean = [...new Set(ids.filter((n) => Number.isSafeInteger(n) && n > 0))];
  if (clean.length === 0) return { updated: 0 };
  const r = await db().query<{ id: number }>("update findash.transactions set reconciled = $1 where id = any($2::bigint[]) returning id::int as id", [reconciled, clean]);
  return { updated: r.rows.length };
}

export async function countUnreconciled(): Promise<number> {
  return (await db().query<{ n: number }>("select count(*)::int as n from findash.transactions where not reconciled")).rows[0].n;
}

/** Months that have any transactions, newest first, as YYYY-MM. */
export async function periodsWithData(): Promise<string[]> {
  return (await db().query<{ period: string }>("select distinct to_char(date, 'YYYY-MM') as period from findash.transactions order by 1 desc")).rows.map((r) => r.period);
}
