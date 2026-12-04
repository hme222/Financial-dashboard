import { readFileSync, readdirSync } from "node:fs";
import path from "node:path";
import { PGlite } from "@electric-sql/pglite";
import { setDbForTests, type Db } from "./connection";

/** A throwaway in-memory Postgres with every migration applied, in file order. Tests only. */
export async function freshTestDb(): Promise<{ db: Db; close: () => Promise<void> }> {
  const pg = new PGlite();
  const dir = path.resolve(import.meta.dirname, "../../../supabase/migrations");
  for (const f of readdirSync(dir).filter((n) => n.endsWith(".sql")).sort()) await pg.exec(readFileSync(path.join(dir, f), "utf8"));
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
