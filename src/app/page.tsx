import Link from "next/link";
import { Suspense } from "react";
import { requireOwner } from "@/lib/auth/supabase";
import { DatabaseNotConfigured } from "@/lib/db/connection";
import { getPeriodFigures, getTrend, SPIKE_BASELINE_MONTHS, type PeriodFigures } from "@/lib/dashboard";
import { PERIOD } from "@/lib/db/statements";
import { periodsWithData } from "@/lib/db/transactions";
import { formatCents, formatRatio } from "@/lib/money";
import { describeAnomaly } from "@/lib/anomaly-text";
import { MARGIN_FLOOR, SPEND_SPIKE_MULTIPLE, type TrendPoint } from "@/lib/stats";
import { TrendChart } from "./_ui/trend-chart";
import { button, field, Loading, one, Shell, Unfinished, type Search } from "./_ui/shell";

/**
 * The overview. Every number on this page is a field of getPeriodFigures(),
 * which only fetches rows and calls the pure functions in lib/stats.ts. This
 * file formats and lays out; it computes nothing.
 */

async function load(requested: string | undefined): Promise<{ figures: PeriodFigures; trend: TrendPoint[]; periods: string[] } | { problem: string } | { empty: true }> {
  try {
    const periods = await periodsWithData();
    if (periods.length === 0) return { empty: true };
    const period = requested && PERIOD.test(requested) ? requested : periods[0];
    const [figures, trend] = await Promise.all([getPeriodFigures(period), getTrend(period)]);
    return { figures, trend, periods };
  } catch (e) {
    if (e instanceof DatabaseNotConfigured) return { problem: e.message };
    console.error("overview failed", e);
    return { problem: "The database could not be reached. Check DATABASE_URL and that the migration has been applied." };
  }
}

function Change({ value, prior }: { value: number | null; prior: string }) {
  return <p className="text-xs text-zinc-600">{value === null ? `No ${prior} figure to compare with` : `${formatRatio(value)} vs ${prior}`}</p>;
}

async function Overview({ searchParams }: { searchParams: Search }) {
  const email = await requireOwner();
  const q = await searchParams;
  const result = await load(one(q.period));
  if ("problem" in result)
    return (
      <p role="alert" className="mt-6 rounded-md border border-red-300 bg-red-50 p-4 text-red-900">
        {result.problem}
      </p>
    );
  if ("empty" in result)
    return (
      <p className="mt-6 rounded-md border border-zinc-300 p-4 text-sm">
        Signed in as {email}. There are no transactions yet, so there is nothing to total. <Link href="/accounts" className="underline">Add your accounts</Link>, then <Link href="/statements" className="underline">import a statement</Link>.
      </p>
    );
  const { figures: f, trend, periods } = result;
  const selectable = periods.includes(f.period) ? periods : [f.period, ...periods];
  return (
    <>
      <form method="get" className="mt-4 flex items-end gap-3">
        <label className="flex flex-col gap-1 text-sm">
          Month
          <select name="period" defaultValue={f.period} className={field}>
            {selectable.map((p) => (
              <option key={p} value={p}>{p}</option>
            ))}
          </select>
        </label>
        <button type="submit" className={button}>Show</button>
      </form>
      <Unfinished uncategorized={f.uncategorized} unreconciled={f.unreconciled} />
      {!f.hasData ? (
        <p className="mt-6 rounded-md border border-zinc-300 p-4 text-sm">No transactions are dated in {f.period}. Nothing is shown rather than a row of zeros.</p>
      ) : (
        <>
          <section aria-labelledby="key-heading" className="mt-6">
            <h2 id="key-heading" className="text-sm font-medium text-zinc-600">Net income, {f.period}</h2>
            <p className="text-5xl font-semibold tabular-nums">{formatCents(f.current.netCents)}</p>
            <Change value={f.netGrowth} prior={f.prior} />
          </section>
          <dl className="mt-6 grid grid-cols-1 gap-4 sm:grid-cols-3">
            <div className="rounded-md border border-zinc-300 p-4">
              <dt className="text-sm text-zinc-600">Income</dt>
              <dd className="text-2xl font-semibold tabular-nums">{formatCents(f.current.incomeCents)}</dd>
              <dd><Change value={f.incomeGrowth} prior={f.prior} /></dd>
            </div>
            <div className="rounded-md border border-zinc-300 p-4">
              <dt className="text-sm text-zinc-600">Expenses</dt>
              <dd className="text-2xl font-semibold tabular-nums">{formatCents(f.current.expenseCents)}</dd>
              <dd><Change value={f.expenseGrowth} prior={f.prior} /></dd>
            </div>
            <div className="rounded-md border border-zinc-300 p-4">
              <dt className="text-sm text-zinc-600">Margin</dt>
              <dd className="text-2xl font-semibold tabular-nums">{formatRatio(f.margin)}</dd>
              <dd className="text-xs text-zinc-600">{f.margin === null ? "No income this month, so no margin" : "Net income as a share of income"}</dd>
            </div>
          </dl>
          <section aria-labelledby="flags-heading" className="mt-8">
            <h2 id="flags-heading" className="text-lg font-semibold">Needs attention</h2>
            {f.anomalies.length === 0 ? (
              <p className="mt-2 rounded-md border border-zinc-300 p-3 text-sm">
                <strong>Nothing flagged.</strong> Two checks ran: spending against {SPEND_SPIKE_MULTIPLE} times the average of up to {SPIKE_BASELINE_MONTHS} earlier months, and margin against a {formatRatio(MARGIN_FLOOR)} floor.
              </p>
            ) : (
              <ul className="mt-2 space-y-2">
                {f.anomalies.map((a) => {
                  const d = describeAnomaly(a);
                  return (
                    <li key={a.kind} className="rounded-md border border-red-300 bg-red-50 p-3 text-sm text-red-900">
                      <strong>{d.title}.</strong> {d.detail}
                    </li>
                  );
                })}
              </ul>
            )}
          </section>
          <section aria-labelledby="trend-heading" className="mt-8">
            <h2 id="trend-heading" className="text-lg font-semibold">Last {trend.length} months</h2>
            <TrendChart points={trend} />
            <p className="mt-2 text-sm"><Link href={`/report?period=${f.period}`} className="underline">Full report, month table and commentary</Link></p>
          </section>
          <section aria-labelledby="categories-heading" className="mt-8">
            <h2 id="categories-heading" className="text-lg font-semibold">By category</h2>
            <table className="mt-2 w-full text-left text-sm">
              <caption className="sr-only">Totals by account for {f.period}</caption>
              <thead className="border-b border-zinc-300 text-zinc-600">
                <tr>
                  <th scope="col" className="py-2 pr-3 font-medium">Account</th>
                  <th scope="col" className="py-2 pr-3 font-medium">Type</th>
                  <th scope="col" className="py-2 pr-3 text-right font-medium">Rows</th>
                  <th scope="col" className="py-2 text-right font-medium">Total</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-zinc-200">
                {f.categories.map((c) => (
                  <tr key={c.accountId ?? "none"}>
                    <th scope="row" className="py-2 pr-3 font-normal">
                      {c.accountId === null ? <Link href="/transactions?show=uncategorized" className="underline">Uncategorized</Link> : c.name}
                    </th>
                    <td className="py-2 pr-3 capitalize">{c.type}</td>
                    <td className="py-2 pr-3 text-right tabular-nums">{c.count}</td>
                    <td className="py-2 text-right tabular-nums">{formatCents(c.cents)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </section>
        </>
      )}
    </>
  );
}

export default function Home({ searchParams }: { searchParams: Search }) {
  return (
    <Shell title="Overview">
      <Suspense fallback={<Loading />}>
        <Overview searchParams={searchParams} />
      </Suspense>
    </Shell>
  );
}
