import { supabase } from '@/integrations/supabase/client';
import { certificateMailDate, deliveryState, foodEligible } from '../../supabase/functions/_shared/participant-mail-rules';
export const MAIL_TYPES = { attendance: 'Attendance QR', food: 'Food coupon', ppt: 'PPT reminder', result: 'Result', certificate: 'Certificate' };
export type MailKind = keyof typeof MAIL_TYPES;
const aliases: Record<MailKind, string[]> = { attendance: ['member_attendance_qr', 'attendance_qr', 'attendance'], food: ['participant-food-coupon', 'food_coupon', 'food_coupons_send'], ppt: ['submission_reminder', 'ppt', 'ppt_reminder'], result: ['team_result', 'result', 'results'], certificate: ['participant-certificate-results', 'certificate_results', 'participant-certificate', 'certificate_credentials', 'certificate', 'certificates'] };
async function allRows(table: string, columns = '*') {
  const rows: any[] = [];
  for (let start = 0; ; start += 1000) {
    const { data, error } = await supabase.from(table as any).select(columns).order(table === 'teams' ? 'team_id' : 'id').range(start, start + 999);
    if (error) throw error;
    rows.push(...(data || []));
    if (!data || data.length < 1000) return rows;
  }
}
export async function loadParticipantMailData() {
  const [members, teams, entries, coupons, audit, recipients, campaigns] = await Promise.all([
    allRows('member_credentials'), allRows('teams', 'team_id,team_name,leader_email,result_token'), allRows('attendance_records'), allRows('food_coupons'),
    allRows('email_audit'), allRows('email_campaign_recipients', 'id,campaign_id,email,status,sent_at,updated_at,error,content'), allRows('email_campaigns', 'id,kind'),
  ]);
  return { members, teams, entries, coupons, audit, recipients, campaigns };
}
export function participantMailRows(data: Awaited<ReturnType<typeof loadParticipantMailData>>, kind: MailKind, meal: string) {
  const teamMap = new Map(data.teams.map(t => [t.team_id, t]));
  const campaignMap = new Map(data.campaigns.map(c => [c.id, c.kind]));
  return data.members.map(m => {
    const team = teamMap.get(m.team_id);
    const entry = data.entries.filter(e => e.member_id === m.member_id).sort((a, b) => b.marked_at.localeCompare(a.marked_at))[0];
    const coupon = data.coupons.find(c => c.member_id === m.member_id && c.meal === meal);
    const events = data.audit.filter(a => aliases[kind].includes(a.template) && a.recipient.toLowerCase() === m.member_email?.toLowerCase() && (!a.metadata?.member_id || a.metadata.member_id === m.member_id) && (!a.metadata?.member_ids || a.metadata.member_ids.includes(m.member_id)) && (kind !== 'food' || a.metadata?.meal === meal) && (kind !== 'certificate' || a.template === 'participant-certificate-results' || ((!a.metadata?.certificate_url || a.metadata.certificate_url === m.certificate_url) && (!m.certificate_issued_at || a.created_at >= m.certificate_issued_at))))
      .map(a => ({ status: a.status, at: a.created_at, error: a.error }));
    for (const r of data.recipients) {
      if (r.email.toLowerCase() !== m.member_email?.toLowerCase() || !aliases[kind].includes(campaignMap.get(r.campaign_id))) continue;
      if (campaignMap.get(r.campaign_id) === 'certificate_results') {
        let payload; try { payload = JSON.parse(r.content || '{}'); } catch { continue; }
        if (!payload.results?.some((x: any) => x.memberId === m.member_id)) continue;
      } else if (r.content && !r.content.includes(`(${m.member_id})`)) continue;
      // Food campaign rows share email addresses, so only the saved coupon proves this member was sent.
      if (kind === 'food') continue;
      if (kind === 'certificate' && campaignMap.get(r.campaign_id) !== 'certificate_results' && m.certificate_issued_at && (r.sent_at || r.updated_at) < m.certificate_issued_at) continue;
      events.push({ status: r.status, at: r.sent_at || r.updated_at, error: r.error });
    }
    const outcome = deliveryState(events, kind === 'food' ? coupon?.emailed_at : kind === 'certificate' ? certificateMailDate(m) : null);
    const reason = !m.member_email ? 'No email' : !team ? 'Team no longer registered' : kind === 'food' && !foodEligible(entry) ? 'Not scanned in' : kind === 'food' && coupon?.redeemed_at ? 'Coupon used' : kind === 'result' && String(team?.leader_email || '').trim().toLowerCase() !== String(m.member_email || '').trim().toLowerCase() ? 'Leader only' : kind === 'result' && !team?.result_token ? 'Result not ready' : '';
    return { ...m, team_name: team?.team_name || m.team_id, present: foodEligible(entry), ...outcome, reason };
  });
}