import { readFileSync } from "node:fs";
import { Pool } from "pg";

/**
 * The one place the app connects to the database. Every data-access file in
 * this folder goes through `db()`, and nothing outside `src/lib/db` runs SQL.
 * DATABASE_URL signs in as `findash_app`, which can reach the `findash` schema
 * only; every query names the schema (`findash.accounts`).
 * Server only: never import this from a client component.
 */
export type Db = { query: <T = Record<string, unknown>>(text: string, params?: unknown[]) => Promise<{ rows: T[] }> };

export class DatabaseNotConfigured extends Error {
  constructor() {
    super("The database is not set up yet. Add DATABASE_URL to .env.local (see README).");
  }
}

/**
 * The connection is encrypted and the server's certificate is checked. If the
 * host's certificate is not signed by a public authority, download its CA
 * certificate and point DATABASE_CA_CERT at the file. Checking is never turned off.
 */
function sslFor(url: string): { ca?: string } | undefined {
  if (/@(localhost|127\.0\.0\.1)[:/]/.test(url)) return undefined;
  const caPath = process.env.DATABASE_CA_CERT;
  return caPath ? { ca: readFileSync(caPath, "utf8") } : {};
}

/** At most this many connections at once. Five by default; set DATABASE_POOL_MAX lower if the host caps connections. */
function poolSize(): number {
  const n = Number(process.env.DATABASE_POOL_MAX);
  return Number.isInteger(n) && n >= 1 && n <= 20 ? n : 5;
}

// One pool for the whole server process. It is kept on globalThis because the
// bundler can load this module more than once (one copy per route), and a pool
// per copy would multiply the connections held open.
const globalForDb = globalThis as typeof globalThis & { __findashPool?: Pool };
let override: Db | null = null;

export function db(): Db {
  if (override) return override;
  const url = process.env.DATABASE_URL;
  if (!url) throw new DatabaseNotConfigured();
  globalForDb.__findashPool ??= new Pool({ connectionString: url, max: poolSize(), ssl: sslFor(url) });
  const p = globalForDb.__findashPool;
  return { query: async (text, params) => ({ rows: (await p.query(text, params)).rows }) };
}

/** Tests point the data-access layer at an in-memory Postgres. Pass null to undo. */
export function setDbForTests(d: Db | null): void {
  override = d;
}
