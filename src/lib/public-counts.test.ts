import { describe, expect, it } from "vitest";
import { parsePublicCounts } from "./public-counts";

describe("single-request event counts", () => {
  it("preserves the measured totals without rounding or remapping", () => {
    expect(parsePublicCounts({ teams: 80, finalists: 0, submissions: 0 })).toEqual({ teams: 80, finalists: 0, submissions: 0 });
    expect(parsePublicCounts({ teams: 5000, finalists: 25, submissions: 79 })).toEqual({ teams: 5000, finalists: 25, submissions: 79 });
  });
  it("rejects unavailable or invalid totals", () => {
    expect(() => parsePublicCounts(null)).toThrow();
    expect(() => parsePublicCounts({ teams: -1, finalists: 0, submissions: 0 })).toThrow();
  });
});