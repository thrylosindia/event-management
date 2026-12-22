import { readFileSync } from 'node:fs';
import ts from 'typescript';
import { z } from 'zod';
import { describe, it, expect, vi } from 'vitest';
import { foodEligible, certificateMailDate } from '../../supabase/functions/_shared/participant-mail-rules';
import { emailFailure } from '../../supabase/functions/_shared/event-email-errors';
function flow(kind: 'food' | 'certificate', present = true, admin = true, suppressed = false) {
  const send = vi.fn(async () => ({ sent: !suppressed }));
  const writes: { table: string; row: any }[] = [];
  const member = { member_id: 'M1', member_email: 'stored@example.com', member_name: 'Saved member', team_id: 'T1', certificate_url: 'https://aarambhathon.in/files/testid', member_passcode: 'SAVED', certificate_issued_at: '2026-11-19' };
  const sb = { auth: { getUser: async () => ({ data: { user: { id: 'admin', email: 'admin@example.com' } } }) }, from: (table: string) => {
    const chain: any = { select: () => chain, eq: () => chain, order: () => chain, contains: () => chain, gte: () => chain,
      limit: () => ({ ...chain, then: (resolve: any) => resolve({ data: [] }) }),
      maybeSingle: async () => ({ data: table === 'user_roles' ? (admin ? { id: 'role' } : null) : table === 'member_credentials' ? member : table === 'attendance_records' ? { member_id: 'M1', is_present: present, scanned_by: 'desk' } : { team_name: 'Team' } }),
      single: async () => ({ data: { id: 'coupon1', token: 'token1', meal: 'Lunch' } }),
      upsert: async (row: any) => { writes.push({ table, row }); return { error: null }; },
      insert: async (row: any) => { writes.push({ table, row }); return { error: null }; },
      update: (row: any) => { writes.push({ table, row }); return { eq: async () => ({ error: null }) }; },
    }; return chain;
  } };
  const source = readFileSync(new URL('../../supabase/functions/_shared/participant-notice-handler.ts', import.meta.url), 'utf8').replace(/^import .*;\n/gm, '').replace('export function', 'function');
  const compiled = ts.transpileModule(source, { compilerOptions: { target: ts.ScriptTarget.ES2022, module: ts.ModuleKind.None } }).outputText;
  const handler = new Function('Deno', 'createClient', 'corsHeaders', 'z', 'sendTemplateEmail', 'emailFailure', 'foodEligible', 'certificateMailDate', `${compiled}; return participantNotice('${kind}');`)({ env: { get: () => 'test' } }, () => sb, {}, z, send, emailFailure, foodEligible, certificateMailDate);
  return { send, writes, run: () => handler(new Request('https://local/notice', { method: 'POST', body: JSON.stringify({ member_id: 'M1', meal: 'Lunch', event_id: '00000000-0000-4000-8000-000000000001', to_email: 'other@example.com' }) })) };
}
describe('participant notices', () => {
  it('rejects a coupon before issuing or sending when entry is absent', async () => { const f = flow('food', false); expect((await f.run()).status).toBe(403); expect(f.send).not.toHaveBeenCalled(); expect(f.writes).toHaveLength(0); });
  it('sends scanned participant coupon only to stored recipient', async () => { const f = flow('food'); expect((await f.run()).status).toBe(200); expect(f.send).toHaveBeenCalledWith('participant-food-coupon', 'stored@example.com', expect.anything()); expect(f.writes.some(w => w.table === 'food_coupons' && !!w.row.emailed_at)).toBe(true); });
  it('certificate notices require a coordinator role', async () => { const f = flow('certificate', true, false); expect((await f.run()).status).toBe(403); expect(f.send).not.toHaveBeenCalled(); });
  it('suppressed certificate notice is audited and not marked sent', async () => { const f = flow('certificate', true, true, true); expect((await f.run()).status).toBe(409); expect(f.writes.find(w => w.table === 'email_audit')?.row.status).toBe('suppressed'); expect(f.writes.some(w => w.row.credentials_emailed_at)).toBe(false); });
});