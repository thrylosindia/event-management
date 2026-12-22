import { describe, expect, it } from "vitest";
import { universityErrors } from "./registration-university";

describe("universityErrors", () => {
  it("accepts a valid KR Mangalam roll number", () => {
    expect(universityErrors({ universityChoice: "kr", universityName: "", roll: "2601234567" })).toEqual([]);
  });

  it("rejects KR rolls that are not 10 digits starting with 26", () => {
    expect(universityErrors({ universityChoice: "kr", universityName: "", roll: "2501234567" })).toContain(
      "KR Mangalam roll number must be 10 digits starting with 26",
    );
    expect(universityErrors({ universityChoice: "kr", universityName: "", roll: "261234567" })).toContain(
      "KR Mangalam roll number must be 10 digits starting with 26",
    );
  });

  it("accepts any roll number for other universities without an ID card", () => {
    expect(universityErrors({ universityChoice: "other", universityName: "External University", roll: "AB/7" })).toEqual([]);
  });

  it("requires a university name for other universities", () => {
    expect(universityErrors({ universityChoice: "other", universityName: " ", roll: "AB/7" })).toContain(
      "University name is required",
    );
  });

  it("requires a roll number for other universities", () => {
    expect(universityErrors({ universityChoice: "other", universityName: "External University", roll: " " })).toContain(
      "Roll number is required",
    );
  });

  it("requires choosing a university", () => {
    expect(universityErrors({ universityChoice: "", universityName: "", roll: "" })).toContain("Select a university");
  });
});
