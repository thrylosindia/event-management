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
    const input = z.object({ manager_id: z.string().uuid(), event_id: z.string().uuid() }).safeParse(await req.json());
    if (!input.success) return json({ error: 'Choose a valid presentation manager and retry.' }, 400);
    const sb = createClient(Deno.env.get('SUPABASE_URL') || '', Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') || '');
    const { data: auth } = await sb.auth.getUser((req.headers.get('Authorization') || '').replace(/^Bearer\s+/i, ''));
    if (!auth.user) return json({ error: 'Please sign in again.' }, 401);
    const { data: role } = await sb.from('user_roles').select('id').eq('user_id', auth.user.id).eq('role', 'admin').maybeSingle();
    if (!role) return json({ error: 'Only coordinators can invite presentation managers.' }, 403);
    const { data: manager } = await sb.from('attendance_staff').select('id,label,email,portal').eq('portal', 'presentation').eq('id', input.data.manager_id).maybeSingle();
    if (!manager || manager.portal !== 'presentation') return json({ error: 'This manager is missing or inactive.' }, 404);
    const { data: recent } = await sb.from('email_audit').select('id').eq('template', 'presentation-manager-invite').eq('recipient', manager.email).gte('created_at', new Date(Date.now() - 60_000).toISOString()).limit(1);
    if (recent?.length) return json({ error: 'An invitation was just attempted. Wait one minute before resending.' }, 429);
    let status = 'sent', errorText: string | null = null;
    let outcome: { success?: boolean; error?: string } = { success: true }; let code = 200;
    try {
      const result = await sendTemplateEmail('presentation-manager-invite', manager.email, { templateData: { name: manager.label }, idempotencyKey: `presentation-manager-invite-${manager.id}-${input.data.event_id}` });
      if (!result.sent) { status = 'suppressed'; const failure = emailFailure({ code: 'recipient_suppressed' }); outcome = { error: failure.error }; code = failure.status; errorText = failure.error; }
    } catch (e) { const failure = emailFailure(e); status = 'failed'; errorText = failure.error; outcome = { error: failure.error }; code = failure.status; }
    await sb.from('email_audit').insert({ template: 'presentation-manager-invite', recipient: manager.email, subject: 'Your presentation manager invitation — AARAMBHATHON 2.0', status, error: errorText, metadata: { by: auth.user.email, manager_id: manager.id } });
    return json(outcome, code);
  } catch { return json({ error: 'Could not process the invitation. Please retry.' }, 500); }
});