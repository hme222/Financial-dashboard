import { db } from "./connection";
import { PERIOD } from "./statements";

/** Stored prose only. The figures a report talks about are recomputed from findash.transactions every time. */
export type Report = { id: number; period: string; commentary: string | null; summary: string | null; created_at: Date };
const COLUMNS = "id::int as id, period, commentary, summary, created_at";

export async function createReport(input: { period: string; commentary?: string | null; summary?: string | null }): Promise<Report> {
  if (!PERIOD.test(input.period)) throw new Error("Period must be a month written YYYY-MM.");
  return (await db().query<Report>(`insert into findash.reports (period, commentary, summary) values ($1, $2, $3) returning ${COLUMNS}`, [input.period, input.commentary ?? null, input.summary ?? null])).rows[0];
}

export async function latestReport(period: string): Promise<Report | null> {
  return (await db().query<Report>(`select ${COLUMNS} from findash.reports where period = $1 order by created_at desc, id desc limit 1`, [period])).rows[0] ?? null;
}
