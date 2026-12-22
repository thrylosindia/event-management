import { describe, it, expect } from "vitest";
import { openSlot, slotRows, teamCards, paginate, type ScanSlot } from "./attendance-slots";

const slots: ScanSlot[] = [
  { id: "a", label: "Scan 1", starts_at: "2026-11-20T03:30:00Z", ends_at: "2026-11-20T06:30:00Z", display_order: 1, active: true }, // 9am-12pm IST
  { id: "b", label: "Scan 2", starts_at: "2026-11-20T17:30:00Z", ends_at: "2026-11-20T18:30:00Z", display_order: 2, active: true }, // 11pm-12am IST
  { id: "c", label: "Scan 3", starts_at: "2026-11-21T03:30:00Z", ends_at: "2026-11-21T06:30:00Z", display_order: 3, active: false },
];

describe("attendance scan windows", () => {
  it("opens scan 1 at 10am IST", () => expect(openSlot(slots, new Date("2026-11-20T04:30:00Z"))?.id).toBe("a"));
  it("is closed at 12pm IST exactly", () => expect(openSlot(slots, new Date("2026-11-20T06:30:00Z"))).toBeNull());
  it("opens the 11pm-12am window at 11:30pm IST", () => expect(openSlot(slots, new Date("2026-11-20T18:00:00Z"))?.id).toBe("b"));
  it("ignores inactive windows", () => expect(openSlot(slots, new Date("2026-11-21T04:00:00Z"))).toBeNull());
  it("marks present only members scanned in that slot", () => {
    const rows = slotRows("a", [
      { member_id: "M1", member_name: "A", team_id: "T1", member_index: 1 },
      { member_id: "M2", member_name: "B", team_id: "T1", member_index: 2 },
    ], [{ team_id: "T1", team_name: "Team" }], [{ slot_id: "a", member_id: "m1", scanned_at: "x" }, { slot_id: "b", member_id: "M2", scanned_at: "y" }]);
    expect(rows.map((r) => r.present)).toEqual([true, false]);
    expect(teamCards(rows)[0].members.length).toBe(2);
  });
  it("puts 4 team cards per page", () => expect(paginate([1, 2, 3, 4, 5, 6, 7, 8, 9]).map((p) => p.length)).toEqual([4, 4, 1]));
});

import { krmuSheets, venueName, defaultExitTime } from "./attendance-slots";
describe("KRMU export", () => {
  it("maps venues and times", () => {
    expect(venueName("a-113")).toBe("A113");
    expect(venueName("mootcourt")).toBe("Moot Court");
    expect(defaultExitTime(1)).toBe("09:00 AM");
    expect(defaultExitTime(2)).toBe("03:00 PM");
    const base = { team_id: "T", team_name: "T", member_id: "M1", member_name: "A", scanned_by: null };
    const s = krmuSheets([
      { ...base, roll: "2601", present: true, scanned_at: "2026-11-19T03:45:00Z", room: "A213" },
      { ...base, roll: "2602", present: false, scanned_at: null, room: null },
    ], "09:00 AM");
    expect(s).toEqual([{ venue: "A213", rows: [{ roll: "2601", date: "19-11-2026", inTime: "09:15 AM", outTime: "09:00 AM", category: "Hackathon" }] }]);
  });
});
