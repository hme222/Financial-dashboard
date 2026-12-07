"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { requireOwner } from "@/lib/auth/supabase";
import { MAX_CSV_BYTES, parseStatementCsv } from "@/lib/csv";
import { createAccount, deleteAccount, isAccountType } from "@/lib/db/accounts";
import { callClaude } from "@/lib/ai";
import { getPeriodFigures } from "@/lib/dashboard";
import { createReport } from "@/lib/db/reports";
import { importStatement, PERIOD } from "@/lib/db/statements";
import { generateCommentary } from "@/lib/report";
import { categorize, setReconciled } from "@/lib/db/transactions";

/**
 * Every write the pages can make. Each one checks the owner first, validates
 * what the form sent, calls the data-access layer, and reports back in plain
 * words. A database error is logged on the server and never shown raw.
 */

function back(path: string, kind: "ok" | "error", message: string): never {
  const [base, query = ""] = path.split("?");
  const params = new URLSearchParams(query);
  params.delete("ok");
  params.delete("error");
  params.set(kind, message);
  redirect(`${base}?${params}`);
}

/** Our own validation errors carry a message for the owner; a driver error carries a code and gets a generic one. */
function reason(e: unknown): string {
  if (e instanceof Error && !("code" in e) && !("severity" in e)) return e.message;
  console.error("action failed", e);
  return "The database refused that change. Nothing was saved.";
}

const ids = (formData: FormData) => formData.getAll("id").map((v) => Number(v)).filter((n) => Number.isSafeInteger(n) && n > 0);
/** Only paths inside this app are followed back to. */
const returnTo = (formData: FormData, fallback: string) => {
  const to = String(formData.get("returnTo") ?? "");
  return /^\/(statements|transactions)(\/\d+)?(\?[\w=&%.-]*)?$/.test(to) ? to : fallback;
};

export async function addAccount(formData: FormData): Promise<void> {
  await requireOwner();
  const name = String(formData.get("name") ?? "").trim();
  const code = String(formData.get("code") ?? "").trim();
  const type = formData.get("type");
  if (!name || !code) back("/accounts", "error", "An account needs a name and a code.");
  if (!isAccountType(type)) back("/accounts", "error", "Choose a type for the account.");
  try {
    await createAccount({ name, code, type });
  } catch (e) {
    back("/accounts", "error", e instanceof Error && "code" in e && e.code === "23505" ? `The code ${code} is already used by another account.` : reason(e));
  }
  revalidatePath("/accounts");
  back("/accounts", "ok", `Added ${name}.`);
}

export async function removeAccount(formData: FormData): Promise<void> {
  await requireOwner();
  const id = Number(formData.get("id"));
  let result: { deleted: boolean; reason?: string };
  try {
    result = await deleteAccount(id);
  } catch (e) {
    back("/accounts", "error", reason(e));
  }
  revalidatePath("/accounts");
  back("/accounts", result.deleted ? "ok" : "error", result.deleted ? "Account deleted." : (result.reason ?? "Not deleted."));
}

export async function importCsv(formData: FormData): Promise<void> {
  await requireOwner();
  const name = String(formData.get("name") ?? "").trim();
  const period = String(formData.get("period") ?? "").trim();
  const file = formData.get("file");
  if (!name) back("/statements", "error", "Give the statement a name.");
  if (!PERIOD.test(period)) back("/statements", "error", "Choose the month this statement covers.");
  if (!(file instanceof File) || file.size === 0) back("/statements", "error", "Choose a CSV file to import.");
  if (file.size > MAX_CSV_BYTES) back("/statements", "error", "That file is larger than 1 MB. Export a shorter date range.");
  const { rows, skipped } = parseStatementCsv(await file.text());
  if (rows.length === 0) back("/statements", "error", skipped[0]?.reason ?? "No rows could be read from that file.");
  let id: number;
  try {
    id = (await importStatement({ name, period, source: file.name || "csv", rows })).statement.id;
  } catch (e) {
    back("/statements", "error", reason(e));
  }
  revalidatePath("/", "layout");
  const skippedNote = skipped.length ? ` Skipped ${skipped.length}: ${skipped.slice(0, 3).map((s) => `line ${s.line} (${s.reason})`).join("; ")}${skipped.length > 3 ? "; and more." : "."}` : "";
  back(`/statements/${id}`, "ok", `Imported ${rows.length} ${rows.length === 1 ? "row" : "rows"}.${skippedNote}`);
}

export async function categorizeRows(formData: FormData): Promise<void> {
  await requireOwner();
  const to = returnTo(formData, "/transactions");
  const picked = ids(formData);
  const raw = String(formData.get("accountId") ?? "");
  if (picked.length === 0) back(to, "error", "Tick at least one transaction first.");
  if (raw === "") back(to, "error", "Choose an account to put them in.");
  const accountId = raw === "none" ? null : Number(raw);
  let updated: number;
  try {
    ({ updated } = await categorize(picked, accountId));
  } catch (e) {
    back(to, "error", reason(e));
  }
  revalidatePath("/", "layout");
  back(to, "ok", accountId === null ? `Removed the category from ${updated}.` : `Categorized ${updated}.`);
}

export async function markReconciled(formData: FormData): Promise<void> {
  return reconcileRows(formData, true);
}

export async function markNotReconciled(formData: FormData): Promise<void> {
  return reconcileRows(formData, false);
}

// Two exported actions instead of one button value: the submitter's name/value
// did not reach the server action, so "Mark reconciled" ran as "not reconciled".
async function reconcileRows(formData: FormData, reconciled: boolean): Promise<void> {
  await requireOwner();
  const to = returnTo(formData, "/statements");
  const picked = ids(formData);
  if (picked.length === 0) back(to, "error", "Tick at least one transaction first.");
  let updated: number;
  try {
    ({ updated } = await setReconciled(picked, reconciled));
  } catch (e) {
    back(to, "error", reason(e));
  }
  revalidatePath("/", "layout");
  back(to, "ok", reconciled ? `Marked ${updated} as reconciled.` : `Marked ${updated} as not reconciled.`);
}

/** Writes commentary for one month. The model only explains; its text is kept only if every number in it came from the figures. */
export async function generateCommentaryAction(formData: FormData): Promise<void> {
  await requireOwner();
  const period = String(formData.get("period") ?? "");
  if (!PERIOD.test(period)) back("/report", "error", "Choose a month first.");
  const path = `/report?period=${period}`;
  let result;
  try {
    result = await generateCommentary(await getPeriodFigures(period), (prompt) => callClaude(prompt, { apiKey: process.env.ANTHROPIC_API_KEY }));
  } catch (e) {
    back(path, "error", reason(e));
  }
  if (result.status === "no-data") back(path, "error", `No transactions are dated in ${period}, so there is nothing to explain.`);
  if (result.status === "unavailable") back(path, "error", `${result.message} The figures are unchanged.`);
  if (result.status === "withheld") back(path, "error", `Claude's text was not saved: it used ${result.unsupported.length === 1 ? "a number" : "numbers"} the figures do not contain (${result.unsupported.join(", ")}). Try again.`);
  try {
    await createReport({ period, commentary: result.text });
  } catch (e) {
    back(path, "error", reason(e));
  }
  revalidatePath("/report");
  back(path, "ok", "Commentary saved. Every number in it was checked against the figures.");
}
