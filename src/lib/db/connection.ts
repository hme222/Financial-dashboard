import { Pool } from "pg";

/**
 * The one place the app connects to the database. Every data-access file in
 * this folder goes through `db()`, and nothing outside `src/lib/db` runs SQL.
 * Server only: never import this from a client component.
 */
export type Db = { query: <T = Record<string, unknown>>(text: string, params?: unknown[]) => Promise<{ rows: T[] }> };

export class DatabaseNotConfigured extends Error {
  constructor() {
    super("The database is not set up yet. Add DATABASE_URL to .env.local (see README).");
  }
}

let pool: Pool | null = null;
let override: Db | null = null;

export function db(): Db {
  if (override) return override;
  const url = process.env.DATABASE_URL;
  if (!url) throw new DatabaseNotConfigured();
  pool ??= new Pool({ connectionString: url, max: 5, ssl: /localhost|127\.0\.0\.1/.test(url) ? undefined : { rejectUnauthorized: false } });
  const p = pool;
  return { query: async (text, params) => ({ rows: (await p.query(text, params)).rows }) };
}

/** Tests point the data-access layer at an in-memory Postgres. Pass null to undo. */
export function setDbForTests(d: Db | null): void {
  override = d;
}
