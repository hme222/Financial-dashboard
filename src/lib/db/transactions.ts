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
