import { describe, expect, it, vi } from "vitest";
import type { PeriodFigures } from "./dashboard";
import { buildReportMarkdown, generateCommentary } from "./report";

// Same hand-worked month as commentary.test.ts: income 4,250.50, expenses 1,308.74, net 2,941.76, margin 69.2%.
const figures: PeriodFigures = {
  period: "2026-11",
  prior: "2026-10",
  hasData: true,
  current: { incomeCents: 425050, expenseCents: 130874, netCents: 294176, count: 12 },
  previous: { incomeCents: 0, expenseCents: 0, netCents: 0, count: 0 },
  netGrowth: null,
  incomeGrowth: null,
  expenseGrowth: null,
  margin: 0.69209,
  categories: [{ accountId: 1, name: "Client income", type: "income", cents: 425050, count: 4 }, { accountId: null, name: "Uncategorized", type: "uncategorized", cents: 5000, count: 2 }],
  anomalies: [],
  uncategorized: 2,
  unreconciled: 3,
};

describe("generateCommentary", () => {
  it("keeps text whose numbers all come from the figures", async () => {
    const explain = vi.fn(async () => ({ ok: true as const, text: "Income was $4,250.50 and expenses were $1,308.74." }));
    expect(await generateCommentary(figures, explain)).toEqual({ status: "ok", text: "Income was $4,250.50 and expenses were $1,308.74." });
  });
  it("withholds text with a number the code did not produce, and names it", async () => {
    const explain = async () => ({ ok: true as const, text: "Expenses were $9,999.00." });
    expect(await generateCommentary(figures, explain)).toEqual({ status: "withheld", unsupported: ["9999.00"] });
  });
  it("reports a failed call instead of inventing text", async () => {
    const explain = async () => ({ ok: false as const, message: "Anthropic is rate limiting this key. Try again in a minute." });
    expect(await generateCommentary(figures, explain)).toEqual({ status: "unavailable", message: "Anthropic is rate limiting this key. Try again in a minute." });
  });
  it("does not call the model at all for a month with no data", async () => {
    const explain = vi.fn();
    expect(await generateCommentary({ ...figures, hasData: false }, explain)).toEqual({ status: "no-data" });
    expect(explain).not.toHaveBeenCalled();
  });
});

describe("buildReportMarkdown", () => {
  const trend = [
    { period: "2026-10", hasData: false, incomeCents: null, expenseCents: null, netCents: null },
    { period: "2026-11", hasData: true, incomeCents: 425050, expenseCents: 130874, netCents: 294176 },
  ];
  const md = buildReportMarkdown(figures, trend, null);
  it("prints the figures as the page shows them", () => {
    expect(md).toContain("# Financial report: 2026-11");
    expect(md).toContain("- Income: $4,250.50");
    expect(md).toContain("- Expenses: $1,308.74");
    expect(md).toContain("- Net: $2,941.76");
    expect(md).toContain("- Margin: 69.2%");
    expect(md).toContain("- Net growth versus 2026-10: N/A");
    expect(md).toContain("| Client income | income | 4 | $4,250.50 |");
  });
  it("shows unfinished work beside the totals", () => {
    expect(md).toContain("Unfinished: 2 uncategorized, 3 unreconciled. Totals include these rows.");
  });
  it("shows a month with no data as 'no data', not zero", () => {
    expect(md).toContain("| 2026-10 | no data | no data | no data |");
    expect(md).toContain("| 2026-11 | $4,250.50 | $1,308.74 | $2,941.76 |");
  });
  it("says when no commentary has been generated, and labels it when there is one", () => {
    expect(md).toContain("No commentary has been generated for this month.");
    const withText = buildReportMarkdown(figures, trend, { text: "A steady month.", createdAt: "2026-12-07" });
    expect(withText).toContain("Commentary (written by Claude from the figures above; every number in it was checked against them; saved 2026-12-07)");
    expect(withText).toContain("A steady month.");
  });
  it("says where the figures come from", () => {
    expect(md).toContain("Figures computed by code from your transactions. No figure was written by a language model.");
  });
});
