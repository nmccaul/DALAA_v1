import { describe, expect, it } from "vitest";
import { scalePreview, scaleToTotal } from "./scale";

describe("scaleToTotal", () => {
  it("rounds each part to a whole point and gives what's left to the first largest", () => {
    expect(scaleToTotal([4, 4, 4], 7)).toEqual([3, 2, 2]);
    expect(scaleToTotal([10, 5], 30)).toEqual([20, 10]);
    expect(scaleToTotal([3, 2, 2], 12)).toEqual([6, 3, 3]);
  });

  it("keeps every part at least 1, taking from the largest when rounding overshoots", () => {
    expect(scaleToTotal([1, 1, 1, 1, 100], 5)).toEqual([1, 1, 1, 1, 1]);
    expect(scaleToTotal([1, 1, 1, 1, 100], 9)).toEqual([1, 1, 1, 1, 5]);
  });

  it("always adds up to the total exactly", () => {
    const shapes = [[1], [7, 3], [4, 4, 4], [2.5, 2.5, 5], [1, 2, 3, 4, 5, 6, 7, 8, 9, 10], [999, 1, 1]];
    for (const parts of shapes) {
      for (let total = parts.length; total <= 60; total++) {
        const scaled = scaleToTotal(parts, total)!;
        expect(scaled.reduce((s, p) => s + p, 0)).toBe(total);
        expect(scaled.every((p) => Number.isInteger(p) && p >= 1)).toBe(true);
      }
    }
  });

  it("refuses a total below one point per part, a fraction, or no parts", () => {
    expect(scaleToTotal([4, 4, 4], 2)).toBeNull();
    expect(scaleToTotal([4, 4], 7.5)).toBeNull();
    expect(scaleToTotal([], 10)).toBeNull();
  });
});

describe("scalePreview", () => {
  it("shows the change, or just the parts when nothing changes", () => {
    expect(scalePreview([4, 4, 4], [3, 2, 2])).toBe("Rubric criteria: 4 · 4 · 4 → 3 · 2 · 2");
    expect(scalePreview([4, 4, 4], [4, 4, 4])).toBe("Rubric criteria: 4 · 4 · 4");
    expect(scalePreview([4, 4, 4], null)).toBe("Rubric criteria: 4 · 4 · 4");
  });
});
