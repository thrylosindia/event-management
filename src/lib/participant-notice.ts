import { supabase } from '@/integrations/supabase/client';
export async function sendParticipantNotice(kind: 'food' | 'certificate', member_id: string, options: { meal?: string; resend?: boolean } = {}) {
  const { data, error } = await supabase.functions.invoke(kind === 'food' ? 'food-coupon-notice' : 'certificate-notice', { body: { member_id, ...options, event_id: crypto.randomUUID() } });
  if (error || data?.error) throw new Error(data?.error || error?.message || 'Notice could not be sent');
  return data;
}