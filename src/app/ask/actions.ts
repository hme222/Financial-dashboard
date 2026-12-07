"use server";

import { requireOwner } from "@/lib/auth/supabase";
import { callClaude } from "@/lib/ai";
import { buildSpecPrompt, parseChartSpec, runSpec, type Group } from "@/lib/ask-data";
import { MAX_CSV_BYTES, parseStatementCsv } from "@/lib/csv";

export type AskState = { error?: string; question?: string; title?: string; chart?: "bar" | "line"; groups?: Group[]; rows?: number; skipped?: number } | null;

/**
 * Ask your data. The CSV is read here and never saved. Claude gets the question and the list of allowed options,
 * not the rows, and answers with a chart spec; the code does the counting.
 */
export async function askData(_prev: AskState, formData: FormData): Promise<AskState> {
  await requireOwner();
  const question = String(formData.get("question") ?? "").trim().slice(0, 300);
  const file = formData.get("file");
  if (!question) return { error: "Type a question first." };
  if (!(file instanceof File) || file.size === 0) return { error: "Choose a CSV file to ask about.", question };
  if (file.size > MAX_CSV_BYTES) return { error: "That file is larger than 1 MB. Use a shorter date range.", question };
  const { rows, skipped } = parseStatementCsv(await file.text());
  if (rows.length === 0) return { error: skipped[0]?.reason ?? "No rows could be read from that file.", question };
  const ai = await callClaude(buildSpecPrompt(question), { apiKey: process.env.ANTHROPIC_API_KEY });
  if (!ai.ok) return { error: ai.message, question };
  const parsed = parseChartSpec(ai.text);
  if (!parsed.ok) return { error: `Claude's reply was not a usable chart (${parsed.reason}) Try rephrasing the question.`, question };
  return { question, title: parsed.spec.title, chart: parsed.spec.chart, groups: runSpec(parsed.spec, rows), rows: rows.length, skipped: skipped.length };
}
