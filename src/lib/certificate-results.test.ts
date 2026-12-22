import { describe, it, expect, vi } from 'vitest';
import { readFileSync } from 'node:fs';
import ts from 'typescript';
import { z } from 'zod';
import { CERTIFICATE_FOLDER, certificateProvider, roundResults, validateFinalists } from '../../supabase/functions/_shared/certificate-results-rules';
import { campaignRoom, campaignRetryAt } from '../../supabase/functions/email-campaign/rules';
const teams = Array.from({ length: 11 }, (_, i) => `T${i + 1}`), finalists = teams.slice(0, 10), winners = teams.slice(0, 3);
const criteria = [{ id: 'c1', round: 1, max_marks: 30 }, { id: 'c2', round: 2, max_marks: 70 }, { id: 'c3', round: 3, max_marks: 50 }];
const evaluations = teams.flatMap(team_id => criteria.map((c, i) => ({ team_id, criterion_id: c.id, marks: [24, 63, 42][i] })));
describe('participant certificate results rules', () => {
  it('requires exactly ten distinct finalists', () => { expect(() => validateFinalists(finalists.slice(0, 9), winners, teams)).toThrow('exactly 10'); expect(() => validateFinalists(finalists, winners, teams)).not.toThrow(); });
  it('requires three distinct winners from the ten finalists', () => { expect(() => validateFinalists(finalists, ['T1', 'T2', 'T11'], teams)).toThrow('among'); expect(() => validateFinalists(finalists, ['T1', 'T1', 'T2'], teams)).toThrow('different'); });
  it('includes round 1 and round 2 marks for every member team', () => { expect(roundResults('T11', finalists, criteria, evaluations).slice(0, 2)).toEqual([{ round: 1, marks: 24, maximum: 30, qualified: true }, { round: 2, marks: 63, maximum: 70, qualified: true }]); });
  it('includes round 3 marks only for selected top ten teams', () => { expect(roundResults('T10', finalists, criteria, evaluations)[2]).toEqual({ round: 3, marks: 42, maximum: 50, qualified: true }); });
  it('marks other teams not qualified rather than leaking their round 3 marks', () => { expect(roundResults('T11', finalists, criteria, evaluations)[2]).toEqual({ round: 3, marks: null, maximum: 50, qualified: false }); });
  it('does not turn missing marks into a zero score', () => { expect(roundResults('T1', finalists, criteria, evaluations.filter(e => e.criterion_id !== 'c2'))[1].marks).toBeNull(); });
  it('uses the exact supplied certificate folder', () => { expect(CERTIFICATE_FOLDER).toBe('https://drive.google.com/drive/folders/1Kx9JCkJ-y-qaPERFdjIXIKgH3AmM2RLI?usp=sharing'); });
  it('forces Lovable for certificate notices', () => { expect(certificateProvider()).toBe('lovable'); });
  it('respects saved hourly pace and releases the next hour', () => { expect(campaignRoom(40, 40, null)).toBe(0); expect(campaignRoom(40, 39, null)).toBe(1); expect(campaignRetryAt(false, Date.parse('2026-11-22T09:30:00Z'))).toBe('2026-11-22T10:00:00.000Z'); });
});
function queuedFlow(suppressed = false, changed = false) {
  const send = vi.fn(async () => ({ sent: !suppressed })), audit: any[] = [];
  const payload = { version: 'a'.repeat(64), results: [{ memberId: 'M1', name: 'Member', teamId: 'T1', teamName: 'Team', winnerRank: 1, rounds: roundResults('T1', finalists, criteria, evaluations) }] };
  const sb = { from: (table: string) => ({ select: () => ({ in: async () => ({ data: [{ member_id: 'M1', team_id: 'T1', member_email: changed ? 'new@example.com' : 'saved@example.com' }] }) }), insert: async (row: any) => { audit.push(row); return {}; } }) };
  const source = readFileSync(new URL('../../supabase/functions/_shared/certificate-queue-send.ts', import.meta.url), 'utf8').replace(/^import .*;\n/gm, '').replace('export async function', 'async function');
  const compiled = ts.transpileModule(source, { compilerOptions: { target: ts.ScriptTarget.ES2022, module: ts.ModuleKind.None } }).outputText;
  const run = new Function('z', 'sendTemplateEmail', 'certificateResults', 'CERTIFICATE_FOLDER', `${compiled}; return sendCertificateQueued;`)(z, send, { subject: () => 'Result' }, CERTIFICATE_FOLDER);
  return { send, audit, run: () => run(sb, { id: 'campaign', created_by: 'admin' }, { email: 'saved@example.com', content: JSON.stringify(payload) }) };
}
describe('certificate queued sending', () => {
  it('sends every participant notice to the stored address and snapshots round scores', async () => { const f = queuedFlow(); expect(await f.run()).toEqual({ ok: true }); expect(f.send).toHaveBeenCalledWith('participant-certificate-results', 'saved@example.com', expect.objectContaining({ templateData: expect.objectContaining({ results: expect.arrayContaining([expect.objectContaining({ winnerRank: 1 })]) }) })); expect(f.audit[0].status).toBe('sent'); });
  it('does not send after stored recipient changes', async () => { const f = queuedFlow(false, true); await expect(f.run()).rejects.toThrow('details changed'); expect(f.send).not.toHaveBeenCalled(); });
  it('never labels a suppressed recipient sent', async () => { const f = queuedFlow(true); expect((await f.run()).ok).toBe(false); expect(f.audit[0].status).toBe('suppressed'); });
});