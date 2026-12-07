import { describe, expect, it } from "vitest";
import { buildCommentaryPrompt, checkCommentary, commentaryFacts } from "./commentary";
import type { PeriodFigures } from "./dashboard";

/**
 * Figures from docs/05-bookkeeping-qa.md, worked out by hand:
 * income 4,250.50, expenses 1,308.74, net 2,941.76, margin 2,941.76 / 4,250.50 = 69.2%.
 * Every number the model may say is one of these, formatted the way the page shows it.
 */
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
  categories: [],
  anomalies: [],
  uncategorized: 2,
  unreconciled: 3,
};

describe("commentaryFacts", () => {
  it("lists the figures as the page shows them, and says a growth that cannot be computed is N/A", () => {
    const facts = commentaryFacts(figures);
    expect(facts).toContain("Income: $4,250.50");
    expect(facts).toContain("Expenses: $1,308.74");
    expect(facts).toContain("Net: $2,941.76");
    expect(facts).toContain("Margin: 69.2%");
    expect(facts).toContain("Net growth versus 2026-10: N/A");
    expect(facts).toContain("Unfinished: 2 uncategorized, 3 unreconciled");
  });
  it("says there is no data instead of listing zeros", () => {
    expect(commentaryFacts({ ...figures, hasData: false })).toEqual(["No transactions are recorded for 2026-11."]);
  });
});

describe("checkCommentary", () => {
  const facts = commentaryFacts(figures);
  it("accepts text whose numbers all come from the facts", () => {
    expect(checkCommentary("Income was $4,250.50 and expenses were $1,308.74, leaving a net of $2,941.76 (a 69.2% margin) in 2026-11.", figures)).toEqual({ ok: true, unsupported: [] });
    expect(facts.length).toBeGreaterThan(4);
  });
  it("rejects a number the code did not produce, and names it", () => {
    expect(checkCommentary("Expenses were $1,400.00, leaving a net of $2,941.76.", figures)).toEqual({ ok: false, unsupported: ["1400.00"] });
  });
  it("rejects a figure the model worked out itself, even if it is arithmetically right", () => {
    // 4,250.50 - 1,308.74 - 100 = 2,841.76: the page never showed this number.
    expect(checkCommentary("After a $100 reserve you would have $2,841.76.", figures).unsupported).toEqual(["100", "2841.76"]);
  });
  it("does not let a dollar figure borrow a count: a bare 2 in the facts is not $2", () => {
    // Facts say "2 uncategorized" and "(N transactions)", but never $2.00.
    expect(checkCommentary("Spending was $2.", figures)).toEqual({ ok: false, unsupported: ["2"] });
    expect(checkCommentary("There are 2 uncategorized rows.", figures).ok).toBe(true);
  });
  it("does not let a count or a dollar figure pass as a percentage", () => {
    expect(checkCommentary("The margin was 12%.", figures)).toEqual({ ok: false, unsupported: ["12"] });
    expect(checkCommentary("Margin was 69.2%.", figures).ok).toBe(true);
  });
  it("accepts text with no numbers", () => {
    expect(checkCommentary("Spending stayed steady this month.", figures).ok).toBe(true);
  });
});

describe("buildCommentaryPrompt", () => {
  it("gives the model only the facts and the no-arithmetic rule", () => {
    const prompt = buildCommentaryPrompt(figures);
    expect(prompt).toContain("Income: $4,250.50");
    expect(prompt).toContain("Do not add, subtract, compare or estimate any number.");
    expect(prompt).toContain("If a figure is not listed, say it is not available.");
  });
});
