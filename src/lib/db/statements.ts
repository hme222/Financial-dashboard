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

export type ImportRow = { date: string; description: string; amount: string; type: "income" | "expense" };

/**
 * Creates the statement and all of its transactions in one SQL statement, so
 * an import either lands whole or not at all, and 500 rows are one round trip
 * rather than 500.
 */
export async function importStatement(input: { name: string; period: string; source: string; rows: ImportRow[] }): Promise<{ statement: Statement; imported: number }> {
  if (!PERIOD.test(input.period)) throw new Error("Period must be a month written YYYY-MM.");
  if (!input.name.trim()) throw new Error("Give the statement a name.");
  if (input.rows.length === 0) throw new Error("There are no rows to import.");
  const r = await db().query<Statement & { imported: number }>(
    `with s as (
       insert into findash.statements (name, period, source) values ($1, $2, $3) returning *
     ), t as (
       insert into findash.transactions (date, description, amount, type, statement_id)
       select d::date, x, a::numeric, y, s.id
       from s, unnest($4::text[], $5::text[], $6::text[], $7::text[]) as u(d, x, a, y)
       returning id
     )
     select s.id::int as id, s.name, s.period, s.source, s.uploaded_at, (select count(*)::int from t) as imported from s`,
    [input.name.trim(), input.period, input.source.trim() || "csv", input.rows.map((x) => x.date), input.rows.map((x) => x.description), input.rows.map((x) => x.amount), input.rows.map((x) => x.type)],
  );
  const { imported, ...statement } = r.rows[0];
  return { statement, imported };
}

export async function getStatement(id: number): Promise<Statement | null> {
  return (await db().query<Statement>(`select ${COLUMNS} from findash.statements where id = $1`, [id])).rows[0] ?? null;
}

export type StatementProgress = Statement & { transactions: number; unreconciled: number; uncategorized: number };

/** Every statement with its counts of unfinished work, counted in SQL. */
export async function listStatementProgress(): Promise<StatementProgress[]> {
  return (
    await db().query<StatementProgress>(
      `select s.id::int as id, s.name, s.period, s.source, s.uploaded_at,
              count(t.id)::int as transactions,
              count(t.id) filter (where not t.reconciled)::int as unreconciled,
              count(t.id) filter (where t.account_id is null)::int as uncategorized
       from findash.statements s left join findash.transactions t on t.statement_id = s.id
       group by s.id order by s.period desc, s.id desc`,
    )
  ).rows;
}

/** Reconciled and unreconciled sums for one statement, as decimal strings, summed in SQL. */
export async function statementSums(id: number): Promise<{ reconciledIncome: string; reconciledExpense: string; unreconciledIncome: string; unreconciledExpense: string; unreconciledCount: number }> {
  return (
    await db().query<{ reconciledIncome: string; reconciledExpense: string; unreconciledIncome: string; unreconciledExpense: string; unreconciledCount: number }>(
      `select coalesce(sum(amount) filter (where reconciled and type = 'income'), 0)::numeric(14,2)::text as "reconciledIncome",
              coalesce(sum(amount) filter (where reconciled and type = 'expense'), 0)::numeric(14,2)::text as "reconciledExpense",
              coalesce(sum(amount) filter (where not reconciled and type = 'income'), 0)::numeric(14,2)::text as "unreconciledIncome",
              coalesce(sum(amount) filter (where not reconciled and type = 'expense'), 0)::numeric(14,2)::text as "unreconciledExpense",
              count(*) filter (where not reconciled)::int as "unreconciledCount"
       from findash.transactions where statement_id = $1`,
      [id],
    )
  ).rows[0];
}
