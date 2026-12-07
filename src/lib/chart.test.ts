import { describe, expect, it } from "vitest";
import { scaleBars } from "./chart";

describe("scaleBars", () => {
  it("scales to the largest value, rounding to whole pixels", () => {
    // 40025 / 100000 * 100 = 40.025 -> 40; 30030 / 100000 * 100 = 30.03 -> 30
    expect(scaleBars([100000, 40025, 30030], 100)).toEqual([100, 40, 30]);
  });
  it("leaves a missing value missing, and does not let it set the scale", () => {
    expect(scaleBars([100000, null, 30030], 100)).toEqual([100, null, 30]);
  });
  it("draws nothing tall when every value is zero or there are none", () => {
    expect(scaleBars([0, 0], 100)).toEqual([0, 0]);
    expect(scaleBars([], 100)).toEqual([]);
    expect(scaleBars([null, null], 100)).toEqual([null, null]);
  });
});
