import { readFileSync } from 'node:fs';
import ts from 'typescript';
import { z } from 'zod';
import { describe, it, expect, vi } from 'vitest';
import { emailFailure } from '../../supabase/functions/_shared/event-email-errors';

function invitation(admin = true, active = true) {
  let handler: (request: Request) => Promise<Response> = async () => new Response();
  const send = vi.fn(async (_template: string, _recipient: string, _options: unknown) => ({ sent: true }));
  const audit = vi.fn(async (_record: Record<string, any>) => ({ error: null }));
  const sb = { auth: { getUser: async () => ({ data: { user: { id: 'coordinator', email: 'coordinator@example.com' } } }) }, from: (table: string) => {
    const chain: any = { select: () => chain, eq: () => chain, gte: () => chain, limit: async () => ({ data: [] }), insert: audit, maybeSingle: async () => ({ data: table === 'user_roles' ? (admin ? { id: 'role' } : null) : { id: 'judge', name: 'Judge', email: 'stored-judge@example.com', active } }) };
    return chain;
  } };
  const source = readFileSync(new URL('../../supabase/functions/judge-invite/index.ts', import.meta.url),'utf8').replace(/^import .*;\n/gm,'');
  const compiled = ts.transpileModule(source,{ compilerOptions:{target:ts.ScriptTarget.ES2022,module:ts.ModuleKind.None} }).outputText;
  new Function('Deno','createClient','corsHeaders','z','sendTemplateEmail','emailFailure',compiled)({env:{get:()=> 'test'},serve:(h:typeof handler)=>{handler=h;}},()=>sb,{},z,send,emailFailure);
  const run = () => handler(new Request('http://localhost/invite',{method:'POST',headers:{Authorization:'Bearer test'},body:JSON.stringify({judge_id:'00000000-0000-4000-8000-000000000001',event_id:'00000000-0000-4000-8000-000000000002',to_email:'attacker@example.com'})}));
  return {run,send,audit};
}
describe('Judge invitation access and recipient rules',()=>{
  it('sends only to the saved judge email and records coordinator attribution',async()=>{
    const flow=invitation();expect((await flow.run()).status).toBe(200);
    expect(flow.send.mock.calls[0]?.[1]).toBe('stored-judge@example.com');
    expect((flow.audit.mock.calls[0]?.[0] as any).metadata.by).toBe('coordinator@example.com');
  });
  it('refuses invitations without a protected admin role',async()=>{
    const flow=invitation(false);expect((await flow.run()).status).toBe(403);expect(flow.send).not.toHaveBeenCalled();
  });
  it('does not invite an inactive judge',async()=>{
    const flow=invitation(true,false);expect((await flow.run()).status).toBe(404);expect(flow.send).not.toHaveBeenCalled();
  });
});