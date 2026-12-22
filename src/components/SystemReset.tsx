import { useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { toast } from "sonner";
import { AlertTriangle, RotateCcw, ShieldCheck, Send } from "lucide-react";

const SUPER_ADMINS = ["misterutsav@gmail.com", "aarambhathon@gmail.com"];

/**
 * Factory reset for the event data set: teams, participants, entry QR /
 * lookup data, submissions and evaluations. Guarded by a one-time code sent
 * to BOTH super-admin inboxes — the database only executes when both codes
 * are valid at the same time. Team numbering restarts at 001 afterwards.
 */
const SystemReset = () => {
  const [step, setStep] = useState<"idle" | "codes">("idle");
  const [sending, setSending] = useState(false);
  const [busy, setBusy] = useState(false);
  const [otpA, setOtpA] = useState("");
  const [otpB, setOtpB] = useState("");
  const [confirm, setConfirm] = useState("");
  const [last, setLast] = useState<any>(null);

  const sendCodes = async () => {
    setSending(true);
    try {
      const results = await Promise.all(
        SUPER_ADMINS.map((email) =>
          supabase.functions.invoke("send-email", {
            body: { type: "send_otp", portal: "coordinator", data: { email } },
          }),
        ),
      );
      const failed = results.filter((r) => r.error);
      if (failed.length) throw new Error(failed[0].error?.message || "Could not send codes");
      toast.success("Confirmation codes sent to both super-admin inboxes");
      setStep("codes");
    } catch (e: any) {
      toast.error(e.message || "Failed to send codes");
    } finally {
      setSending(false);
    }
  };

  const runReset = async () => {
    if (confirm.trim().toUpperCase() !== "RESET") {
      toast.error('Type RESET to confirm');
      return;
    }
    setBusy(true);
    try {
      const { data, error } = await supabase.rpc("reset_event_data" as any, {
        _otp_a: otpA.trim(),
        _otp_b: otpB.trim(),
      });
      if (error) throw error;
      const res = data as any;
      if (!res?.success) throw new Error(res?.error || "Reset refused");
      setLast(res);
      setStep("idle");
      setOtpA(""); setOtpB(""); setConfirm("");
      toast.success(`Reset complete — ${res.teams_removed} teams cleared, numbering restarts at 001`);
    } catch (e: any) {
      toast.error(e.message || "Reset failed");
    } finally {
      setBusy(false);
    }
  };

  return (
    <Card className="coordinator-card p-6 border-destructive/40">
      <div className="flex items-center gap-3 mb-2">
        <AlertTriangle className="h-6 w-6 text-destructive" />
        <h2 className="text-xl font-bold">Fresh Start — Reset Event Data</h2>
      </div>
      <p className="text-sm text-muted-foreground mb-4">
        Permanently clears all teams, participants, entry QR / lookup records, attendance history,
        submissions and evaluations, then restarts team numbering so the next registration becomes
        <span className="font-mono text-foreground"> …001</span>. Requires a live confirmation code from
        both super-admin inboxes ({SUPER_ADMINS.join(" and ")}).
      </p>

      {step === "idle" ? (
        <Button variant="destructive" onClick={sendCodes} disabled={sending}>
          <Send className="mr-2 h-4 w-4" />
          {sending ? "Sending codes…" : "Send confirmation codes to both super admins"}
        </Button>
      ) : (
        <div className="space-y-3 max-w-lg">
          <div className="grid gap-3 sm:grid-cols-2">
            {SUPER_ADMINS.map((email, i) => (
              <div key={email}>
                <label className="text-xs text-muted-foreground">{email}</label>
                <Input
                  inputMode="numeric"
                  maxLength={6}
                  placeholder="6-digit code"
                  className="font-mono tracking-[0.3em]"
                  value={i === 0 ? otpA : otpB}
                  onChange={(e) => (i === 0 ? setOtpA : setOtpB)(e.target.value.replace(/\D/g, ""))}
                />
              </div>
            ))}
          </div>
          <Input
            placeholder='Type RESET to confirm'
            value={confirm}
            onChange={(e) => setConfirm(e.target.value)}
          />
          <div className="flex gap-2">
            <Button variant="destructive" disabled={busy || otpA.length < 4 || otpB.length < 4} onClick={runReset}>
              <RotateCcw className="mr-2 h-4 w-4" />
              {busy ? "Resetting…" : "Reset everything now"}
            </Button>
            <Button variant="ghost" onClick={() => setStep("idle")}>Cancel</Button>
          </div>
        </div>
      )}

      {last && (
        <div className="mt-5 p-4 rounded-xl border border-primary/25 bg-primary/5 text-sm">
          <p className="font-semibold flex items-center gap-2 mb-1">
            <ShieldCheck className="h-4 w-4 text-primary" /> Last reset by {last.operator}
          </p>
          <p className="text-muted-foreground">
            {last.teams_removed} teams • {last.members_removed} participants • {last.attendance_removed} attendance
            records • {last.submissions_removed} submissions removed. Team numbering restarted at 001.
          </p>
        </div>
      )}
    </Card>
  );
};

export default SystemReset;
