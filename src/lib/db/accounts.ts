import { db } from "./connection";

export const ACCOUNT_TYPES = ["asset", "liability", "income", "expense", "equity"] as const;
export type AccountType = (typeof ACCOUNT_TYPES)[number];
export type Account = { id: number; name: string; type: AccountType; code: string; created_at: Date };

const COLUMNS = "id::int as id, name, type, code, created_at";

export function isAccountType(v: unknown): v is AccountType {
  return typeof v === "string" && (ACCOUNT_TYPES as readonly string[]).includes(v);
}

export async function listAccounts(): Promise<Account[]> {
  return (await db().query<Account>(`select ${COLUMNS} from findash.accounts order by code`)).rows;
}

export async function getAccount(id: number): Promise<Account | null> {
  return (await db().query<Account>(`select ${COLUMNS} from findash.accounts where id = $1`, [id])).rows[0] ?? null;
}

export async function createAccount(input: { name: string; type: AccountType; code: string }): Promise<Account> {
  if (!isAccountType(input.type)) throw new Error(`Account type must be one of: ${ACCOUNT_TYPES.join(", ")}.`);
  const r = await db().query<Account>(`insert into findash.accounts (name, type, code) values ($1, $2, $3) returning ${COLUMNS}`, [input.name.trim(), input.type, input.code.trim()]);
  return r.rows[0];
}

/** Counted in SQL, not by fetching rows. */
export async function countAccounts(): Promise<number> {
  return (await db().query<{ n: number }>("select count(*)::int as n from findash.accounts")).rows[0].n;
}

/** An account that has transactions cannot be deleted: its history would lose its category. */
export async function deleteAccount(id: number): Promise<{ deleted: boolean; reason?: string }> {
  const used = (await db().query<{ n: number }>("select count(*)::int as n from findash.transactions where account_id = $1", [id])).rows[0].n;
  if (used > 0) return { deleted: false, reason: `This account has ${used} transaction${used === 1 ? "" : "s"}. Move them to another account first.` };
  const r = await db().query<{ id: number }>("delete from findash.accounts where id = $1 returning id::int as id", [id]);
  return r.rows.length ? { deleted: true } : { deleted: false, reason: "No account with that id." };
}
