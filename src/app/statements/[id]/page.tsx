import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { requireOwner } from "@/lib/auth/supabase";
import { parseAmountCents } from "@/lib/csv";
import { listAccounts } from "@/lib/db/accounts";
import { getStatement, statementSums } from "@/lib/db/statements";
import { findTransactions } from "@/lib/db/transactions";
import { formatCents } from "@/lib/money";
import { reconciledNet } from "@/lib/reconcile";
import { closingBalanceCheck } from "@/lib/stats";
import { button, field, Flash, Loading, one, Shell, type Search } from "../../_ui/shell";
import { TransactionTable } from "../../_ui/transaction-table";

export const metadata = { title: "Statement · Financial dashboard" };

async function Content({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Search }) {
  await requireOwner();
  const [{ id: rawId }, q] = await Promise.all([params, searchParams]);
  const id = Number(rawId);
  if (!Number.isSafeInteger(id) || id <= 0) notFound();
  const statement = await getStatement(id);
  if (!statement) notFound();
  const [rows, accounts, sums] = await Promise.all([findTransactions({ statementId: id, limit: 1000 }), listAccounts(), statementSums(id)]);
  const net = reconciledNet(sums);
  const typed = one(q.closing);
  const closing = typed === undefined || typed === "" ? null : parseAmountCents(typed);
  const check = closing === null ? null : closingBalanceCheck(net.reconciledNetCents, closing);
  const here = `/statements/${id}${typed ? `?closing=${encodeURIComponent(typed)}` : ""}`;
  return (
    <>
      <p className="mt-1 text-sm text-zinc-600">{statement.name} · {statement.period} · from {statement.source}</p>
      <Flash ok={one(q.ok)} error={one(q.error)} />
      <section aria-labelledby="reconcile-heading" className="mt-6 rounded-md border border-zinc-300 p-4">
        <h2 id="reconcile-heading" className="text-lg font-semibold">Reconciliation</h2>
        <dl className="mt-3 grid grid-cols-2 gap-3 text-sm sm:grid-cols-4">
          <div><dt className="text-zinc-600">Reconciled in</dt><dd className="tabular-nums">{formatCents(net.reconciledIncomeCents)}</dd></div>
          <div><dt className="text-zinc-600">Reconciled out</dt><dd className="tabular-nums">{formatCents(-net.reconciledExpenseCents)}</dd></div>
          <div><dt className="text-zinc-600">Reconciled net</dt><dd className="font-semibold tabular-nums">{formatCents(net.reconciledNetCents)}</dd></div>
          <div><dt className="text-zinc-600">Not reconciled</dt><dd className="tabular-nums">{sums.unreconciledCount} {sums.unreconciledCount === 1 ? "row" : "rows"}</dd></div>
        </dl>
        <form method="get" className="mt-4 flex flex-wrap items-end gap-3">
          <label className="flex flex-col gap-1 text-sm">
            Net change shown on the bank statement
            <input name="closing" inputMode="decimal" defaultValue={typed ?? ""} placeholder="2941.76" className={`${field} w-40`} />
          </label>
          <button type="submit" className={button}>Check</button>
        </form>
        {typed && closing === null ? <p role="alert" className="mt-3 text-sm text-red-800">&ldquo;{typed}&rdquo; is not an amount. Type a number such as 2941.76.</p> : null}
        {check ? (
          check.balanced ? (
            <p role="status" className="mt-3 rounded-md border border-green-300 bg-green-50 p-3 text-sm text-green-950"><strong>Balanced.</strong> The reconciled rows add up to exactly {formatCents(closing!)}.</p>
          ) : (
            <p role="status" className="mt-3 rounded-md border border-red-300 bg-red-50 p-3 text-sm text-red-900">
              <strong>Does not balance.</strong> The reconciled rows come to {formatCents(net.reconciledNetCents)}, which is {formatCents(Math.abs(check.differenceCents))} {check.differenceCents > 0 ? "more" : "less"} than {formatCents(closing!)}.
              {sums.unreconciledCount > 0 ? ` ${sums.unreconciledCount} ${sums.unreconciledCount === 1 ? "row is" : "rows are"} still not reconciled.` : " Every row is reconciled, so look for a missing or duplicated transaction."}
            </p>
          )
        ) : null}
      </section>
      {rows.length === 0 ? <p className="mt-6 text-sm">This statement has no transactions.</p> : <TransactionTable rows={rows} accounts={accounts} returnTo={here} showReconcile />}
      <p className="mt-6 text-sm"><Link href="/statements" className="underline">All statements</Link></p>
    </>
  );
}

export default function StatementPage({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Search }) {
  return (
    <Shell title="Statement">
      <Suspense fallback={<Loading />}>
        <Content params={params} searchParams={searchParams} />
      </Suspense>
    </Shell>
  );
}
