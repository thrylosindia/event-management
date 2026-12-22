export type TeamFollowUp = "all" | "payment" | "submission" | "room" | "contact" | "image";

export function needsFollowUp(team: { payment_status?: string; is_finalist?: boolean; room_number?: string; leader_email?: string; leader_phone?: string; team_logo_url?: string }, kind: TeamFollowUp, hasSubmission: boolean): boolean {
  switch (kind) {
    case "payment": return team.payment_status !== "approved";
    case "submission": return !hasSubmission;
    case "room": return !!team.is_finalist && !team.room_number?.trim();
    case "contact": return !team.leader_email?.trim() || !team.leader_phone?.trim();
    case "image": return !team.team_logo_url?.trim();
    default: return true;
  }
}