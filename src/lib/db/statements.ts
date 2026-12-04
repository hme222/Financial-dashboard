import { db } from "./connection";

export type Statement = { id: number; name: string; period: string; source: string; uploaded_at: Date };
const COLUMNS = "id::int as id, name, period, source, uploaded_at";
export const PERIOD = /^\d{4}-(0[1-9]|1[0-2])$/;

export async function createStatement(input: { name: string; period: string; source: string }): Promise<Statement> {
  if (!PERIOD.test(input.period)) throw new Error("Period must be a month written YYYY-MM.");
  return (await db().query<Statement>(`insert into findash.statements (name, period, source) values ($1, $2, $3) returning ${COLUMNS}`, [input.name.trim(), input.period, input.source.trim()])).rows[0];
}

export async function listStatements(): Promise<Statement[]> {
  return (await db().query<Statement>(`select ${COLUMNS} from findash.statements order by period desc, id desc`)).rows;
}
