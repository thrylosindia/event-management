import { supabase } from '@/integrations/supabase/client';
import { readableFunctionError } from '@/lib/function-errors';

export async function inviteVolunteer(staffId: string) {
  const { data, error } = await supabase.functions.invoke('volunteer-invite', { body: { staff_id: staffId, event_id: crypto.randomUUID() } });
  if (error) throw new Error(await readableFunctionError(error));
  if (data?.error) throw new Error(data.error);
}