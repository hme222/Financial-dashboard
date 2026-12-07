import Link from "next/link";
import { Suspense } from "react";
import { requireOwner } from "@/lib/auth/supabase";
import { DatabaseNotConfigured } from "@/lib/db/connection";
import { getPeriodFigures, getTrend } from "@/lib/dashboard";
import { latestReport, type Report } from "@/lib/db/reports";
import { PERIOD } from "@/lib/db/statements";
import { periodsWithData } from "@/lib/db/transactions";
import { formatCents } from "@/lib/money";
import type { PeriodFigures } from "@/lib/dashboard";
import type { TrendPoint } from "@/lib/stats";
import { generateCommentaryAction } from "../actions";
import { TrendChart } from "../_ui/trend-chart";
import { button, field, Flash, Loading, one, Shell, Unfinished, type Search } from "../_ui/shell";

export const metadata = { title: "Report · Financial dashboard" };

/** A month's report: figures and chart from code, commentary from Claude only when it passes the number check. Formats and lays out; computes nothing. */
async function load(requested: string | undefined): Promise<{ figures: PeriodFigures; trend: TrendPoint[]; report: Report | null; periods: string[] } | { problem: string } | { empty: true }> {
  try {
    const periods = await periodsWithData();
    if (periods.length === 0) return { empty: true };
    const period = requested && PERIOD.test(requested) ? requested : periods[0];
    const [figures, trend, report] = await Promise.all([getPeriodFigures(period), getTrend(period), latestReport(period)]);
    return { figures, trend, report, periods };
  } catch (e) {
    if (e instanceof DatabaseNotConfigured) return { problem: e.message };
    console.error("report failed", e);
    return { problem: "The database could not be reached. Check DATABASE_URL and that the migration has been applied." };
  }
}

async function Content({ searchParams }: { searchParams: Search }) {
  await requireOwner();
  const q = await searchParams;
  const result = await load(one(q.period));
  if ("problem" in result) return <p role="alert" className="mt-6 rounded-md border border-red-300 bg-red-50 p-4 text-red-900">{result.problem}</p>;
  if ("empty" in result) return <p className="mt-6 rounded-md border border-zinc-300 p-4 text-sm">There are no transactions yet, so there is no report. <Link href="/statements" className="underline">Import a statement</Link> first.</p>;
  const { figures: f, trend, report, periods } = result;
  const aiOn = Boolean(process.env.ANTHROPIC_API_KEY);
  return (
    <>
      <Flash ok={one(q.ok)} error={one(q.error)} />
      <form method="get" className="mt-4 flex items-end gap-3">
        <label className="flex flex-col gap-1 text-sm">
          Month
          <select name="period" defaultValue={f.period} className={field}>{(periods.includes(f.period) ? periods : [f.period, ...periods]).map((p) => <option key={p} value={p}>{p}</option>)}</select>
        </label>
        <button type="submit" className={button}>Show</button>
        <a href={`/report/export?period=${f.period}`} className="text-sm underline">Download as Markdown</a>
      </form>
      <Unfinished uncategorized={f.uncategorized} unreconciled={f.unreconciled} />
      <section aria-labelledby="trend-heading" className="mt-6">
        <h2 id="trend-heading" className="text-lg font-semibold">Last {trend.length} months</h2>
        <TrendChart points={trend} />
        <table className="mt-3 w-full text-left text-sm">
          <caption className="sr-only">Income, expenses and net by month</caption>
          <thead className="border-b border-zinc-300 text-zinc-600">
            <tr><th scope="col" className="py-2 pr-3 font-medium">Month</th><th scope="col" className="py-2 pr-3 text-right font-medium">Income</th><th scope="col" className="py-2 pr-3 text-right font-medium">Expenses</th><th scope="col" className="py-2 text-right font-medium">Net</th></tr>
          </thead>
          <tbody className="divide-y divide-zinc-200">
            {trend.map((t) => (
              <tr key={t.period}>
                <th scope="row" className="py-2 pr-3 font-normal tabular-nums">{t.period}</th>
                {t.hasData ? (
                  <>
                    <td className="py-2 pr-3 text-right tabular-nums">{formatCents(t.incomeCents!)}</td>
                    <td className="py-2 pr-3 text-right tabular-nums">{formatCents(t.expenseCents!)}</td>
                    <td className="py-2 text-right tabular-nums">{formatCents(t.netCents!)}</td>
                  </>
                ) : (
                  <td colSpan={3} className="py-2 text-right text-zinc-600">no data</td>
                )}
              </tr>
            ))}
          </tbody>
        </table>
      </section>
      <section aria-labelledby="commentary-heading" className="mt-8">
        <h2 id="commentary-heading" className="text-lg font-semibold">Commentary</h2>
        {report?.commentary ? (
          <>
            <p className="mt-2 rounded-md border border-zinc-300 p-3 text-sm">{report.commentary}</p>
            <p className="mt-1 text-xs text-zinc-600">Written by Claude from this month&rsquo;s figures on {report.created_at.toISOString().slice(0, 10)}. Every number in it was checked against the figures. If you have categorized or imported since, the figures above are newer than this text.</p>
          </>
        ) : (
          <p className="mt-2 text-sm text-zinc-700">No commentary has been written for {f.period}.</p>
        )}
        {f.hasData ? (
          <form action={generateCommentaryAction} className="mt-3">
            <input type="hidden" name="period" value={f.period} />
            <button type="submit" disabled={!aiOn} className={`${button} disabled:opacity-50`}>{report?.commentary ? "Write it again" : "Write commentary"}</button>
            {aiOn ? <span className="ml-3 text-xs text-zinc-600">Sends only the figures listed on this page, never your transactions.</span> : <span className="ml-3 text-xs text-zinc-600">Claude is off: no ANTHROPIC_API_KEY is set.</span>}
          </form>
        ) : null}
      </section>
    </>
  );
}

export default function ReportPage({ searchParams }: { searchParams: Search }) {
  return (
    <Shell title="Report">
      <Suspense fallback={<Loading />}>
        <Content searchParams={searchParams} />
      </Suspense>
    </Shell>
  );
}
