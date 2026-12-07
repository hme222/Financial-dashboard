/**
 * Money is carried as a decimal string from the database ("1250.00") and added
 * up as whole cents. Floats are never used for amounts: 0.1 + 0.2 is not 0.3.
 */

const DECIMAL = /^(-?)(\d{1,13})(?:\.(\d{1,2}))?$/;

/** "1250.5" -> 125050. Throws on anything that is not a plain decimal with at most two places. */
export function toCents(amount: string): number {
  const m = DECIMAL.exec(amount.trim());
  if (!m) throw new Error(`Not a money amount: "${amount}"`);
  const cents = Number(m[2]) * 100 + Number((m[3] ?? "").padEnd(2, "0"));
  return m[1] === "-" && cents !== 0 ? -cents : cents;
}

/** 125050 -> "1250.50". The inverse of toCents. */
export function fromCents(cents: number): string {
  if (!Number.isSafeInteger(cents)) throw new Error("Cents must be a whole number.");
  const abs = Math.abs(cents);
  return `${cents < 0 ? "-" : ""}${Math.trunc(abs / 100)}.${String(abs % 100).padStart(2, "0")}`;
}

/** For display only: 125050 -> "$1,250.50", -4500 -> "-$45.00". */
export function formatCents(cents: number): string {
  const abs = Math.abs(cents);
  const whole = String(Math.trunc(abs / 100)).replace(/\B(?=(\d{3})+(?!\d))/g, ",");
  return `${cents < 0 ? "-" : ""}$${whole}.${String(abs % 100).padStart(2, "0")}`;
}

/** For display only: a ratio such as 0.256 -> "25.6%". Null (cannot be computed) -> "N/A". */
export function formatRatio(ratio: number | null): string {
  if (ratio === null) return "N/A";
  return `${(Math.round(ratio * 1000) / 10).toFixed(1)}%`;
}
