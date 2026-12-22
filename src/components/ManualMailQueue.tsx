import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { toast } from "sonner";
import { confirmDialog } from "@/lib/dialogs";
import { loadQueues, saveQueues, subscribeQueues, nextBatch, queueCounts, type MailQueue } from "@/lib/mail-queue";
import { Loader2, RotateCcw, Send, Trash2 } from "lucide-react";

/** Shows every queued bulk mail list; each batch is sent only on a manual click. */
export default function ManualMailQueue({ only }: { only?: string[] }) {
  const [queues, setQueues] = useState<MailQueue[]>(loadQueues);
  const [size, setSize] = useState(100);
  const [busy, setBusy] = useState<string | null>(null);
  const [progress, setProgress] = useState("");
  useEffect(() => subscribeQueues(() => setQueues(loadQueues())), []);

  const shown = queues.filter((q) => !only || only.includes(q.name));
  const update = (fn: (all: MailQueue[]) => void) => { const all = loadQueues(); fn(all); saveQueues(all); };

  const sendNext = async (name: string) => {
    const q = loadQueues().find((x) => x.name === name);
    if (!q) return;
    const batch = nextBatch(q, size);
    if (!batch.length) return toast.info("Nothing pending in this queue");
    setBusy(name);
    let sent = 0, failed = 0;
    for (let i = 0; i < batch.length; i++) {
      const job = batch[i];
      setProgress(`${i + 1}/${batch.length}`);
      const { data, error } = await supabase.functions.invoke("send-email", { body: job.body });
      const err = error?.message || (data as any)?.error;
      if (!err && job.mark) {
        await (supabase.from(job.mark.table as any) as any).update({ [job.mark.column]: new Date().toISOString() }).eq(job.mark.keyColumn, job.mark.key);
      }
      err ? failed++ : sent++;
      update((all) => {
        const j = all.find((x) => x.name === name)?.jobs.find((x) => x.id === job.id);
        if (j) { j.status = err ? "failed" : "sent"; j.error = err || undefined; }
      });
      if (err && /rate|limit|quota|429/i.test(err)) { toast.error("Hourly email limit reached — send the next batch after the reset."); break; }
    }
    setBusy(null); setProgress("");
    toast.success(`Batch done: ${sent} sent${failed ? `, ${failed} failed` : ""}`);
  };

  const retryFailed = (name: string) => update((all) => { all.find((x) => x.name === name)?.jobs.forEach((j) => { if (j.status === "failed") { j.status = "pending"; j.error = undefined; } }); });
  const remove = async (name: string) => { if (await confirmDialog("Remove this queue? Unsent emails will not go out.")) update((all) => { const i = all.findIndex((x) => x.name === name); if (i >= 0) all.splice(i, 1); }); };

  return (
    <Card className="p-5 space-y-4">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h3 className="text-lg font-bold">Mail queue</h3>
          <p className="text-sm text-muted-foreground">Bulk emails wait here. Press “Send next batch” each hour (up to 100 per hour).</p>
        </div>
        <label className="text-xs text-muted-foreground">Batch size<Input type="number" min={1} max={100} value={size} onChange={(e) => setSize(Math.max(1, Math.min(100, Number(e.target.value) || 1)))} className="w-24" /></label>
      </div>
      {shown.length === 0 && <p className="text-sm text-muted-foreground">No queued emails.</p>}
      {shown.map((q) => {
        const c = queueCounts(q);
        const failedJobs = q.jobs.filter((j) => j.status === "failed").slice(0, 5);
        return (
          <div key={q.name} className="rounded-lg border p-3 space-y-2">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <p className="font-medium">{q.title}</p>
              <div className="flex gap-1">
                <Badge variant="outline">{c.pending} waiting</Badge>
                <Badge>{c.sent} sent</Badge>
                {c.failed > 0 && <Badge variant="destructive">{c.failed} failed</Badge>}
              </div>
            </div>
            <div className="h-1.5 w-full overflow-hidden rounded bg-muted"><div className="h-full bg-primary" style={{ width: `${q.jobs.length ? (c.sent / q.jobs.length) * 100 : 0}%` }} /></div>
            <div className="flex flex-wrap gap-2">
              <Button size="sm" disabled={!!busy || !c.pending} onClick={() => sendNext(q.name)}>
                {busy === q.name ? <Loader2 className="mr-1 h-4 w-4 animate-spin" /> : <Send className="mr-1 h-4 w-4" />}
                {busy === q.name ? `Sending ${progress}` : `Send next ${Math.min(size, c.pending)}`}
              </Button>
              {c.failed > 0 && <Button size="sm" variant="outline" disabled={!!busy} onClick={() => retryFailed(q.name)}><RotateCcw className="mr-1 h-4 w-4" />Retry failed</Button>}
              <Button size="sm" variant="ghost" disabled={!!busy} onClick={() => remove(q.name)}><Trash2 className="mr-1 h-4 w-4" />Remove</Button>
            </div>
            {failedJobs.map((j) => <p key={j.id} className="text-xs text-destructive truncate">{j.label} ({j.email}): {j.error}</p>)}
          </div>
        );
      })}
    </Card>
  );
}
