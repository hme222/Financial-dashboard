import { toCents } from "./money";

/** The four sums SQL returned for a statement, as cents, plus the reconciled net (money in minus money out). */
export function reconciledNet(sums: { reconciledIncome: string; reconciledExpense: string }): { reconciledIncomeCents: number; reconciledExpenseCents: number; reconciledNetCents: number } {
  const reconciledIncomeCents = toCents(sums.reconciledIncome);
  const reconciledExpenseCents = toCents(sums.reconciledExpense);
  return { reconciledIncomeCents, reconciledExpenseCents, reconciledNetCents: reconciledIncomeCents - reconciledExpenseCents };
}
