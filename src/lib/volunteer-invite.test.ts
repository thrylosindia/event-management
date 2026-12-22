import { readFileSync } from 'node:fs';
import ts from 'typescript';
import { z } from 'zod';
import { describe, it, expect, vi } from 'vitest';
import { emailFailure } from '../../supabase/functions/_shared/event-email-errors';

function invitation(portal: string | null, admin = true, sent = true) {
  let handler: (request: Request) => Promise<Response> = async () => new Response();
  const send = vi.fn(async (_template: string, _recipient: string, _options: any) => ({ sent }));
  const audit = vi.fn(async (_record: any) => ({ error: null }));
  const sb = { auth: { getUser: async () => ({ data: { user: { id: 'coordinator', email: 'coordinator@example.com' } } }) }, from: (table: string) => {
    const chain: any = { select: () => chain, eq: () => chain, gte: () => chain, limit: async () => ({ data: [] }), insert: audit, maybeSingle: async () => ({ data: table === 'user_roles' ? (admin ? { id: 'role' } : null) : (portal ? { id: 'volunteer', label: 'Volunteer', email: 'saved-volunteer@example.com', portal } : null) }) };
    return chain;
  } };
  const source = readFileSync(new URL('../../supabase/functions/volunteer-invite/index.ts', import.meta.url), 'utf8').replace(/^import .*;\n/gm, '');
  const compiled = ts.transpileModule(source, { compilerOptions: { target: ts.ScriptTarget.ES2022, module: ts.ModuleKind.None } }).outputText;
  new Function('Deno', 'createClient', 'corsHeaders', 'z', 'sendTemplateEmail', 'emailFailure', compiled)({ env: { get: () => 'test' }, serve: (h: typeof handler) => { handler = h; } }, () => sb, {}, z, send, emailFailure);
  const run = () => handler(new Request('http://localhost/invite', { method: 'POST', headers: { Authorization: 'Bearer test' }, body: JSON.stringify({ staff_id: '00000000-0000-4000-8000-000000000001', event_id: '00000000-0000-4000-8000-000000000002', to_email: 'attacker@example.com' }) }));
  return { run, send, audit };
}

describe('Volunteer invitations', () => {
  it.each(['food', 'attendance'])('sends %s invites only to saved volunteer emails', async portal => {
    const flow = invitation(portal);
    expect((await flow.run()).status).toBe(200);
    expect(flow.send).toHaveBeenCalledWith(`${portal}-volunteer-invite`, 'saved-volunteer@example.com', expect.objectContaining({ templateData: { name: 'Volunteer' } }));
    expect(flow.audit.mock.calls[0]?.[0].metadata.by).toBe('coordinator@example.com');
  });
  it('requires a protected coordinator role', async () => {
    const flow = invitation('food', false);
    expect((await flow.run()).status).toBe(403);
    expect(flow.send).not.toHaveBeenCalled();
  });
  it.each([null, 'presentation', 'coordinator'])('rejects missing or non-volunteer access: %s', async portal => {
    const flow = invitation(portal);
    expect((await flow.run()).status).toBe(404);
    expect(flow.send).not.toHaveBeenCalled();
  });
  it('does not label suppressed invitations as sent', async () => {
    const flow = invitation('attendance', true, false);
    expect((await flow.run()).status).not.toBe(200);
    expect(flow.audit.mock.calls[0]?.[0].status).toBe('suppressed');
  });
});