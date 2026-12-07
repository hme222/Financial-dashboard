import { fromCents } from "./money";

/**
 * Bank-statement CSV, read on the server. Banks name their columns differently,
 * so the header row is matched against the names below. A row missing a date,
 * a description or an amount is skipped and reported, never guessed at.
 */

export type ParsedRow = { date: string; description: string; amount: string; type: "income" | "expense" };
export type SkippedRow = { line: number; reason: string };
export type ParsedCsv = { rows: ParsedRow[]; skipped: SkippedRow[] };

const HEADERS = {
  date: ["date", "transaction date", "posted date", "posting date"],
  description: ["description", "memo", "details", "payee", "name"],
  amount: ["amount", "transaction amount"],
  debit: ["debit", "withdrawal", "withdrawals", "money out"],
  credit: ["credit", "deposit", "deposits", "money in"],
  type: ["type", "transaction type"],
} as const;

export const MAX_CSV_BYTES = 1_000_000;
export const MAX_CSV_ROWS = 5_000;

/** One CSV line into cells. Handles quoted cells, doubled quotes and commas inside quotes. */
export function splitCsvLine(line: string): string[] {
  const cells: string[] = [];
  let cell = "";
  let quoted = false;
  for (let i = 0; i < line.length; i++) {
    const ch = line[i];
    if (quoted) {
      if (ch === '"' && line[i + 1] === '"') {
        cell += '"';
        i++;
      } else if (ch === '"') quoted = false;
      else cell += ch;
    } else if (ch === '"') quoted = true;
    else if (ch === ",") {
      cells.push(cell);
      cell = "";
    } else cell += ch;
  }
  cells.push(cell);
  return cells.map((c) => c.trim());
}

/** "2026-01-15", "1/15/2026" or "01/15/26" -> "2026-01-15". Anything else, or a date that does not exist -> null. */
export function parseDate(raw: string): string | null {
  const s = raw.trim();
  let y: number, m: number, d: number;
  let hit = /^(\d{4})-(\d{1,2})-(\d{1,2})$/.exec(s);
  if (hit) [y, m, d] = [Number(hit[1]), Number(hit[2]), Number(hit[3])];
  else if ((hit = /^(\d{1,2})\/(\d{1,2})\/(\d{4}|\d{2})$/.exec(s))) [m, d, y] = [Number(hit[1]), Number(hit[2]), hit[3].length === 2 ? 2000 + Number(hit[3]) : Number(hit[3])];
  else return null;
  const date = new Date(Date.UTC(y, m - 1, d));
  if (date.getUTCFullYear() !== y || date.getUTCMonth() !== m - 1 || date.getUTCDate() !== d) return null;
  return `${y}-${String(m).padStart(2, "0")}-${String(d).padStart(2, "0")}`;
}

/** "$1,250.00" -> 125000, "(45.00)" or "-45" -> -4500. Blank or not a number -> null. */
export function parseAmountCents(raw: string): number | null {
  let s = raw.trim();
  if (!s) return null;
  let negative = false;
  if (/^\(.*\)$/.test(s)) {
    negative = true;
    s = s.slice(1, -1);
  }
  s = s.replace(/[$,\s]/g, "");
  if (s.startsWith("-")) {
    negative = !negative;
    s = s.slice(1);
  } else if (s.startsWith("+")) s = s.slice(1);
  const m = /^(\d{1,13})(?:\.(\d{1,2}))?$/.exec(s);
  if (!m) return null;
  const cents = Number(m[1]) * 100 + Number((m[2] ?? "").padEnd(2, "0"));
  return negative ? -cents : cents;
}

export function parseStatementCsv(text: string): ParsedCsv {
  const lines = text.replace(/^﻿/, "").split(/\r\n|\n|\r/);
  const headerIndex = lines.findIndex((l) => l.trim() !== "");
  if (headerIndex < 0) return { rows: [], skipped: [{ line: 1, reason: "The file is empty." }] };
  const header = splitCsvLine(lines[headerIndex]).map((h) => h.toLowerCase());
  const col = (names: readonly string[]) => header.findIndex((h) => names.includes(h));
  const at = { date: col(HEADERS.date), description: col(HEADERS.description), amount: col(HEADERS.amount), debit: col(HEADERS.debit), credit: col(HEADERS.credit), type: col(HEADERS.type) };
  const missing = [at.date < 0 ? "a date column" : "", at.description < 0 ? "a description column" : "", at.amount < 0 && at.debit < 0 && at.credit < 0 ? "an amount column" : ""].filter(Boolean);
  if (missing.length) return { rows: [], skipped: [{ line: headerIndex + 1, reason: `The header row needs ${missing.join(", ")}. Found: ${header.join(", ") || "nothing"}.` }] };

  const rows: ParsedRow[] = [];
  const skipped: SkippedRow[] = [];
  for (let i = headerIndex + 1; i < lines.length; i++) {
    if (lines[i].trim() === "") continue;
    const line = i + 1;
    if (rows.length >= MAX_CSV_ROWS) {
      skipped.push({ line, reason: `Only the first ${MAX_CSV_ROWS} rows are imported.` });
      break;
    }
    const cells = splitCsvLine(lines[i]);
    const cell = (index: number) => (index >= 0 ? (cells[index] ?? "") : "");
    const date = parseDate(cell(at.date));
    const description = cell(at.description);
    if (!cell(at.date)) skipped.push({ line, reason: "No date." });
    else if (!date) skipped.push({ line, reason: `"${cell(at.date)}" is not a date this import understands.` });
    else if (!description) skipped.push({ line, reason: "No description." });
    else {
      // One signed amount column, or separate money-out and money-in columns.
      let signed: number | null = null;
      if (at.amount >= 0 && cell(at.amount)) signed = parseAmountCents(cell(at.amount));
      else {
        const out = parseAmountCents(cell(at.debit));
        const into = parseAmountCents(cell(at.credit));
        if (out !== null && out !== 0) signed = -Math.abs(out);
        else if (into !== null && into !== 0) signed = Math.abs(into);
      }
      // A "type" column, when the bank provides one, overrides the sign.
      const stated = cell(at.type).toLowerCase();
      if (signed !== null && /^(debit|withdrawal|expense|payment)$/.test(stated)) signed = -Math.abs(signed);
      if (signed !== null && /^(credit|deposit|income)$/.test(stated)) signed = Math.abs(signed);
      if (signed === null) skipped.push({ line, reason: "No amount, or the amount is not a number." });
      else if (signed === 0) skipped.push({ line, reason: "The amount is zero." });
      else rows.push({ date, description, amount: fromCents(Math.abs(signed)), type: signed < 0 ? "expense" : "income" });
    }
  }
  return { rows, skipped };
}
