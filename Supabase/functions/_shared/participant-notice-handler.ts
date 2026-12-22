import { createClient } from 'npm:@supabase/supabase-js@2';
import { corsHeaders } from 'npm:@supabase/supabase-js@2/cors';
import { z } from 'npm:zod@3';
import { sendTemplateEmail } from './transactional-email-templates/send-email.ts';
import { emailFailure } from './event-email-errors.ts';
import { foodEligible, certificateMailDate } from './participant-mail-rules.ts';

export function participantNotice(kind: 'food' | 'certificate') {
  return async (req: Request) => {
    const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status, headers: { ...corsHeaders, 'Content-Type': 'application/json' } });
    if (req.method === 'OPTIONS') return json({});
    if (req.method !== 'POST') return json({ error: 'Method not allowed' }, 405);
    try {
      const input = z.object({ member_id: z.string().trim().min(1).max(100), meal: z.string().trim().min(1).max(60).optional(), resend: z.boolean().default(false), event_id: z.string().uuid() }).safeParse(await req.json());
      if (!input.success || (kind === 'food' && !input.data.meal)) return json({ error: 'Choose a participant and meal.' }, 400);
      const sb = createClient(Deno.env.get('SUPABASE_URL') || '', Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') || '');
      const { data: auth } = await sb.auth.getUser((req.headers.get('Authorization') || '').replace(/^Bearer\s+/i, ''));
      if (!auth.user) return json({ error: 'Please sign in again.' }, 401);
      const { data: role } = await sb.from('user_roles').select('id').eq('user_id', auth.user.id).eq('role', 'admin').maybeSingle();
      if (!role) return json({ error: 'Only coordinators can send this notice.' }, 403);
      const { data: member, error: memberError } = await sb.from('member_credentials').select('*').eq('member_id', input.data.member_id).maybeSingle();
      if (memberError) throw memberError;
      if (!member) return json({ error: 'Participant not found.' }, 404);
      if (!member.member_email) return json({ error: 'This participant has no email on file.' }, 400);
      const template = kind === 'food' ? 'participant-food-coupon' : 'participant-certificate';
      const meal = input.data.meal;
      let coupon: any = null;
      if (kind === 'food') {
        const { data: entry, error } = await sb.from('attendance_records').select('member_id,is_present,scanned_by,marked_at').eq('member_id', member.member_id).order('marked_at', { ascending: false }).limit(1).maybeSingle();
        if (error) throw error;
        if (!foodEligible(entry)) return json({ error: 'Food coupons are available only to participants whose entry QR has been scanned and who are marked present.' }, 403);
        const { data: team } = await sb.from('teams').select('team_name').eq('team_id', member.team_id).maybeSingle();
        const { error: issueError } = await sb.from('food_coupons').upsert({ meal, member_id: member.member_id, member_name: member.member_name, member_email: member.member_email, team_id: member.team_id, team_name: team?.team_name, created_by: auth.user.email }, { onConflict: 'member_id,meal', ignoreDuplicates: true });
        if (issueError) throw issueError;
        const { data: saved, error: couponError } = await sb.from('food_coupons').select('*').eq('meal', meal).eq('member_id', member.member_id).single();
        if (couponError) throw couponError;
        coupon = saved;
        if (coupon.redeemed_at) return json({ error: 'This meal coupon has already been used.' }, 409);
        if (coupon.emailed_at && !input.data.resend) return json({ success: true, already_sent: true });
      } else {
        if (!member.certificate_url || !/^https:\/\/aarambhathon\.in\/files\/[a-zA-Z0-9_-]+(?:[?#].*)?$/.test(member.certificate_url)) return json({ error: 'Assign a certificate with a branded download link first.' }, 400);
        if (certificateMailDate(member) && !input.data.resend) return json({ success: true, already_sent: true });
        if (!member.member_passcode) {
          member.member_passcode = crypto.randomUUID().replace(/-/g, '').slice(0, 10).toUpperCase();
          const { error } = await sb.from('member_credentials').update({ member_passcode: member.member_passcode }).eq('member_id', member.member_id);
          if (error) throw error;
        }
      }
      const eventKey = kind === 'food' ? coupon.id : `${member.member_id}-${member.certificate_issued_at || member.certificate_url}-${member.member_passcode}`;
      const key = `${template}-${eventKey}-${input.data.resend ? input.data.event_id : 'initial'}`.slice(0, 255);
      const { data: recent } = await sb.from('email_audit').select('id').eq('template', template).contains('metadata', { member_id: member.member_id, ...(kind === 'food' ? { meal } : {}) }).gte('created_at', new Date(Date.now() - 60_000).toISOString()).limit(1);
      if (recent?.length) return json({ error: 'A notice was just attempted for this participant. Wait one minute before retrying.' }, 429);
      let status = 'sent', errorText: string | null = null, code = 200;
      try {
        const result = await sendTemplateEmail(template, member.member_email, { idempotencyKey: key, templateData: { name: member.member_name, memberId: member.member_id, teamId: member.team_id, meal, token: coupon?.token, url: member.certificate_url, passcode: member.member_passcode } });
        if (!result.sent) { const failure = emailFailure({ code: 'recipient_suppressed' }); status = 'suppressed'; errorText = failure.error; code = failure.status; }
      } catch (e) { const failure = emailFailure(e); status = 'failed'; errorText = failure.error; code = failure.status; }
      const now = new Date().toISOString();
      const { error: auditError } = await sb.from('email_audit').insert({ template, recipient: member.member_email, subject: kind === 'food' ? `Your ${meal} food coupon — AARAMBHATHON` : 'Your participation certificate — AARAMBHATHON 2.0', status, error: errorText, metadata: { by: auth.user.email, member_id: member.member_id, team_id: member.team_id, ...(kind === 'food' ? { meal, coupon_id: coupon.id } : { certificate_url: member.certificate_url, certificate_issued_at: member.certificate_issued_at }) } });
      if (auditError) throw auditError;
      if (status === 'sent') {
        const result = kind === 'food' ? await sb.from('food_coupons').update({ emailed_at: now, member_email: member.member_email }).eq('id', coupon.id) : await sb.from('member_credentials').update({ credentials_emailed_at: now }).eq('member_id', member.member_id);
        if (result.error) return json({ error: 'Email accepted, but its saved status could not be updated. Refresh before retrying.' }, 503);
      }
      return json(errorText ? { error: errorText } : { success: true, sent: true }, code);
    } catch { return json({ error: 'Could not process this notice. Refresh and try again.' }, 500); }
  };
}