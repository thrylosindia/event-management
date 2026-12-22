import { describe, expect, it } from "vitest";
import { needsFollowUp } from "./team-follow-up";

describe("coordinator follow-ups", () => {
  it("only flags finalists without rooms for room follow-up", () => {
    expect(needsFollowUp({ is_finalist: true }, "room", true)).toBe(true);
    expect(needsFollowUp({ is_finalist: false }, "room", true)).toBe(false);
    expect(needsFollowUp({ is_finalist: true, room_number: "A1" }, "room", true)).toBe(false);
  });
  it("excludes approved payments from payment follow-up", () => {
    expect(needsFollowUp({ payment_status: "approved" }, "payment", true)).toBe(false);
    expect(needsFollowUp({ payment_status: "pending" }, "payment", true)).toBe(true);
  });
  it("flags only missing submissions", () => {
    expect(needsFollowUp({}, "submission", false)).toBe(true);
    expect(needsFollowUp({}, "submission", true)).toBe(false);
  });
});