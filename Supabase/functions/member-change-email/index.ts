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
    const parsed = z.object({ action: z.enum(['list', 'send', 'reviewed']), request_id: z.string().uuid(), confirmation_id: z.string().uuid().optional(), event_id: z.string().uuid().optional(), team_id: z.string().max(80).optional(), passcode: z.string().max(128).optional() }).safeParse(await req.json());
    if (!parsed.success) return json({ error: 'Some request details are missing. Reload and try again.' }, 400);
    const input = parsed.data;
    const sb = createClient(Deno.env.get('SUPABASE_URL') || '', Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') || '');
    const { data: request } = await sb.from('team_member_change_requests').select('id,team_id,status,review_note,reviewed_at').eq('id', input.request_id).maybeSingle();
    if (!request) return json({ error: 'This change request no longer exists.' }, 404);
    const { data: team } = await sb.from('teams').select('team_id,team_name,team_leader,leader_email,passcode').eq('team_id', request.team_id).maybeSingle();
    if (!team) return json({ error: 'The team no longer exists.' }, 404);
    let actor = '';
    const token = (req.headers.get('Authorization') || '').replace(/^Bearer\s+/i, '');
    const { data: auth } = token ? await sb.auth.getUser(token) : { data: { user: null } };
    const { data: role } = auth.user ? await sb.from('user_roles').select('id').eq('user_id', auth.user.id).eq('role', 'admin').maybeSingle() : { data: null };
    if (role) actor = auth.user?.email || 'coordinator';
    else if (input.action !== 'reviewed' && input.team_id?.trim().toUpperCase() === team.team_id && input.passcode && input.passcode.trim() === team.passcode?.trim()) actor = `leader:${team.leader_email || team.team_id}`;
    else return json({ error: 'Sign in as a coordinator or enter the correct Team ID and passcode.' }, 403);
    if (input.action !== 'reviewed' && request.status !== 'pending') return json({ error: 'This request has already been reviewed.' }, 409);
    if (input.action === 'list') {
      const { data, error } = await sb.from('member_change_confirmations').select('id,outgoing_name,outgoing_email').eq('request_id', request.id).eq('status','pending');
      if (error) return json({ error: 'Could not load pending members.' }, 500);
      return json({ success: true, confirmations: data || [] });
    }
    let to = team.leader_email, name = team.team_leader, template = 'member-change-reviewed';
    let templateData: Record<string, unknown> = { name, team: `${team.team_name} (${team.team_id})`, kind: request.status, note: request.review_note };
    let event = `review-${request.id}-${request.reviewed_at}`;
    if (input.action === 'reviewed' && !['approved','rejected'].includes(request.status)) return json({ error: 'Review this request first.' }, 409);
    if (input.action === 'send') {
      if (!input.confirmation_id || !input.event_id) return json({ error: 'Choose the outgoing member to notify.' }, 400);
      const { data: confirmation } = await sb.from('member_change_confirmations').select('id,outgoing_email,outgoing_name,token,status').eq('request_id', request.id).eq('id', input.confirmation_id).maybeSingle();
      if (!confirmation || confirmation.status !== 'pending') return json({ error: 'This member has already responded or is not on this request.' }, 409);
      to = confirmation.outgoing_email; name = confirmation.outgoing_name; template = 'member-change-confirmation';
      templateData = { name, team: `${team.team_name} (${team.team_id})`, link: `https://aarambhathon.in/member-confirm?token=${encodeURIComponent(confirmation.token)}` };
      event = `confirm-${confirmation.id}-${input.event_id}`;
    }
    if (!to) return json({ error: `No email address is recorded for ${name}. Update the member details before sending.` }, 400);
    const { data: recent } = await sb.from('email_audit').select('id').eq('template',template).eq('recipient',to).gte('created_at', new Date(Date.now()-60_000).toISOString()).limit(1);
    if (recent?.length) return json({ error: 'An email was just attempted for this member. Wait one minute before retrying.' }, 429);
    let status = 'sent', errorText: string | null = null; let code = 200; let outcome: { success?: boolean; error?: string } = { success: true };
    try {
      const result = await sendTemplateEmail(template,to,{ templateData,idempotencyKey:event });
      if (!result.sent) { const failure=emailFailure({code:'recipient_suppressed'}); status='suppressed'; errorText=failure.error; outcome={error:failure.error}; code=failure.status; }
    } catch(e) { const failure=emailFailure(e); status='failed'; errorText=failure.error; outcome={error:failure.error}; code=failure.status; }
    await sb.from('email_audit').insert({ template,recipient:to,subject:template === 'member-change-confirmation' ? 'Please confirm your team change — AARAMBHATHON' : 'Team change request reviewed — AARAMBHATHON',status,error:errorText,metadata:{by:actor,request_id:request.id,team_id:team.team_id,confirmation_id:input.confirmation_id} });
    return json(outcome,code);
  } catch { return json({error:'Could not process this email. Your request is saved; please retry.'},500); }
});