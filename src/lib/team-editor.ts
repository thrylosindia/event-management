import { KR_UNIVERSITY } from "./registration-university";

export type EditableMember = {
  name: string; email?: string; phone?: string; roll?: string; course?: string;
  branch?: string; year?: string; role?: string; university_choice?: string;
  university_name?: string; photo_url?: string | null; member_id?: string;
  [key: string]: unknown;
};

export function normalizeMembers(members: EditableMember[]): EditableMember[] {
  if (!members.length || members.some(m => !m.name.trim())) throw new Error("Every member needs a name");
  if (members.filter(m => m.role === "leader").length !== 1) throw new Error("Select exactly one team leader");
  const leader = members.findIndex(m => m.role === "leader");
  if (leader < 0) throw new Error("Select a team leader");
  const ordered = [members[leader], ...members.filter((_, i) => i !== leader)];
  return ordered.map((m, i) => ({ ...m, name: m.name.trim(),
    role: i === 0 ? "leader" : "member",
    university_name: m.university_choice === "kr" ? KR_UNIVERSITY : String(m.university_name || "").trim(),
  }));
}