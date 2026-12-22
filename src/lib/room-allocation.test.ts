import { describe, it, expect } from "vitest";
import { allocateRooms } from "./room-allocation";

const teams = (n: number) => Array.from({ length: n }, (_, i) => ({ team_id: `T${String(i + 1).padStart(3, "0")}` }));

describe("room auto-allocation", () => {
  it("never puts more teams in a room than its capacity", () => {
    const { plan } = allocateRooms(teams(14), [{ name: "A", capacity: 6 }, { name: "B", capacity: 8 }]);
    expect(plan.filter((p) => p.room === "A").length).toBe(6);
    expect(plan.filter((p) => p.room === "B").length).toBe(8);
  });
  it("places every finalist when seats allow", () => {
    const { plan, unplaced } = allocateRooms(teams(10), [{ name: "A", capacity: 6 }, { name: "B", capacity: 8 }]);
    expect(plan.length).toBe(10);
    expect(unplaced.length).toBe(0);
  });
  it("reports teams left over when rooms are full", () => {
    const { unplaced } = allocateRooms(teams(16), [{ name: "A", capacity: 6 }, { name: "B", capacity: 8 }]);
    expect(unplaced.length).toBe(2);
  });
  it("skips turned-off rooms", () => {
    const { plan } = allocateRooms(teams(3), [{ name: "A", capacity: 6, active: false }, { name: "B", capacity: 8 }]);
    expect(plan.every((p) => p.room === "B")).toBe(true);
  });
});
