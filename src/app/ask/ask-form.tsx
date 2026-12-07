"use client";

import { useActionState } from "react";
import { GroupChart } from "../_ui/group-chart";
import { button, field } from "../_ui/shell";
import { askData, type AskState } from "./actions";

export function AskForm({ aiOn }: { aiOn: boolean }) {
  const [state, action, pending] = useActionState<AskState, FormData>(askData, null);
  return (
    <>
      <form action={action} className="mt-4 flex flex-wrap items-end gap-3">
        <label className="flex flex-col gap-1 text-sm">Question<input name="question" required maxLength={300} defaultValue={state?.question} placeholder="What did I spend each month?" className={`${field} w-80`} /></label>
        <label className="flex flex-col gap-1 text-sm">CSV file<input name="file" type="file" accept=".csv,text/csv" required className="text-sm" /></label>
        <button type="submit" disabled={pending || !aiOn} className={`${button} disabled:opacity-50`}>{pending ? "Asking…" : "Ask"}</button>
      </form>
      {!aiOn ? <p className="mt-2 text-xs text-zinc-600">Claude is off: no ANTHROPIC_API_KEY is set.</p> : null}
      {state?.error ? <p role="alert" className="mt-4 rounded-md border border-red-300 bg-red-50 p-3 text-sm text-red-900"><strong>Not done.</strong> {state.error}</p> : null}
      {state?.groups ? (
        state.groups.length === 0 ? (
          <p className="mt-6 rounded-md border border-zinc-300 p-4 text-sm">Nothing in that file matches the question, so there is nothing to chart.</p>
        ) : (
          <>
            <GroupChart groups={state.groups} chart={state.chart ?? "bar"} title={state.title ?? "Result"} />
            <p className="mt-2 text-xs text-zinc-600">Counted by code from {state.rows} rows{state.skipped ? ` (${state.skipped} skipped)` : ""}. Claude chose the grouping from your question; it never saw the rows. Nothing was saved.</p>
          </>
        )
      ) : null}
    </>
  );
}
