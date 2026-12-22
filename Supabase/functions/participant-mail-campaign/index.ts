import { createClient } from 'npm:@supabase/supabase-js@2';
import { corsHeaders } from 'npm:@supabase/supabase-js@2/cors';
import { z } from 'npm:zod@3';
Deno.serve(async req => {
  const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status, headers: { ...corsHeaders, 'Content-Type': 'application/json' } });
  if (req.method === 'OPTIONS') return json({});
  if (req.method !== 'POST') return json({ error: 'Method not allowed' }, 405);
  try {
    const input = z.object({ kind: z.enum(['attendance', 'certificate', 'ppt', 'result']), member_ids: z.array(z.string().trim().min(1).max(100)).min(1).max(5000), resend: z.boolean().default(false), event_id: z.string().uuid() }).safeParse(await req.json());
    if (!input.success) return json({ error: 'Choose a mail type and valid participants.' }, 400);
    const sb = createClient(Deno.env.get('SUPABASE_URL') || '', Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') || '');
    const { data: auth } = await sb.auth.getUser((req.headers.get('Authorization') || '').replace(/^Bearer\s+/i, ''));
    if (!auth.user) return json({ error: 'Please sign in again.' }, 401);
    const { data: role } = await sb.from('user_roles').select('id').eq('user_id', auth.user.id).eq('role', 'admin').maybeSingle();
    if (!role) return json({ error: 'Only coordinators can queue participant emails.' }, 403);
    const ids = [...new Set(input.data.member_ids)], kind = input.data.kind;
    if (kind === 'certificate') {
      const response = await fetch(`${Deno.env.get('SUPABASE_URL')}/functions/v1/certificate-notice`, { method: 'POST', headers: { Authorization: req.headers.get('Authorization') || '', 'Content-Type': 'application/json' }, body: JSON.stringify({ action: 'queue', member_ids: ids, resend: input.data.resend, event_id: input.data.event_id, rate_per_hour: 100 }) });
      return json(await response.json(), response.status);
    }
    const members: any[] = [];
    for (let i = 0; i < ids.length; i += 200) {
      const { data, error } = await sb.from('member_credentials').select('*').in('member_id', ids.slice(i, i + 200));
      if (error) throw error;
      members.push(...(data || []));
    }
    const teams: any[] = [];
    const teamIds = [...new Set(members.map(m => m.team_id))];
    for (let i = 0; i < teamIds.length; i += 200) {
      const { data, error } = await sb.from('teams').select('team_id,team_name,result_token').in('team_id', teamIds.slice(i, i + 200));
      if (error) throw error;
      teams.push(...(data || []));
    }
    if (kind === 'result') {
      const { data: released, error } = await sb.rpc('results_released');
      if (error) throw error;
      if (!released) return json({ error: 'Publish results before sending result emails.' }, 409);
    }
    const { data: existingCampaigns, error: campaignError } = await sb.from('email_campaigns').select('id').eq('kind', kind).in('status', ['sending', 'waiting', 'paused']);
    if (campaignError) throw campaignError;
    const queued: any[] = [];
    for (const campaign of existingCampaigns || []) {
      const { data, error } = await sb.from('email_campaign_recipients').select('email,content').eq('campaign_id', campaign.id).in('status', ['pending', 'sending']);
      if (error) throw error;
      queued.push(...(data || []));
    }
    const recipients: { email: string; name: string; content: string }[] = [];
    for (const m of members) {
      if (!m.member_email) continue;
      if (queued.some(r => r.email.toLowerCase() === m.member_email.toLowerCase() && r.content?.includes(`(${m.member_id})`))) continue;
      const team = teams.find(t => t.team_id === m.team_id);
      let content = `Participant: ${m.member_name} (${m.member_id})\nTeam: ${team?.team_name || m.team_id} (${m.team_id})\n\n`;
      if (kind === 'attendance') {
        content += `Your personal entry QR:\n\n![Personal entry QR](https://api.qrserver.com/v1/create-qr-code/?size=400x400&margin=8&data=${encodeURIComponent(m.member_id)})\n\nPresent your code at the registration desk.`;
      } else if (kind === 'ppt') content += 'Your team presentation can be submitted with your Team ID and team passcode.\n\n[[Submit presentation]](https://aarambhathon.in/submit-ppt)';
      else { if (!team?.result_token) continue; content += `Your published result is available.\n\n[[View result]](https://aarambhathon.in/results/${team.result_token})`; }
      const shared = recipients.find(r => r.email.toLowerCase() === m.member_email.toLowerCase());
      if (shared) shared.content += `\n\n${content}`;
      else recipients.push({ email: m.member_email, name: m.member_name, content });
    }
    if (!recipients.length) return json({ error: 'No eligible recipients remain. Refresh the email lookup.' }, 400);
    const labels = { attendance: 'Personal attendance QR', certificate: 'Your participation certificate', ppt: 'Presentation submission reminder', result: 'Your published result' };
    const response = await fetch(`${Deno.env.get('SUPABASE_URL')}/functions/v1/email-campaign`, { method: 'POST', headers: { Authorization: req.headers.get('Authorization') || '', 'Content-Type': 'application/json' }, body: JSON.stringify({ action: 'create', data: { kind, sender: kind === 'result' ? 'results' : 'registration', subject: `${labels[kind]} — AARAMBHATHON 2.0`, content: labels[kind], recipients, rate_per_hour: 100 } }) });
    const result = await response.json();
    if (!response.ok) return json(result, response.status);
    return json({ queued: result.total, skipped: ids.length - result.total, campaign_id: result.campaign_id });
  } catch { return json({ error: 'Could not queue these notices. Refresh and try again.' }, 500); }
});