import { readFileSync, readdirSync } from "node:fs";
import path from "node:path";
import { PGlite } from "@electric-sql/pglite";
import { setDbForTests, type Db } from "./connection";

/** A throwaway in-memory Postgres with every migration applied, in file order. Tests only. */
export async function freshTestDb(opts: { asAppUser?: boolean } = {}): Promise<{ db: Db; close: () => Promise<void> }> {
  const pg = new PGlite();
  // Stand-ins for what already exists in the shared database: the app's user, and another app's table.
  await pg.exec("create role findash_app nologin nosuperuser noinherit; create table public.other_apps_data (id int primary key, secret text); insert into public.other_apps_data values (1, 'not yours');");
  const dir = path.resolve(import.meta.dirname, "../../../supabase/migrations");
  for (const f of readdirSync(dir).filter((n) => n.endsWith(".sql")).sort()) await pg.exec(readFileSync(path.join(dir, f), "utf8"));
  // The data-access tests run as the restricted user, so they prove its grants are enough.
  if (opts.asAppUser) await pg.exec("set role findash_app");
  const db: Db = { query: async (text, params) => ({ rows: (await pg.query(text, params)).rows as never[] }) };
  setDbForTests(db);
  return {
    db,
    close: async () => {
      setDbForTests(null);
      await pg.close();
    },
  };
}
