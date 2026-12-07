import { describe, expect, it } from "vitest";
import type { ParsedRow } from "./csv";
import { buildSpecPrompt, parseChartSpec, runSpec } from "./ask-data";

// Hand-worked: Oct rent 1,200.00 expense + Client A 3,000.00 income; Nov rent 1,200.00 expense, Client A 2,500.50 income, Coffee 4.75 expense.
const rows: ParsedRow[] = [
  { date: "2026-10-03", description: "Rent", amount: "1200.00", type: "expense" },
  { date: "2026-10-15", description: "Client A", amount: "3000.00", type: "income" },
  { date: "2026-11-02", description: "Rent", amount: "1200.00", type: "expense" },
  { date: "2026-11-10", description: "Client A", amount: "2500.50", type: "income" },
  { date: "2026-11-12", description: "Coffee", amount: "4.75", type: "expense" },
];

describe("parseChartSpec", () => {
  it("accepts a valid spec, bare or in a code fence", () => {
    const raw = '{"groupBy":"month","measure":"sum","type":"expense","chart":"bar","title":"Spending by month"}';
    expect(parseChartSpec(raw)).toEqual({ ok: true, spec: { groupBy: "month", measure: "sum", type: "expense", chart: "bar", title: "Spending by month" } });
    expect(parseChartSpec("```json\n" + raw + "\n```")).toMatchObject({ ok: true });
  });
  it("rejects a key it does not know, so the model cannot ask for anything else", () => {
    expect(parseChartSpec('{"groupBy":"month","measure":"count","chart":"bar","title":"x","sql":"drop table"}')).toEqual({ ok: false, reason: 'Unknown field "sql".' });
  });
  it("rejects values outside the allowed lists", () => {
    expect(parseChartSpec('{"groupBy":"amount","measure":"sum","type":"expense","chart":"bar","title":"x"}')).toMatchObject({ ok: false });
    expect(parseChartSpec('{"groupBy":"month","measure":"average","chart":"bar","title":"x"}')).toMatchObject({ ok: false });
  });
  it("rejects a sum over income and expenses mixed, which would not mean anything", () => {
    expect(parseChartSpec('{"groupBy":"month","measure":"sum","chart":"bar","title":"x"}')).toEqual({ ok: false, reason: "A sum needs a type: income or expense." });
  });
  it("rejects text that is not JSON", () => {
    expect(parseChartSpec("Sure! Here is a chart.")).toMatchObject({ ok: false });
  });
});

describe("runSpec", () => {
  const base = { chart: "bar" as const, title: "t" };
  it("sums expenses by month, oldest first", () => {
    expect(runSpec({ ...base, groupBy: "month", measure: "sum", type: "expense" }, rows)).toEqual([
      { label: "2026-10", value: 120000, kind: "money" },
      { label: "2026-11", value: 120475, kind: "money" },
    ]);
  });
  it("sums expenses by description, largest first", () => {
    expect(runSpec({ ...base, groupBy: "description", measure: "sum", type: "expense" }, rows)).toEqual([
      { label: "Rent", value: 240000, kind: "money" },
      { label: "Coffee", value: 475, kind: "money" },
    ]);
  });
  it("counts rows by type", () => {
    expect(runSpec({ ...base, groupBy: "type", measure: "count" }, rows)).toEqual([
      { label: "expense", value: 3, kind: "count" },
      { label: "income", value: 2, kind: "count" },
    ]);
  });
  it("returns nothing for no rows", () => {
    expect(runSpec({ ...base, groupBy: "month", measure: "count" }, [])).toEqual([]);
  });
});

describe("buildSpecPrompt", () => {
  it("sends the question and the allowed options, and none of the rows", () => {
    const p = buildSpecPrompt("What did I spend each month?");
    expect(p).toContain("What did I spend each month?");
    expect(p).toContain("groupBy");
    expect(p).toContain("month, description, type");
    for (const secret of ["Rent", "Client A", "1200.00", "2500.50"]) expect(p).not.toContain(secret);
  });
});
