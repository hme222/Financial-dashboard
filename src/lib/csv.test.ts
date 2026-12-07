import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { parseAmountCents, parseDate, parseStatementCsv, splitCsvLine } from "./csv";

const SAMPLE = readFileSync(path.resolve(import.meta.dirname, "../../docs/sample-statement.csv"), "utf8");

describe("statement CSV", () => {
  it("reads the five-row sample exactly", () => {
    expect(parseStatementCsv(SAMPLE)).toEqual({
      rows: [
        { date: "2026-01-05", description: "Client invoice 1001", amount: "2500.00", type: "income" },
        { date: "2026-01-08", description: "Office rent", amount: "1200.00", type: "expense" },
        { date: "2026-01-12", description: "Software subscription", amount: "89.99", type: "expense" },
        { date: "2026-01-20", description: "Client invoice 1002", amount: "1750.50", type: "income" },
        { date: "2026-01-28", description: "Coffee with client, downtown", amount: "18.75", type: "expense" },
      ],
      skipped: [],
    });
  });

  it("skips a row missing a date, a description or an amount, and says which line and why", () => {
    const r = parseStatementCsv("Date,Description,Amount\n,No date,5\n2026-01-02,,5\n2026-01-03,No amount,\n2026-01-04,Bad amount,five\n2026-02-30,Not a real day,5\n2026-01-06,Zero,0.00\n2026-01-07,Kept,-5");
    expect(r.rows).toEqual([{ date: "2026-01-07", description: "Kept", amount: "5.00", type: "expense" }]);
    expect(r.skipped).toEqual([
      { line: 2, reason: "No date." },
      { line: 3, reason: "No description." },
      { line: 4, reason: "No amount, or the amount is not a number." },
      { line: 5, reason: "No amount, or the amount is not a number." },
      { line: 6, reason: '"2026-02-30" is not a date this import understands.' },
      { line: 7, reason: "The amount is zero." },
    ]);
  });

  it("adapts to a bank that uses other column names and separate money-out and money-in columns", () => {
    const r = parseStatementCsv('Posted Date,Memo,Withdrawals,Deposits\r\n01/15/2026,"ACME, Inc.","$1,200.00",\r\n1/16/26,Payroll deposit,,"3,000.00"\r\n');
    expect(r.rows).toEqual([
      { date: "2026-01-15", description: "ACME, Inc.", amount: "1200.00", type: "expense" },
      { date: "2026-01-16", description: "Payroll deposit", amount: "3000.00", type: "income" },
    ]);
  });

  it("lets a type column decide direction when the amounts are unsigned", () => {
    const r = parseStatementCsv("date,description,amount,type\n2026-01-02,Rent,1200,Debit\n2026-01-03,Invoice,500,Credit");
    expect(r.rows.map((x) => x.type)).toEqual(["expense", "income"]);
  });

  it("explains a header it cannot use, and imports nothing", () => {
    expect(parseStatementCsv("when,what,how much\n1,2,3")).toEqual({ rows: [], skipped: [{ line: 1, reason: "The header row needs a date column, a description column, an amount column. Found: when, what, how much." }] });
    expect(parseStatementCsv("  \n")).toEqual({ rows: [], skipped: [{ line: 1, reason: "The file is empty." }] });
  });

  it("parses the pieces", () => {
    expect(splitCsvLine('a,"b,c","say ""hi""",')).toEqual(["a", "b,c", 'say "hi"', ""]);
    expect(parseDate("2026-1-5")).toBe("2026-01-05");
    expect(parseDate("12/31/2026")).toBe("2026-12-31");
    expect(parseDate("31/12/2026")).toBeNull();
    expect(parseDate("Jan 5")).toBeNull();
    expect(parseAmountCents("(45.00)")).toBe(-4500);
    expect(parseAmountCents("-$1,250.5")).toBe(-125050);
    expect(parseAmountCents("+7")).toBe(700);
    expect(parseAmountCents("")).toBeNull();
    expect(parseAmountCents("1.999")).toBeNull();
  });
});
