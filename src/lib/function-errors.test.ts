import { vi, it, expect } from 'vitest';
const clients: any[] = [];
vi.mock('@/integrations/supabase/client', () => ({ supabase: { get functions() { const client = { invoke: vi.fn(async () => ({ data: null, error: { name: 'FunctionsHttpError', message: 'Edge Function returned a non-2xx status code', context: new Response(JSON.stringify({ error: 'Wrong Team ID or passcode' }), { status: 403 }) } })) }; clients.push(client); return client; } } }));
import { supabase } from '@/integrations/supabase/client';
import { installFunctionErrorMessages } from './function-errors';
it('rewrites errors on later SDK getter reads, not just the installation instance', async () => {
  installFunctionErrorMessages();
  const { error, data } = await supabase.functions.invoke('notice');
  expect(error?.message).toBe('Wrong Team ID or passcode');
  expect(data.error).toBe('Wrong Team ID or passcode');
  expect(clients).toHaveLength(1);
});