import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Switch } from "@/components/ui/switch";
import { Badge } from "@/components/ui/badge";
import { Loader2, DoorOpen, DoorClosed, Timer, BellRing } from "lucide-react";
import { toast } from "@/hooks/use-toast";
import { campaignCall } from "@/lib/email-campaign";
import { confirmDialog } from "@/lib/dialogs";

/**
 * Coordinator control for the PPT submission window. The deadline stored here
 * is enforced server-side inside begin/finalize — the on-page countdown is
 * display-only, so device-clock tricks cannot bypass it.
 */
const SubmissionControl = () => {
  const [open, setOpen] = useState(true);
  const [deadline, setDeadline] = useState(""); // datetime-local value
  const [message, setMessage] = useState("Submissions are currently closed.");
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [reminding, setReminding] = useState(false);
  const [rate, setRate] = useState(50);

  const load = async () => {
    setLoading(true);
    const { data } = await (supabase as any).rpc("submission_window");
    if (data) {
      setOpen(data.open !== false);
      setMessage(data.closed_message || "Submissions are currently closed.");
      setDeadline(data.deadline ? toLocalInput(data.deadline) : "");
    }
    setLoading(false);
  };

  useEffect(() => { load(); }, []);

  const toLocalInput = (iso: string) => {
    const d = new Date(iso);
    const pad = (n: number) => String(n).padStart(2, "0");
    return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
  };

  const save = async (nextOpen: boolean, nextDeadline = deadline, nextMessage = message) => {
    setSaving(true);
    const iso = nextDeadline ? new Date(nextDeadline).toISOString() : null;
    const { data, error } = await (supabase as any).rpc("set_submission_window", {
      _open: nextOpen,
      _deadline: iso,
      _message: nextMessage,
    });
    setSaving(false);
    if (error || !data?.success) {
      toast({ title: "Could not update", description: error?.message || data?.error || "Failed", variant: "destructive" });
      return;
    }
    setOpen(nextOpen);
    toast({ title: nextOpen ? "Submissions opened" : "Submissions closed" });
    load();
  };

  /** Queue reminders for teams that still have no submitted presentation. */
  const sendReminders = async () => {
    setReminding(true);
    try {
      const [{ data: teams }, { data: subs }] = await Promise.all([
        supabase.from("teams").select("team_id, team_name, team_leader, leader_email"),
        supabase.from("team_submissions" as any).select("team_id").eq("status", "submitted"),
      ]);
      const done = new Set(((subs as any[]) || []).map((s) => s.team_id));
      const pending = ((teams as any[]) || []).filter((t) => !done.has(t.team_id) && t.leader_email);
      if (!pending.length) {
        toast({ title: "Nothing to send", description: "Every team with a leader email has already submitted." });
        return;
      }
      const iso = deadline ? new Date(deadline).toISOString() : null;
      if (!(await confirmDialog(`Queue deadline reminders for ${pending.length} pending teams through Brevo at ${rate}/hour?`))) return;
      await campaignCall("create", { kind: "ppt_reminder", sender: "updates", subject: "Your presentation is still pending — AARAMBHATHON", content: "Please submit your presentation.", rate_per_hour: rate, recipients: pending.map((t) => ({ email: t.leader_email, name: t.team_leader, subject: `Presentation pending — ${t.team_name} (${t.team_id})`, content: `Team: ${t.team_name} (${t.team_id})\n\nNo presentation has been received yet.${iso ? ` Deadline: ${new Date(iso).toLocaleString("en-IN", { timeZone: "Asia/Kolkata" })} IST.` : ""}\n\n[[Submit presentation]](https://aarambhathon.in/submit-ppt)` })) });
      window.dispatchEvent(new Event("email-campaign-created"));
      toast({ title: "Reminders queued", description: `${pending.length} recipients saved. See Email campaigns for outcomes.` });
    } catch (e: any) {
      toast({ title: "Could not send reminders", description: e.message, variant: "destructive" });
    } finally {
      setReminding(false);
    }
  };


  return (
    <Card className="p-6 space-y-5 border-primary/30 bg-card/60">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          {open ? <DoorOpen className="h-5 w-5 text-primary" /> : <DoorClosed className="h-5 w-5 text-destructive" />}
          <div>
            <h3 className="font-bold">Submission Window</h3>
            <p className="text-xs text-muted-foreground">Open/close PPT submissions and set the official deadline (enforced server-side).</p>
          </div>
        </div>
        <div className="flex items-center gap-3">
          <Badge variant={open ? "default" : "destructive"}>
            {loading ? "…" : open ? "OPEN" : "CLOSED"}
          </Badge>
          {saving || loading ? <Loader2 className="h-4 w-4 animate-spin" /> : (
            <Switch checked={open} onCheckedChange={(v) => save(v)} aria-label="Toggle submissions" />
          )}
        </div>
      </div>

      <div className="grid gap-3 sm:grid-cols-2">
        <div className="space-y-2">
          <label className="text-xs uppercase tracking-wider text-muted-foreground flex items-center gap-1.5">
            <Timer className="h-3 w-3" /> Deadline (optional)
          </label>
          <Input type="datetime-local" value={deadline} onChange={(e) => setDeadline(e.target.value)} />
          <p className="text-[10px] text-muted-foreground">Uploads started before this time get a 15-minute grace period to finish. Late starts are rejected.</p>
        </div>
        <div className="space-y-2">
          <label className="text-xs uppercase tracking-wider text-muted-foreground">Message shown when closed</label>
          <Input value={message} onChange={(e) => setMessage(e.target.value)} placeholder="Submissions are currently closed." />
        </div>
      </div>
      <div className="flex flex-wrap justify-end gap-2">
        <label className="text-xs text-muted-foreground">Reminders per hour<Input aria-label="Reminders per hour" type="number" className="w-24" min={1} max={100} value={rate} onChange={(e) => setRate(Math.max(1, Math.min(100, Number(e.target.value) || 1)))} /></label>
        <Button variant="secondary" onClick={sendReminders} disabled={reminding || loading}>
          {reminding ? <Loader2 className="h-4 w-4 mr-2 animate-spin" /> : <BellRing className="h-4 w-4 mr-2" />}
          {reminding ? "Sending reminders…" : "Send deadline reminder to pending teams"}
        </Button>
        <Button variant="outline" onClick={() => save(open)} disabled={saving || loading}>Save window settings</Button>
      </div>
      <p className="text-[10px] text-muted-foreground text-right">
        Reminders go to team leaders of teams with no submission yet, from updates@aarambhathon.in.
      </p>
    </Card>
  );
};


export default SubmissionControl;
