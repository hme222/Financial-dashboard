import Link from "next/link";
import { Suspense } from "react";
import { requireOwner } from "@/lib/auth/supabase";
import { listAccounts } from "@/lib/db/accounts";
import { countTransactions, countUncategorized, findTransactions } from "@/lib/db/transactions";
import { Flash, Loading, one, Shell, type Search } from "../_ui/shell";
import { TransactionTable } from "../_ui/transaction-table";

export const metadata = { title: "Transactions · Financial dashboard" };
const LIMIT = 200;

async function Content({ searchParams }: { searchParams: Search }) {
  await requireOwner();
  const q = await searchParams;
  const onlyUncategorized = one(q.show) === "uncategorized";
  const [rows, accounts, total, uncategorized] = await Promise.all([findTransactions({ uncategorized: onlyUncategorized, limit: LIMIT }), listAccounts(), countTransactions(), countUncategorized()]);
  return (
    <>
      <Flash ok={one(q.ok)} error={one(q.error)} />
      <p className="mt-4 text-sm">
        {total} {total === 1 ? "transaction" : "transactions"}, {uncategorized} uncategorized.{" "}
        {onlyUncategorized ? <Link href="/transactions" className="underline">Show all</Link> : <Link href="/transactions?show=uncategorized" className="underline">Show only uncategorized</Link>}
      </p>
      {rows.length === 0 ? (
        <p className="mt-6 rounded-md border border-zinc-300 p-4 text-sm">
          {total === 0 ? <>No transactions yet. <Link href="/statements" className="underline">Import a statement</Link> to begin.</> : "Nothing left to categorize."}
        </p>
      ) : (
        <>
          <TransactionTable rows={rows} accounts={accounts} returnTo={onlyUncategorized ? "/transactions?show=uncategorized" : "/transactions"} showReconcile={false} />
          {rows.length === LIMIT ? <p className="mt-3 text-sm text-zinc-600">Showing the newest {LIMIT}. Open a statement to see all of its rows.</p> : null}
        </>
      )}
    </>
  );
}

export default function TransactionsPage({ searchParams }: { searchParams: Search }) {
  return (
    <Shell title="Transactions">
      <Suspense fallback={<Loading />}>
        <Content searchParams={searchParams} />
      </Suspense>
    </Shell>
  );
}
