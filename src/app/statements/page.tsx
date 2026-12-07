import Link from "next/link";
import { Suspense } from "react";
import { requireOwner } from "@/lib/auth/supabase";
import { listStatementProgress } from "@/lib/db/statements";
import { importCsv } from "../actions";
import { button, field, Flash, Loading, one, Shell, type Search } from "../_ui/shell";

export const metadata = { title: "Statements · Financial dashboard" };

async function Content({ searchParams }: { searchParams: Search }) {
  await requireOwner();
  const [q, statements] = await Promise.all([searchParams, listStatementProgress()]);
  return (
    <>
      <Flash ok={one(q.ok)} error={one(q.error)} />
      {statements.length === 0 ? (
        <p className="mt-6 rounded-md border border-zinc-300 p-4 text-sm">No statements yet. Import a CSV from your bank below.</p>
      ) : (
        <table className="mt-6 w-full text-left text-sm">
          <caption className="sr-only">Imported statements and the work left on each</caption>
          <thead className="border-b border-zinc-300 text-zinc-600">
            <tr>
              <th scope="col" className="py-2 pr-3 font-medium">Month</th>
              <th scope="col" className="py-2 pr-3 font-medium">Statement</th>
              <th scope="col" className="py-2 pr-3 text-right font-medium">Rows</th>
              <th scope="col" className="py-2 pr-3 text-right font-medium">Uncategorized</th>
              <th scope="col" className="py-2 text-right font-medium">Not reconciled</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-zinc-200">
            {statements.map((s) => (
              <tr key={s.id}>
                <td className="py-2 pr-3 tabular-nums">{s.period}</td>
                <th scope="row" className="py-2 pr-3 font-normal"><Link href={`/statements/${s.id}`} className="underline">{s.name}</Link></th>
                <td className="py-2 pr-3 text-right tabular-nums">{s.transactions}</td>
                <td className="py-2 pr-3 text-right tabular-nums">{s.uncategorized}</td>
                <td className="py-2 text-right tabular-nums">{s.unreconciled === 0 && s.transactions > 0 ? "0, all reconciled" : s.unreconciled}</td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
      <form action={importCsv} className="mt-8 flex flex-wrap items-end gap-3 border-t border-zinc-300 pt-6">
        <h2 className="w-full text-lg font-semibold">Import a statement</h2>
        <p className="w-full text-sm text-zinc-600">A CSV with a date, a description and an amount column (or separate money-out and money-in columns). Rows missing any of the three are skipped and listed, never guessed.</p>
        <label className="flex flex-col gap-1 text-sm">Name<input name="name" required maxLength={80} placeholder="January checking" className={`${field} w-56`} /></label>
        <label className="flex flex-col gap-1 text-sm">Month<input name="period" type="month" required className={field} /></label>
        <label className="flex flex-col gap-1 text-sm">CSV file<input name="file" type="file" accept=".csv,text/csv" required className="text-sm" /></label>
        <button type="submit" className={button}>Import</button>
      </form>
    </>
  );
}

export default function StatementsPage({ searchParams }: { searchParams: Search }) {
  return (
    <Shell title="Statements">
      <Suspense fallback={<Loading />}>
        <Content searchParams={searchParams} />
      </Suspense>
    </Shell>
  );
}
