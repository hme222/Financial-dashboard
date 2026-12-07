import { describe, expect, it } from "vitest";
import { formatCents, formatRatio, fromCents, toCents } from "./money";

describe("money", () => {
  it("turns decimal strings into whole cents and back", () => {
    expect(toCents("1250.00")).toBe(125000);
    expect(toCents("1250.5")).toBe(125050);
    expect(toCents("0.07")).toBe(7);
    expect(toCents("-45.00")).toBe(-4500);
    expect(fromCents(125050)).toBe("1250.50");
    expect(fromCents(-7)).toBe("-0.07");
    expect(fromCents(0)).toBe("0.00");
  });
  it("adds 0.10 and 0.20 to exactly 0.30, which floats do not", () => {
    expect(0.1 + 0.2).not.toBe(0.3);
    expect(fromCents(toCents("0.10") + toCents("0.20"))).toBe("0.30");
  });
  it("refuses anything that is not a plain amount", () => {
    for (const bad of ["", "abc", "1,250.00", "$5", "1.234", "1e3"]) expect(() => toCents(bad), bad).toThrow();
  });
  it("formats for display", () => {
    expect(formatCents(125050)).toBe("$1,250.50");
    expect(formatCents(-4500)).toBe("-$45.00");
    expect(formatCents(123456789)).toBe("$1,234,567.89");
    expect(formatRatio(0.256)).toBe("25.6%");
    expect(formatRatio(-0.5)).toBe("-50.0%");
    expect(formatRatio(null)).toBe("N/A");
  });
});
