/** Flexible, forgiving team matcher used by coordinator search boxes.
 * Matches any partial piece of Team ID, team name, leader/member names,
 * emails, phone numbers, roll numbers, member IDs, room or university.
 * Every word typed must appear somewhere (order does not matter). */
const norm = (v: unknown) => String(v ?? "").toLowerCase().replace(/\s+/g, " ").trim();
const compact = (v: string) => v.replace(/[^a-z0-9@.]/g, "");

export function teamHaystack(team: any, extraMembers: any[] = []): string {
  const parts: unknown[] = [
    team?.team_id, team?.team_name, team?.team_leader, team?.leader_email, team?.leader_phone,
    team?.leader_roll, team?.room_number, team?.payment_transaction_id, team?.receipt_no,
    ...(Array.isArray(team?.team_members) ? team.team_members : []),
  ];
  const members = [...(Array.isArray(team?.member_details) ? team.member_details : []), ...extraMembers];
  for (const m of members) {
    if (!m || typeof m !== "object") continue;
    parts.push(m.name, m.member_name, m.email, m.member_email, m.phone, m.roll, m.member_roll, m.member_id, m.university_name, m.course);
  }
  const text = parts.map(norm).filter(Boolean).join(" | ");
  return `${text} || ${compact(text)}`;
}

export function matchesTeamSearch(team: any, query: string, extraMembers: any[] = []): boolean {
  const q = norm(query);
  if (!q) return true;
  const hay = teamHaystack(team, extraMembers);
  return q.split(" ").every((word) => hay.includes(word) || (compact(word) !== "" && hay.includes(compact(word))));
}
