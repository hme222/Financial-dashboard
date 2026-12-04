import { Suspense } from "react";
import { requireOwner } from "@/lib/auth/supabase";
import { countAccounts } from "@/lib/db/accounts";
import { DatabaseNotConfigured } from "@/lib/db/connection";
import { countTransactions, countUncategorized } from "@/lib/db/transactions";
import { signOut } from "./login/actions";

type Counts = { accounts: number; transactions: number; uncategorized: number };

/** Proves the path page -> data-access layer -> database. Counts only; no figure is computed here yet. */
async function loadCounts(): Promise<{ counts: Counts } | { problem: string }> {
  try {
    const [accounts, transactions, uncategorized] = await Promise.all([countAccounts(), countTransactions(), countUncategorized()]);
    return { counts: { accounts, transactions, uncategorized } };
  } catch (e) {
    if (e instanceof DatabaseNotConfigured) return { problem: e.message };
    console.error("database read failed", e);
    return { problem: "The database could not be reached. Check DATABASE_URL and that the migration has been applied." };
  }
}

/** Reads the session and the database on every request, so it streams in behind the page shell. */
async function Overview() {
  const email = await requireOwner();
  const result = await loadCounts();
  return (
    <>
      <p className="mt-1 text-sm text-zinc-600">Signed in as {email}</p>
      {"problem" in result ? (
        <p role="alert" className="mt-8 rounded-md border border-red-300 bg-red-50 p-4 text-red-900">
          {result.problem}
        </p>
      ) : (
        <dl className="mt-8 grid grid-cols-3 gap-4">
          {(
            [
              ["Accounts", result.counts.accounts],
              ["Transactions", result.counts.transactions],
              ["Uncategorized", result.counts.uncategorized],
            ] as const
          ).map(([label, n]) => (
            <div key={label} className="rounded-md border border-zinc-300 p-4">
              <dt className="text-sm text-zinc-600">{label}</dt>
              <dd className="text-3xl font-semibold tabular-nums">{n}</dd>
            </div>
          ))}
        </dl>
      )}
    </>
  );
}

export default function Home() {
  return (
    <main className="mx-auto w-full max-w-2xl px-6 py-12">
      <header className="flex items-center justify-between gap-4">
        <h1 className="text-2xl font-semibold">Financial dashboard</h1>
        <form action={signOut}>
          <button type="submit" className="rounded-md border border-zinc-400 px-3 py-1.5 text-sm">
            Sign out
          </button>
        </form>
      </header>
      <Suspense fallback={<p className="mt-8 text-sm text-zinc-600">Loading…</p>}>
        <Overview />
      </Suspense>
      <p className="mt-8 text-sm text-zinc-600">Nothing else is built yet. Module 2 adds accounts, imports and reconciliation.</p>
    </main>
  );
}
