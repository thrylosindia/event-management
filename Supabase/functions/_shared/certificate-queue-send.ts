import { z } from 'npm:zod@3';
import { sendTemplateEmail } from './transactional-email-templates/send-email.ts';
import { certificateResults } from './transactional-email-templates/certificate-results.tsx';
import { CERTIFICATE_FOLDER } from './certificate-results-rules.ts';
const schema = z.object({ version: z.string().regex(/^[a-f0-9]{64}$/), resendEvent: z.string().uuid().nullable().optional(), results: z.array(z.object({ memberId: z.string().min(1), name: z.string(), teamId: z.string(), teamName: z.string(), winnerRank: z.number().int().min(1).max(3).nullable(), rounds: z.array(z.object({ round: z.number().int().min(1).max(3), marks: z.number().nonnegative().nullable(), maximum: z.number().nonnegative(), qualified: z.boolean() })).length(3) })).min(1) });
export async function sendCertificateQueued(sb: any, c: any, r: any) {
  const payload = schema.parse(JSON.parse(r.content));
  const { data: members, error } = await sb.from('member_credentials').select('member_id,member_email,team_id').in('member_id', payload.results.map(m => m.memberId));
  if (error) throw error;
  if (payload.results.some(m => !members?.some((saved: any) => saved.member_id === m.memberId && saved.team_id === m.teamId && String(saved.member_email || '').trim().toLowerCase() === r.email))) throw new Error('Participant details changed. Review recipients before sending.');
  const metadata = { by: c.created_by, campaign_id: c.id, member_ids: payload.results.map(m => m.memberId), team_id: payload.results[0]?.teamId, version: payload.version, certificate_source: CERTIFICATE_FOLDER };
  try {
    const sent = await sendTemplateEmail('participant-certificate-results', r.email, { templateData: payload, idempotencyKey: `cert-${payload.version}-${payload.resendEvent || 'initial'}` });
    const { error: auditError } = await sb.from('email_audit').insert({ template: 'participant-certificate-results', recipient: r.email, subject: certificateResults.subject(payload), status: sent.sent ? 'sent' : 'suppressed', error: sent.sent ? null : 'recipient_suppressed', metadata });
    if (auditError) throw auditError;
    return sent.sent ? { ok: true as const } : { ok: false as const, quota: false, error: 'recipient_suppressed — delivery protection blocked this address' };
  } catch (e) {
    const failure = e as { status?: number; retryAfterSeconds?: number; message?: string };
    const quota = failure.status === 429;
    await sb.from('email_audit').insert({ template: 'participant-certificate-results', recipient: r.email, subject: certificateResults.subject(payload), status: quota ? 'rate_limited' : 'failed', error: failure.message, metadata });
    return { ok: false as const, quota, retryAfter: failure.retryAfterSeconds || 60, error: failure.message || 'Certificate email failed' };
  }
}