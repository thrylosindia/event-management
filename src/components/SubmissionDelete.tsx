import { useState } from 'react';
import { supabase } from '@/integrations/supabase/client';
import { Button } from '@/components/ui/button';
import { Trash2, Loader2 } from 'lucide-react';
import { promptDialog, confirmDialog } from '@/lib/dialogs';
import { toast } from 'sonner';

export default function SubmissionDelete({ teamId, onDeleted }: { teamId: string; onDeleted: () => void }) {
  const [busy, setBusy] = useState(false);
  const remove = async () => {
    const reason = await promptDialog(`Reason for deleting the presentation for ${teamId}`);
    if (!reason) return;
    if (reason.trim().length < 5) return toast.error('Enter a reason of at least 5 characters.');
    if (!await confirmDialog(`Delete ${teamId}'s saved submission? They may submit again while the submission window is open. Existing marks will not be erased.`)) return;
    setBusy(true);
    try {
      const { data, error } = await supabase.rpc('admin_delete_team_submission', { _team_id: teamId, _reason: reason });
      const result = data as { success?: boolean; error?: string } | null;
      if (error || !result?.success) throw new Error(result?.error || error?.message || 'Could not delete the submission.');
      toast.success('Submission deleted. The team can submit again while the window is open.');
      onDeleted();
    } catch(e) { toast.error(e instanceof Error ? e.message : 'Could not delete.'); }
    finally { setBusy(false); }
  };
  return <Button size="sm" variant="destructive" disabled={busy} onClick={remove}>{busy ? <Loader2 className="h-4 w-4 mr-1 animate-spin" /> : <Trash2 className="h-4 w-4 mr-1" />}Delete submission</Button>;
}