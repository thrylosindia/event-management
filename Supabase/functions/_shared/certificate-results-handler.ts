import { createClient } from 'npm:@supabase/supabase-js@2';
import { corsHeaders } from 'npm:@supabase/supabase-js@2/cors';
import { z } from 'npm:zod@3';
import * as React from 'npm:react@18.3.1';
import { renderAsync } from 'npm:@react-email/components@0.0.22';
import { CertificateResultsEmail, certificateResults } from './transactional-email-templates/certificate-results.tsx';
import { CERTIFICATE_FOLDER, CERTIFICATE_KIND, validateFinalists, roundResults, type CertificatePayload } from './certificate-results-rules.ts';
import { sendCertificateQueued } from './certificate-queue-send.ts';
const settingsKey = 'certificate_results_selection';
async function rows(sb: any, table: string, columns = '*') {
  const result: any[] = [];
  for (let offset = 0; ; offset += 1000) {
    const { data, error } = await sb.from(table).select(columns).order(table === 'site_settings' ? 'key' : 'id').range(offset, offset + 999);
    if (error) throw error;
    result.push(...(data || [])); if ((data || []).length < 1000) return result;
  }
}
export async function certificateResultsHandler(req: Request) {
  const json = (data: unknown, status = 200) => new Response(JSON.stringify(data), { status, headers: { ...corsHeaders, 'Content-Type': 'application/json' } });
  if (req.method === 'OPTIONS') return json({});
  if (req.method !== 'POST') return json({ error: 'Method not allowed' }, 405);
  try {
    const input = z.object({ action: z.enum(['catalog', 'save', 'preview', 'queue', 'send']).default('send'), finalists: z.array(z.string().max(100)).max(10).optional(), winners: z.array(z.string().max(100)).max(3).optional(), member_ids: z.array(z.string().max(100)).min(1).max(5000).optional(), member_id: z.string().max(100).optional(), rate_per_hour: z.number().int().min(1).max(100).default(100), resend: z.boolean().default(false), event_id: z.string().uuid().optional() }).safeParse(await req.json());
    if (!input.success) return json({ error: 'Check the team selection, participants and hourly rate (1–100).' }, 400);
    const p = input.data;
    const sb = createClient(Deno.env.get('SUPABASE_URL') || '', Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') || '');
    const { data: auth } = await sb.auth.getUser((req.headers.get('Authorization') || '').replace(/^Bearer\s+/i, ''));
    if (!auth.user) return json({ error: 'Please sign in again.' }, 401);
    const { data: role, error: roleError } = await sb.from('user_roles').select('id').eq('user_id', auth.user.id).eq('role', 'admin').maybeSingle();
    if (roleError) throw roleError;
    if (!role) return json({ error: 'Only coordinators can send certificates and results.' }, 403);
    const [teams, members, criteria, evaluations, saved] = await Promise.all([
      rows(sb, 'teams', 'id,team_id,team_name,is_finalist,is_winner,winner_rank'), rows(sb, 'member_credentials', 'id,member_id,member_name,member_email,team_id'),
      rows(sb, 'evaluation_criteria'), rows(sb, 'team_evaluations', 'id,team_id,criterion_id,marks'), sb.from('site_settings').select('value').eq('key', settingsKey).maybeSingle()
    ]);
    if (saved.error) throw saved.error;
    const flaggedFinalists = teams.filter(t => t.is_finalist).map(t => t.team_id);
    const finalists = p.finalists || saved.data?.value?.finalists || (flaggedFinalists.length === 10 ? flaggedFinalists : []);
    const winners = p.winners || saved.data?.value?.winners || teams.filter(t => t.is_winner && t.winner_rank >= 1 && t.winner_rank <= 3).sort((a, b) => a.winner_rank - b.winner_rank).map(t => t.team_id);
    const catalog = teams.map(t => ({ ...t, rounds: roundResults(t.team_id, teams.map(t => t.team_id), criteria, evaluations) })).sort((a, b) => a.team_id.localeCompare(b.team_id));
    if (p.action === 'catalog') return json({ teams: catalog, members: members.filter(m => teams.some(t => t.team_id === m.team_id)), finalists, winners, url: CERTIFICATE_FOLDER });
    try { validateFinalists(finalists, winners, teams.map(t => t.team_id)); } catch (e) { return json({ error: (e as Error).message }, 400); }
    if (p.action === 'save') {
      const { error } = await sb.from('site_settings').upsert({ key: settingsKey, value: { finalists, winners }, updated_at: new Date().toISOString() });
      if (error) throw error;
      const { error: auditError } = await sb.from('admin_activity_log').insert({ actor_email: auth.user.email, table_name: 'site_settings', operation: 'UPDATE', row_key: settingsKey, old_data: saved.data?.value || null, new_data: { finalists, winners } });
      if (auditError) throw auditError;
      return json({ saved: true });
    }
    const ids = p.member_ids || (p.member_id ? [p.member_id] : members.map(m => m.member_id));
    if (p.action === 'send' && ids.length !== 1) return json({ error: 'Choose one participant for an individual send.' }, 400);
    const recipients = new Map<string, { email: string; name: string; payload: CertificatePayload }>();
    for (const member of members.filter(m => ids.includes(m.member_id))) {
      const team = catalog.find(t => t.team_id === member.team_id);
      const email = String(member.member_email || '').trim().toLowerCase();
      if (!team || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) continue;
      const result = { memberId: member.member_id, name: member.member_name, teamId: member.team_id, teamName: team.team_name, winnerRank: winners.includes(team.team_id) ? winners.indexOf(team.team_id) + 1 : null, rounds: roundResults(team.team_id, finalists, criteria, evaluations) };
      const existing = recipients.get(email);
      if (existing) existing.payload.results.push(result);
      else recipients.set(email, { email, name: member.member_name, payload: { version: '', results: [result] } });
    }
    const prepared = [...recipients.values()];
    for (const r of prepared) {
      r.payload.results.sort((a, b) => a.memberId.localeCompare(b.memberId));
      const hash = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(JSON.stringify({ url: CERTIFICATE_FOLDER, email: r.email, results: r.payload.results })));
      r.payload.version = Array.from(new Uint8Array(hash), b => b.toString(16).padStart(2, '0')).join('');
    }
    if (!prepared.length) return json({ error: 'No registered participants with a valid email were selected.' }, 400);
    if (p.action === 'preview') return json({ html: await renderAsync(React.createElement(CertificateResultsEmail, prepared[0].payload)), recipients: prepared.length, participants: prepared.reduce((n, r) => n + r.payload.results.length, 0), missing_marks: prepared.filter(r => r.payload.results.some(m => m.rounds.some(rd => rd.qualified && rd.marks === null))).length });
    if (p.resend && !p.event_id) return json({ error: 'Confirm this resend again.' }, 400);
    if (p.action === 'send') {
      const r = prepared[0];
      const { data: prior, error } = await sb.from('email_audit').select('id').eq('template', 'participant-certificate-results').eq('recipient', r.email).eq('status', 'sent').contains('metadata', { version: r.payload.version }).limit(1);
      if (error) throw error;
      if (prior?.length && !p.resend) return json({ success: true, already_sent: true });
      const result = await sendCertificateQueued(sb, { created_by: auth.user.email, id: null }, { email: r.email, content: JSON.stringify({ ...r.payload, resendEvent: p.resend ? p.event_id : null }) });
      return result.ok ? json({ success: true, sent: true }) : json({ error: result.error }, result.quota ? 429 : 409);
    }
    // A short claim protects duplicate clicks; no new queue or email tables.
    const token = crypto.randomUUID(), now = new Date().toISOString();
    const { error: lockError } = await sb.from('email_settings').insert({ key: 'certificate_queue_writer', value: token, updated_at: now });
    if (lockError) {
      const { data, error } = await sb.from('email_settings').update({ value: token, updated_at: now }).eq('key', 'certificate_queue_writer').lt('updated_at', new Date(Date.now() - 120000).toISOString()).select('key');
      if (error) throw error;
      if (!data?.length) return json({ error: 'Certificate queue is being updated. Refresh before trying again.' }, 409);
    }
    try {
      const campaigns = await rows(sb, 'email_campaigns', 'id,kind,status');
      const existing = await rows(sb, 'email_campaign_recipients', 'id,campaign_id,email,content,status');
      const audit = await rows(sb, 'email_audit', 'id,template,recipient,status,metadata');
      const eligible = prepared.filter(r => !existing.some(e => {
        const c = campaigns.find(c => c.id === e.campaign_id);
        if (c?.kind !== CERTIFICATE_KIND || c.status === 'cancelled') return false;
        let old; try { old = JSON.parse(e.content || '{}'); } catch { return false; }
        return old.version === r.payload.version && (['pending', 'sending'].includes(e.status) || (!p.resend && ['sent', 'failed'].includes(e.status)));
      }) && (p.resend || !audit.some(a => a.template === 'participant-certificate-results' && a.status === 'sent' && a.metadata?.version === r.payload.version)));
      if (!eligible.length) return json({ queued: 0, skipped: prepared.length });
      const { data: camp, error } = await sb.from('email_campaigns').insert({ kind: CERTIFICATE_KIND, provider: 'lovable', sender: 'results', sender_name: 'AARAMBHATHON', subject: 'Your results & certificate — AARAMBHATHON 2.0', content: JSON.stringify(eligible[0].payload), heading: null, total: eligible.length, rate_per_hour: p.rate_per_hour, created_by: auth.user.email, status: 'sending', last_note: 'Ready to send through Lovable email' }).select('id').single();
      if (error) throw error;
      for (let i = 0; i < eligible.length; i += 200) {
        const { error: insertError } = await sb.from('email_campaign_recipients').insert(eligible.slice(i, i + 200).map(r => ({ campaign_id: camp.id, email: r.email, name: r.name, subject: certificateResults.subject(r.payload), content: JSON.stringify({ ...r.payload, resendEvent: p.resend ? p.event_id : null }) })));
        if (insertError) { await sb.from('email_campaigns').delete().eq('id', camp.id); throw insertError; }
      }
      return json({ queued: eligible.length, skipped: prepared.length - eligible.length, campaign_id: camp.id });
    } finally { await sb.from('email_settings').delete().eq('key', 'certificate_queue_writer').eq('value', token); }
  } catch (e) {
    console.error('certificate-results', (e as Error).message);
    const status = Number((e as any).status) || 500;
    return json({ error: (e as Error).message || 'Could not process certificate emails. Refresh before retrying.' }, status >= 400 && status < 600 ? status : 500);
  }
}