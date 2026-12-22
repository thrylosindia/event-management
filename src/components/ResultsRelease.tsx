import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { useToast } from "@/hooks/use-toast";
import { CheckCircle2, RefreshCw, ShieldAlert, Star } from "lucide-react";
import OtpCountdown from "@/components/OtpCountdown";
import { useOtpTimer } from "@/hooks/use-otp-timer";

type Action = "publish" | "draft" | "backfill";

const ResultsRelease = ({ compact = false }: { compact?: boolean }) => {
  const { toast } = useToast();
  const [released, setReleased] = useState<boolean | null>(null);
  const [meta, setMeta] = useState<any>(null);
  const [health, setHealth] = useState<any>(null);
  const [action, setAction] = useState<Action | null>(null);
  const [otp, setOtp] = useState("");
  const [busy, setBusy] = useState(false);
  const timer = useOtpTimer("results-release");

  const fetchStatus = async () => {
    const [{ data: live }, { data: cfg }, { data: status }] = await Promise.all([
      supabase.rpc("results_released" as any),
      supabase.from("site_settings" as any).select("value").eq("key", "results").maybeSingle(),
      supabase.rpc("results_publish_health" as any),
    ]);
    setReleased(!!live);
    setMeta((cfg as any)?.value || null);
    setHealth(status || null);
  };

  useEffect(() => { fetchStatus(); }, []);

  const sendOtp = async (next: Action) => {
    if (busy || timer.resendIn > 0) return;
    const { data: { user } } = await supabase.auth.getUser();
    const email = user?.email?.toLowerCase() || "";
    if (!email) return toast({ title: "Not signed in", variant: "destructive" });
    setBusy(true);
    const { data, error } = await supabase.functions.invoke("send-email", { body: { type: "send_otp", data: { email }, portal: "coordinator" } });
    setBusy(false);
    if (data?.code === "otp_cooldown") {
      timer.resume(data);
      setAction(next);
      toast({ title: "Code already requested", description: data.error });
      return;
    }
    if (error || (data as any)?.error) return toast({ title: "Could not send OTP", description: (data as any)?.error || error?.message, variant: "destructive" });
    timer.start(data);
    setAction(next);
    toast({ title: "OTP sent", description: `Check ${email}` });
  };

  const confirm = async () => {
    if (!action) return;
    setBusy(true);
    try {
      const { data: { user } } = await supabase.auth.getUser();
      const email = user?.email?.toLowerCase() || "";
      const { data: verified, error: verifyError } = await supabase.functions.invoke("send-email", { body: { type: "verify_otp", data: { email, otp }, portal: "coordinator" } });
      if (verifyError || (verified as any)?.error) throw new Error((verified as any)?.error || verifyError?.message || "Invalid OTP");

      if (action === "backfill") {
        const { data, error } = await supabase.rpc("backfill_result_totals_and_grades" as any);
        if (error || (data as any)?.success === false) throw new Error((data as any)?.error || error?.message || "Backfill failed");
        toast({ title: "Results re-synced", description: `${(data as any)?.evaluated_teams || 0} teams checked; ${(data as any)?.totals_repaired || 0} totals repaired.` });
      } else {
        const shouldRelease = action === "publish";
        const { data, error } = await supabase.rpc("set_results_released" as any, { _released: shouldRelease });
        if (error || (data as any)?.success === false) throw new Error((data as any)?.error || error?.message || "Update failed");
        toast({ title: shouldRelease ? "Results are LIVE" : "Results returned to draft" });
      }
      setAction(null); setOtp("");
      await fetchStatus();
    } catch (error: any) {
      toast({ title: "Could not complete action", description: error.message, variant: "destructive" });
    } finally { setBusy(false); }
  };

  const stats = health ? [
    ["Evaluated", health.evaluated_teams], ["Totals synced", health.synced_totals],
    ["Result links", health.teams_with_tokens], ["Publicly visible", health.public_visible_teams],
    ["Grades", health.graded_teams], ["Mismatches", health.mismatched_totals],
  ] : [];

  return (
    <Card className="p-6">
      <div className="flex items-center gap-3 mb-3"><Star className="w-6 h-6 text-primary" /><h2 className="text-2xl font-bold">Draft / Publish Results</h2></div>
      {!compact && <p className="text-sm text-muted-foreground mb-4">Publish marks only after the health check is complete. The repair action recomputes totals and rank-based grades from evaluator entries.</p>}
      <div className="flex flex-wrap items-center gap-3 mb-4">
        <Badge variant={released ? "default" : "secondary"}>{released === null ? "Checking…" : released ? "LIVE" : "DRAFT"}</Badge>
        {health && <Badge variant={health.healthy ? "default" : "outline"}>{health.healthy ? <CheckCircle2 className="mr-1 h-3 w-3" /> : <ShieldAlert className="mr-1 h-3 w-3" />}{health.healthy ? "All evaluated results live" : "Review status"}</Badge>}
        {meta?.released_at && <span className="text-xs text-muted-foreground">Released {new Date(meta.released_at).toLocaleString("en-IN", { timeZone: "Asia/Kolkata" })} IST{meta.released_by ? ` by ${meta.released_by}` : ""}</span>}
      </div>
      {health && <div className="grid grid-cols-2 sm:grid-cols-3 gap-2 mb-4">{stats.map(([label, value]) => <div key={String(label)} className="rounded-lg border border-border p-3"><p className="text-xs text-muted-foreground">{label}</p><p className="text-lg font-bold">{value ?? 0}</p></div>)}</div>}
      {!action ? <div className="flex flex-wrap gap-2">
        <Button variant="hero" disabled={busy || released === true} onClick={() => sendOtp("publish")}>{busy ? "Sending OTP…" : "Publish all marks"}</Button>
        <Button variant="outline" disabled={busy || released !== true} onClick={() => sendOtp("draft")}>Pull back to draft</Button>
        <Button variant="outline" disabled={busy} onClick={() => sendOtp("backfill")}><RefreshCw className="mr-2 h-4 w-4" />Re-sync totals & grades</Button>
        <Button variant="ghost" disabled={busy} onClick={fetchStatus}>Refresh status</Button>
      </div> : <div className="flex flex-wrap items-center gap-2">
        <Input className="max-w-[180px]" placeholder="6-digit OTP" value={otp} onChange={(e) => setOtp(e.target.value.replace(/\D/g, "").slice(0, 6))} />
        <Button variant="hero" disabled={busy || otp.length !== 6 || timer.validFor === 0} onClick={confirm}>{busy ? "Verifying…" : action === "backfill" ? "Verify & re-sync" : action === "publish" ? "Verify & publish" : "Verify & unpublish"}</Button>
        <Button variant="ghost" onClick={() => { setAction(null); setOtp(""); }}>Cancel</Button>
      </div>}
      {(action || timer.resendIn > 0) && <OtpCountdown validFor={timer.validFor} resendIn={timer.resendIn} busy={busy} onResend={() => sendOtp(action || "publish")} />}
    </Card>
  );
};

export default ResultsRelease;