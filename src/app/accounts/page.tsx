import { Suspense } from "react";
import { requireOwner } from "@/lib/auth/supabase";
import { ACCOUNT_TYPES, listAccounts } from "@/lib/db/accounts";
import { addAccount, removeAccount } from "../actions";
import { button, field, Flash, Loading, one, quietButton, Shell, type Search } from "../_ui/shell";

export const metadata = { title: "Accounts · Financial dashboard" };

async function Content({ searchParams }: { searchParams: Search }) {
  await requireOwner();
  const [q, accounts] = await Promise.all([searchParams, listAccounts()]);
  return (
    <>
      <Flash ok={one(q.ok)} error={one(q.error)} />
      <p className="mt-4 text-sm text-zinc-600">
        An account&rsquo;s type decides which side of every total its transactions land on. Only income and expense accounts take transactions.
      </p>
      {accounts.length === 0 ? (
        <p className="mt-6 rounded-md border border-zinc-300 p-4 text-sm">No accounts yet. Add the first one below, for example &ldquo;Sales&rdquo; (income, code 4000).</p>
      ) : (
        <table className="mt-6 w-full text-left text-sm">
          <caption className="sr-only">Chart of accounts</caption>
          <thead className="border-b border-zinc-300 text-zinc-600">
            <tr>
              <th scope="col" className="py-2 pr-3 font-medium">Code</th>
              <th scope="col" className="py-2 pr-3 font-medium">Name</th>
              <th scope="col" className="py-2 pr-3 font-medium">Type</th>
              <th scope="col" className="py-2 font-medium"><span className="sr-only">Actions</span></th>
            </tr>
          </thead>
          <tbody className="divide-y divide-zinc-200">
            {accounts.map((a) => (
              <tr key={a.id}>
                <td className="py-2 pr-3 tabular-nums">{a.code}</td>
                <th scope="row" className="py-2 pr-3 font-normal">{a.name}</th>
                <td className="py-2 pr-3 capitalize">{a.type}</td>
                <td className="py-2 text-right">
                  <form action={removeAccount}>
                    <input type="hidden" name="id" value={a.id} />
                    <button type="submit" className={quietButton} aria-label={`Delete ${a.name}`}>Delete</button>
                  </form>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
      <form action={addAccount} className="mt-8 flex flex-wrap items-end gap-3 border-t border-zinc-300 pt-6">
        <h2 className="w-full text-lg font-semibold">Add an account</h2>
        <label className="flex flex-col gap-1 text-sm">Code<input name="code" required maxLength={20} className={`${field} w-24`} /></label>
        <label className="flex flex-col gap-1 text-sm">Name<input name="name" required maxLength={80} className={`${field} w-56`} /></label>
        <label className="flex flex-col gap-1 text-sm">
          Type
          <select name="type" required defaultValue="" className={field}>
            <option value="" disabled>Choose…</option>
            {ACCOUNT_TYPES.map((t) => (
              <option key={t} value={t}>{t[0].toUpperCase() + t.slice(1)}</option>
            ))}
          </select>
        </label>
        <button type="submit" className={button}>Add account</button>
      </form>
    </>
  );
}

export default function AccountsPage({ searchParams }: { searchParams: Search }) {
  return (
    <Shell title="Accounts">
      <Suspense fallback={<Loading />}>
        <Content searchParams={searchParams} />
      </Suspense>
    </Shell>
  );
}
