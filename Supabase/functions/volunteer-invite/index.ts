import { createClient } from 'npm:@supabase/supabase-js@2';
import { corsHeaders } from 'npm:@supabase/supabase-js@2/cors';
import { z } from 'npm:zod@3';
import { sendTemplateEmail } from '../_shared/transactional-email-templates/send-email.ts';
import { emailFailure } from '../_shared/event-email-errors.ts';

Deno.serve(async (req) => {
  const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status, headers: { ...corsHeaders, 'Content-Type': 'application/json' } });
  if (req.method === 'OPTIONS') return new Response('ok', { headers: corsHeaders });
  if (req.method !== 'POST') return json({ error: 'Method not allowed' }, 405);
  try {
    const input = z.object({ staff_id: z.string().uuid(), event_id: z.string().uuid() }).safeParse(await req.json());
    if (!input.success) return json({ error: 'Choose a valid volunteer and retry.' }, 400);
    const sb = createClient(Deno.env.get('SUPABASE_URL') || '', Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') || '');
    const { data: auth } = await sb.auth.getUser((req.headers.get('Authorization') || '').replace(/^Bearer\s+/i, ''));
    if (!auth.user) return json({ error: 'Please sign in again.' }, 401);
    const { data: role } = await sb.from('user_roles').select('id').eq('user_id', auth.user.id).eq('role', 'admin').maybeSingle();
    if (!role) return json({ error: 'Only coordinators can invite volunteers.' }, 403);
    const { data: staff } = await sb.from('attendance_staff').select('id,label,email,portal').eq('id', input.data.staff_id).maybeSingle();
    if (!staff || !['food', 'attendance'].includes(staff.portal)) return json({ error: 'This volunteer access is missing or revoked.' }, 404);
    const template = `${staff.portal}-volunteer-invite`;
    const { data: recent } = await sb.from('email_audit').select('id').eq('template', template).eq('recipient', staff.email).gte('created_at', new Date(Date.now() - 60_000).toISOString()).limit(1);
    if (recent?.length) return json({ error: 'An invitation was just attempted. Wait one minute before retrying.' }, 429);
    let status = 'sent', errorText: string | null = null;
    let outcome: { success?: boolean; error?: string } = { success: true }; let code = 200;
    try {
      const result = await sendTemplateEmail(template, staff.email, { templateData: { name: staff.label }, idempotencyKey: `volunteer-invite-${staff.id}-${input.data.event_id}` });
      if (!result.sent) { status = 'suppressed'; const failure = emailFailure({ code: 'recipient_suppressed' }); outcome = { error: failure.error }; code = failure.status; errorText = failure.error; }
    } catch (e) { const failure = emailFailure(e); status = 'failed'; errorText = failure.error; outcome = { error: failure.error }; code = failure.status; }
    const { error: auditError } = await sb.from('email_audit').insert({ template, recipient: staff.email, subject: `Your ${staff.portal} volunteer invitation — AARAMBHATHON 2.0`, status, error: errorText, metadata: { by: auth.user.email, staff_id: staff.id, event_id: input.data.event_id } });
    if (auditError) return json({ error: 'Invitation processed, but its history could not be saved. Check email history before retrying.' }, 500);
    return json(outcome, code);
  } catch { return json({ error: 'Could not process the invitation. Please retry.' }, 500); }
});