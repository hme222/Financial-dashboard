import Link from "next/link";
import type { ReactNode } from "react";
import { signOut } from "../login/actions";

const NAV = [
  ["/", "Overview"],
  ["/report", "Report"],
  ["/ask", "Ask your data"],
  ["/statements", "Statements"],
  ["/transactions", "Transactions"],
  ["/accounts", "Accounts"],
] as const;

/** The frame every signed-in page sits in. Static: nothing here reads the session or the database. */
export function Shell({ title, children }: { title: string; children: ReactNode }) {
  return (
    <div className="mx-auto w-full max-w-4xl px-6 py-8">
      <header className="flex flex-wrap items-center justify-between gap-4 border-b border-zinc-300 pb-4">
        <nav aria-label="Main">
          <ul className="flex flex-wrap gap-4 text-sm">
            {NAV.map(([href, label]) => (
              <li key={href}>
                <Link href={href} className="underline-offset-4 hover:underline">
                  {label}
                </Link>
              </li>
            ))}
          </ul>
        </nav>
        <form action={signOut}>
          <button type="submit" className="rounded-md border border-zinc-400 px-3 py-1.5 text-sm">
            Sign out
          </button>
        </form>
      </header>
      <main className="pt-6">
        <h1 className="text-2xl font-semibold">{title}</h1>
        {children}
      </main>
    </div>
  );
}

export function Loading() {
  return <p className="mt-6 text-sm text-zinc-600">Loading…</p>;
}

/** The result of the last action, passed back in the address as ?ok= or ?error=. Plain text only. */
export function Flash({ ok, error }: { ok?: string; error?: string }) {
  if (error)
    return (
      <p role="alert" className="mt-4 rounded-md border border-red-300 bg-red-50 p-3 text-sm text-red-900">
        <strong>Not done.</strong> {error}
      </p>
    );
  if (ok)
    return (
      <p role="status" className="mt-4 rounded-md border border-zinc-300 bg-zinc-50 p-3 text-sm">
        {ok}
      </p>
    );
  return null;
}

/** Unfinished bookkeeping, shown wherever a total is shown. Amber means "work left", and the words say what. */
export function Unfinished({ uncategorized, unreconciled }: { uncategorized: number; unreconciled: number }) {
  if (uncategorized === 0 && unreconciled === 0) return <p className="mt-3 text-sm text-zinc-600">Every transaction is categorized and reconciled.</p>;
  return (
    <p className="mt-3 rounded-md border border-amber-300 bg-amber-50 p-3 text-sm text-amber-950">
      <strong>Unfinished:</strong>{" "}
      {uncategorized > 0 ? (
        <Link href="/transactions?show=uncategorized" className="underline">
          {uncategorized} uncategorized
        </Link>
      ) : (
        "0 uncategorized"
      )}
      {", "}
      {unreconciled > 0 ? (
        <Link href="/statements" className="underline">
          {unreconciled} unreconciled
        </Link>
      ) : (
        "0 unreconciled"
      )}
      . Totals below include these rows; uncategorized rows are not in any category yet.
    </p>
  );
}

export type Search = Promise<Record<string, string | string[] | undefined>>;
export const one = (v: string | string[] | undefined): string | undefined => (Array.isArray(v) ? v[0] : v);
export const field = "rounded-md border border-zinc-400 px-2 py-1.5 text-sm";
export const button = "rounded-md bg-zinc-900 px-3 py-1.5 text-sm font-medium text-white";
export const quietButton = "rounded-md border border-zinc-400 px-3 py-1.5 text-sm";
