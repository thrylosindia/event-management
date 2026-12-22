/** Pure helpers for coordinator-defined attendance scan windows. */
export type ScanSlot = { id: string; label: string; starts_at: string; ends_at: string; display_order: number; active: boolean };
export type SlotScan = { slot_id: string; member_id: string; scanned_at: string; scanned_by?: string | null; room?: string | null };
export type RosterMember = { member_id: string; member_name: string; member_roll?: string | null; team_id: string; member_index?: number };
export type RosterTeam = { team_id: string; team_name: string };

/** The active window that contains `now`, or null. Windows are [start, end). */
export function openSlot(slots: ScanSlot[], now: Date = new Date()): ScanSlot | null {
  const t = now.getTime();
  return [...slots].filter((s) => s.active && t >= Date.parse(s.starts_at) && t < Date.parse(s.ends_at))
    .sort((a, b) => Date.parse(a.starts_at) - Date.parse(b.starts_at))[0] || null;
}

export type SlotRow = { team_id: string; team_name: string; member_id: string; member_name: string; roll: string; present: boolean; scanned_at: string | null; scanned_by: string | null; room: string | null };

/** One row per member for a slot, marked present only when scanned in that slot. */
export function slotRows(slotId: string, members: RosterMember[], teams: RosterTeam[], scans: SlotScan[]): SlotRow[] {
  const names = new Map(teams.map((t) => [t.team_id, t.team_name]));
  const byMember = new Map(scans.filter((s) => s.slot_id === slotId).map((s) => [s.member_id.toUpperCase(), s]));
  return [...members]
    .sort((a, b) => a.team_id.localeCompare(b.team_id) || (a.member_index ?? 0) - (b.member_index ?? 0))
    .map((m) => {
      const s = byMember.get(m.member_id.toUpperCase());
      return { team_id: m.team_id, team_name: names.get(m.team_id) || m.team_id, member_id: m.member_id, member_name: m.member_name,
        roll: m.member_roll || "", present: !!s, scanned_at: s?.scanned_at || null, scanned_by: s?.scanned_by || null, room: s?.room || null };
    });
}

/** Groups rows into team cards, preserving team order. */
export function teamCards(rows: SlotRow[]) {
  const map = new Map<string, { team_id: string; team_name: string; members: SlotRow[] }>();
  rows.forEach((r) => {
    if (!map.has(r.team_id)) map.set(r.team_id, { team_id: r.team_id, team_name: r.team_name, members: [] });
    map.get(r.team_id)!.members.push(r);
  });
  return [...map.values()];
}

/** Splits a list into pages of `size` (4 team cards per PDF page). */
export function paginate<T>(items: T[], size = 4): T[][] {
  const pages: T[][] = [];
  for (let i = 0; i < items.length; i += size) pages.push(items.slice(i, i + size));
  return pages;
}

export const istTime = (iso: string | null) => iso ? new Date(iso).toLocaleString("en-IN", { timeZone: "Asia/Kolkata", day: "2-digit", month: "short", hour: "2-digit", minute: "2-digit" }) : "";

/* ---------------- KRMU university attendance format ---------------- */
export const KRMU_EVENT = "Aarambhathon 2.0";
export const KRMU_COORDINATORS = "Prof. (Dr.) Shweta A Bansal and Dr. Anshu";
export const KRMU_CATEGORY = "Hackathon";

/** Normalises a scanned room into the venue name used on the university sheet. */
export function venueName(room: string | null | undefined): string {
  const r = String(room || "").trim();
  if (!r) return "Unassigned";
  if (/moot/i.test(r)) return "Moot Court";
  const m = r.match(/a\s*-?\s*(\d{3})/i);
  return m ? `A${m[1]}` : r;
}

/** Default student-out time: first window 09:00 AM, second 03:00 PM, later ones 05:00 PM. */
export const defaultExitTime = (order: number) => (order <= 1 ? "09:00 AM" : order === 2 ? "03:00 PM" : "05:00 PM");

const istParts = (iso: string) => {
  const d = new Date(new Date(iso).getTime() + 330 * 60000);
  const p = (n: number) => String(n).padStart(2, "0");
  const h = d.getUTCHours();
  return { date: `${p(d.getUTCDate())}-${p(d.getUTCMonth() + 1)}-${d.getUTCFullYear()}`, time: `${p(h % 12 || 12)}:${p(d.getUTCMinutes())} ${h < 12 ? "AM" : "PM"}` };
};

export type KrmuRow = { roll: string; date: string; inTime: string; outTime: string; category: string };

/** Present members grouped by venue, in the exact column order of the KRMU sheet. */
export function krmuSheets(rows: SlotRow[], exitTime: string): { venue: string; rows: KrmuRow[] }[] {
  const map = new Map<string, KrmuRow[]>();
  rows.filter((r) => r.present && r.scanned_at).forEach((r) => {
    const v = venueName(r.room);
    const { date, time } = istParts(r.scanned_at!);
    if (!map.has(v)) map.set(v, []);
    map.get(v)!.push({ roll: r.roll || r.member_id, date, inTime: time, outTime: exitTime, category: KRMU_CATEGORY });
  });
  return [...map.entries()].sort(([a], [b]) => a.localeCompare(b)).map(([venue, rows]) => ({ venue, rows }));
}
