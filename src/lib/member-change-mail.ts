import { supabase } from '@/integrations/supabase/client';

type RequestAuth = { request_id: string; team_id?: string; passcode?: string };
export async function sendMemberConfirmations(auth: RequestAuth, only?: string) {
  const { data, error } = await supabase.functions.invoke('member-change-email', { body: { ...auth, action: 'list' } });
  if (error || data?.error) throw new Error(data?.error || error?.message);
  const pending = (data.confirmations || []) as { id: string; outgoing_name: string }[];
  let sent = 0; const failed: string[] = []; const reasons: string[] = [];
  for (const member of pending.filter(m => !only || m.id === only)) {
    const result = await supabase.functions.invoke('member-change-email', { body: { ...auth, action: 'send', confirmation_id: member.id, event_id: crypto.randomUUID() } });
    if (result.error || !result.data?.success) { failed.push(member.outgoing_name); reasons.push(`${member.outgoing_name}: ${result.data?.error || result.error?.message || 'Could not send'}`); }
    else sent++;
  }
  if (!pending.length) throw new Error('No outgoing member is waiting to confirm this request.');
  if (!sent && failed.length) throw new Error(reasons.join('; '));
  return { sent, failed, reasons };
}

export async function sendMemberReview(request_id: string) {
  const { data, error } = await supabase.functions.invoke('member-change-email', { body: { request_id, action: 'reviewed' } });
  if (error || !data?.success) throw new Error(data?.error || error?.message || 'Could not notify the team leader.');
}