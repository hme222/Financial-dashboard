import type { Account } from "@/lib/db/accounts";
import type { Transaction } from "@/lib/db/transactions";
import { formatCents, toCents } from "@/lib/money";
import { categorizeRows, markReconciled, markNotReconciled } from "../actions";
import { button, field, quietButton } from "./shell";

/**
 * A list of transactions with tick boxes, and the two things the owner does to
 * them: put them in an account, and mark them reconciled. One form, so one
 * click categorizes every ticked row in a single update. Amounts are shown
 * with their direction in words as well as a sign, never by colour alone.
 */
export function TransactionTable({ rows, accounts, returnTo, showReconcile }: { rows: Transaction[]; accounts: Account[]; returnTo: string; showReconcile: boolean }) {
  const names = new Map(accounts.map((a) => [a.id, a.name]));
  const usable = accounts.filter((a) => a.type === "income" || a.type === "expense");
  return (
    <form className="mt-6">
      <input type="hidden" name="returnTo" value={returnTo} />
      <table className="w-full text-left text-sm">
        <caption className="sr-only">Transactions</caption>
        <thead className="border-b border-zinc-300 text-zinc-600">
          <tr>
            <th scope="col" className="py-2 pr-2 font-medium"><span className="sr-only">Select</span></th>
            <th scope="col" className="py-2 pr-3 font-medium">Date</th>
            <th scope="col" className="py-2 pr-3 font-medium">Description</th>
            <th scope="col" className="py-2 pr-3 font-medium">Account</th>
            <th scope="col" className="py-2 pr-3 font-medium">Status</th>
            <th scope="col" className="py-2 text-right font-medium">Amount</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-zinc-200">
          {rows.map((t) => (
            <tr key={t.id}>
              <td className="py-2 pr-2"><input type="checkbox" name="id" value={t.id} aria-label={`Select ${t.description}, ${t.date}`} /></td>
              <td className="py-2 pr-3 tabular-nums whitespace-nowrap">{t.date}</td>
              <td className="py-2 pr-3">{t.description}</td>
              <td className="py-2 pr-3">
                {t.account_id === null ? <span className="rounded bg-amber-100 px-1.5 py-0.5 text-amber-950">Uncategorized</span> : (names.get(t.account_id) ?? "Unknown account")}
              </td>
              <td className="py-2 pr-3">{t.reconciled ? "Reconciled" : <span className="rounded bg-amber-100 px-1.5 py-0.5 text-amber-950">Not reconciled</span>}</td>
              <td className="py-2 text-right tabular-nums whitespace-nowrap">
                {formatCents(t.type === "expense" ? -toCents(t.amount) : toCents(t.amount))} <span className="text-zinc-600">{t.type === "expense" ? "out" : "in"}</span>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
      <div className="mt-4 flex flex-wrap items-end gap-3">
        <label className="flex flex-col gap-1 text-sm">
          Put ticked rows in
          <select name="accountId" defaultValue="" className={field}>
            <option value="">Choose an account…</option>
            {usable.map((a) => (
              <option key={a.id} value={a.id}>{a.code} {a.name} ({a.type})</option>
            ))}
            <option value="none">No category</option>
          </select>
        </label>
        <button type="submit" formAction={categorizeRows} className={button}>Categorize</button>
        {showReconcile ? (
          <>
            <button type="submit" formAction={markReconciled} className={quietButton}>Mark reconciled</button>
            <button type="submit" formAction={markNotReconciled} className={quietButton}>Mark not reconciled</button>
          </>
        ) : null}
      </div>
      {usable.length === 0 ? <p className="mt-2 text-sm text-zinc-600">Add an income or expense account before categorizing.</p> : null}
    </form>
  );
}
