import { useCallback, useEffect, useState } from "react";
import { campaignCall as call } from "@/lib/email-campaign";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { toast } from "sonner";
import { confirmDialog } from "@/lib/dialogs";
import { ChevronDown, ChevronUp, Eye, Loader2, Pause, Play, RotateCcw, Send, XCircle, Download, RefreshCw } from "lucide-react";
import { csvCell } from "@/lib/csv-safe";

type Stats = { provider: "lovable" | "brevo"; brevo_activated: boolean; app_provider: "lovable" | "brevo"; brevo_connected: boolean; app_used_this_hour: number; app_hourly_limit: number | null; last_app_delivery: { provider?: string; fallback?: boolean; accepted_at?: string } | null; campaign_used_this_hour: number; hour_resets_at: string; brevo_credits_left: number | null };
type Camp = { id: string; subject: string; kind: string; status: string; total: number; sent: number; failed: number; rate_per_hour: number; provider: string; last_note: string | null; next_run_at: string | null; created_at: string; sender: string };
type Recip = { email: string; name: string; status: string; attempts: number; provider: string | null; error: string | null; sent_at: string | null };

const statusColor: Record<string, string> = {
  sending: "default", waiting: "secondary", paused: "outline", completed: "default", cancelled: "destructive",
} as const;

export default function EmailCampaigns({ onlyKind }: { onlyKind?: string }) {
  const [stats, setStats] = useState<Stats | null>(null);
  const [campaigns, setCampaigns] = useState<Camp[]>([]);
  const [busy, setBusy] = useState("");
  const [detail, setDetail] = useState<{ c: Camp; rows: Recip[]; html: string } | null>(null);
  const [showAll, setShowAll] = useState(false);
  const [loadError, setLoadError] = useState("");
  const [recipientFilter, setRecipientFilter] = useState("all");
  const [now, setNow] = useState(Date.now());
  const [otpSent, setOtpSent] = useState(false);
  const [otp, setOtp] = useState("");

  const load = useCallback(async () => {
    try {
      const [s, l] = await Promise.all([call("stats"), call("list")]);
      setStats(s); setCampaigns((l.campaigns || []).filter((c: Camp) => !onlyKind || c.kind === onlyKind)); setLoadError("");
    } catch (e) { setLoadError(e instanceof Error ? e.message : "Could not load campaigns"); }
  }, [onlyKind]);

  useEffect(() => {
    let running = false;
    const tick = async () => {
      if (running) return;
      running = true;
      try {
        if (onlyKind) {
          const l = await call('list');
          for (const c of (l.campaigns || []).filter((c: Camp) => c.kind === onlyKind && ['sending', 'waiting'].includes(c.status) && (!c.next_run_at || new Date(c.next_run_at).getTime() <= Date.now()))) await call('run', { campaign_id: c.id });
        }
        await load();
      }
      catch (e) { setLoadError(e instanceof Error ? e.message : "Could not check campaigns"); }
      finally { running = false; }
    };
    void load();
    const clock = setInterval(() => setNow(Date.now()), 1000);
    const t = setInterval(() => { if (document.visibilityState === "visible") void tick(); }, 60000);
    window.addEventListener("email-campaign-created", load);
    return () => { clearInterval(t); clearInterval(clock); window.removeEventListener("email-campaign-created", load); };
  }, [load, onlyKind]);

  const act = async (key: string, fn: () => Promise<any>, ok?: string) => {
    setBusy(key);
    try { await fn(); if (ok) toast.success(ok); await load(); }
    catch (e: any) { toast.error(e.message || "Failed"); }
    finally { setBusy(""); }
  };

  const openDetail = (c: Camp) => act(`d-${c.id}`, async () => {
    const r = await call("detail", { campaign_id: c.id });
    setDetail({ c: r.campaign || c, rows: r.recipients || [], html: r.html || "" }); setRecipientFilter("all");
  });

  const resetIn = stats ? Math.max(0, Math.ceil((new Date(stats.hour_resets_at).getTime() - now) / 1000)) : 0;
  const used = stats?.campaign_used_this_hour ?? 0;
  const visible = showAll ? campaigns : campaigns.slice(0, 8);

  return (
    <Card className="p-5 sm:p-6 space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-2xl font-bold">Email sending</h2>
          <p className="text-sm text-muted-foreground">{onlyKind ? 'Primary email only · keep this page open for automatic hourly batches' : 'All emails send through Primary email · Brevo only if you activate it'}</p>
        </div>
        <Button variant="outline" size="sm" onClick={() => act("run", async () => { if (onlyKind) { for (const c of campaigns.filter(c => ['sending', 'waiting'].includes(c.status))) await call('run', { campaign_id: c.id }); } else await call('run'); }, "Queue checked")} disabled={busy === "run" || !stats}>
          {busy === "run" ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <Send className="mr-2 h-4 w-4" />}Send waiting batch now
        </Button>
      </div>
      {loadError && <div role="alert" className="flex flex-wrap items-center gap-3 text-sm text-destructive">{loadError}<Button variant="outline" size="sm" onClick={load}><RefreshCw className="mr-2 h-4 w-4" />Retry</Button></div>}

      {stats && !onlyKind && (
        <div className="grid gap-3 sm:grid-cols-3">
          <div className="rounded-xl border border-border bg-card/60 p-4">
            <p className="text-xs uppercase tracking-wider text-muted-foreground">Emails sent this hour</p>
            <p className="mt-1 text-2xl font-bold text-foreground">{used}/100</p>
            {!stats.brevo_activated || !stats.brevo_connected ? <p className="mt-1 text-xs text-muted-foreground">Sending through Primary email</p> : used === 0 || resetIn === 0
              ? <p className="mt-1 text-xs font-semibold text-primary">Available now · all 100 emails ready to send</p>
              : <p className="mt-1 text-xs text-muted-foreground">{Math.max(0, 100 - used)} available now · full 100 back at {new Date(stats.hour_resets_at).toLocaleTimeString([], { hour: "numeric", minute: "2-digit" })} (in {Math.floor(resetIn / 60)}m {resetIn % 60}s)</p>}
          </div>
          <div className="rounded-xl border border-border bg-card/60 p-4">
            <p className="text-xs uppercase tracking-wider text-muted-foreground">Sending via</p>
            <p className="mt-1 text-2xl font-bold text-foreground">{stats.provider === 'brevo' ? 'Brevo' : 'Primary email'}</p>
            {stats.provider === "brevo" && <p className="mt-1 text-xs text-muted-foreground">Remaining Brevo credits: {stats.brevo_credits_left ?? "Unavailable"}</p>}
            {stats.brevo_activated ? (
              <div className="mt-2 flex flex-wrap gap-2">
                <Button size="sm" variant="ghost" disabled={!!busy} onClick={() => act("deact", () => call("deactivate_brevo"), "Brevo turned off")}>Turn Brevo off</Button>
              </div>
            ) : (
              <div className="mt-2 space-y-2">
                {!otpSent ? <Button size="sm" variant="outline" disabled={!!busy} onClick={() => act("otp", async () => { await call("request_brevo_otp"); setOtpSent(true); }, "Code sent to your email")}>Unlock Brevo with code</Button> : (
                  <div className="flex gap-2">
                    <input aria-label="Brevo unlock code" inputMode="numeric" maxLength={6} value={otp} onChange={(e) => setOtp(e.target.value.replace(/\D/g, ""))} placeholder="6-digit code" className="h-9 w-28 rounded-md border border-input bg-background px-2 text-sm" />
                    <Button size="sm" disabled={!!busy || otp.length !== 6} onClick={() => act("otpc", async () => { await call("confirm_brevo_otp", { otp }); setOtpSent(false); setOtp(""); }, "Brevo unlocked")}>Confirm</Button>
                  </div>
                )}
              </div>
            )}
          </div>
          <div className="flex flex-col justify-center rounded-xl border border-border bg-card/60 p-4">
            <p className="font-medium">Individual emails: {stats.app_provider === "brevo" ? "Brevo" : "Primary"}</p>
            <div className="mt-2 flex gap-2" role="group" aria-label="Individual email provider">
              {(["lovable", "brevo"] as const).map((provider) => <Button key={provider} size="sm" variant={stats.app_provider === provider ? "default" : "outline"} aria-pressed={stats.app_provider === provider} disabled={!!busy || (provider === "brevo" && (!stats.brevo_connected || !stats.brevo_activated))} onClick={() => act("provider", () => call("set_app_provider", { provider }), "Email provider saved")}>{provider === "lovable" ? "Primary" : "Brevo"}</Button>)}
            </div>
            <p className="mt-2 text-xs text-muted-foreground">Brevo backup {stats.brevo_activated ? (stats.brevo_connected ? "unlocked" : "unlocked but not connected") : "locked"} · {stats.app_used_this_hour} individual emails accepted this hour{stats.app_hourly_limit ? ` / ${stats.app_hourly_limit}` : ""}.</p>
            {stats.last_app_delivery && <p className="mt-1 text-xs text-muted-foreground">Last accepted via {stats.last_app_delivery.provider}{stats.last_app_delivery.fallback ? " (backup)" : ""} · {stats.last_app_delivery.accepted_at ? new Date(stats.last_app_delivery.accepted_at).toLocaleTimeString() : ""}</p>}
            <p className="mt-2 text-xs text-muted-foreground">Backup is used only after a confirmed service failure, never to bypass limits or blocked recipients. Acceptance does not guarantee inbox delivery.</p>
          </div>
        </div>
      )}

      <div className="space-y-2">
        <h3 className="font-semibold">Campaign history</h3>
        {!campaigns.length && <p className="text-sm text-muted-foreground">No campaigns yet. Send one from the CSV mailer below.</p>}
        {visible.map((c) => (
          <div key={c.id} className="rounded-xl border border-border bg-card/50 p-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="min-w-0">
                <p className="truncate font-medium text-foreground">{c.subject}</p>
                <p className="text-xs text-muted-foreground">
                  {new Date(c.created_at).toLocaleString()} · {c.kind} · {c.sent}/{c.total} sent{c.failed ? ` · ${c.failed} failed` : ""} · {c.rate_per_hour}/hr via {c.provider}
                </p>
                {c.last_note && <p className="mt-0.5 text-xs text-muted-foreground">{c.last_note}{c.status === "waiting" && c.next_run_at ? ` Next batch: ${new Date(c.next_run_at).toLocaleTimeString()}.` : ""}</p>}
                {["sending", "waiting", "paused"].includes(c.status) && <label className="mt-2 flex items-center gap-2 text-xs text-muted-foreground">Hourly pace <select aria-label={`Hourly pace for ${c.subject}`} className="rounded-md border border-input bg-background p-1" value={c.rate_per_hour} disabled={!!busy} onChange={(event) => act(`rate-${c.id}`, () => call("set_rate", { campaign_id: c.id, rate_per_hour: Number(event.target.value) }), "Hourly pace saved")}>{Array.from(new Set([40, 50, 80, 100, c.rate_per_hour])).sort((a, b) => a - b).map((rate) => <option key={rate} value={rate}>{rate}/hour</option>)}</select></label>}
              </div>
              <div className="flex items-center gap-2">
                <Badge variant={(statusColor[c.status] || "outline") as any}>{c.status.toUpperCase()}</Badge>
                <Button size="sm" variant="outline" title="View email and recipients" aria-label={`View ${c.subject}`} onClick={() => openDetail(c)} disabled={busy === `d-${c.id}`}><Eye className="h-4 w-4" /></Button>
                {c.failed > 0 && <Button size="sm" variant="outline" title="Retry failed only" aria-label="Retry failed only" onClick={async () => { if (await confirmDialog("Retry only failed recipients? Review uncertain delivery errors first to avoid duplicates.")) act(`r-${c.id}`, () => call("retry_failed", { campaign_id: c.id }), "Retrying failed"); }} disabled={busy === `r-${c.id}`}><RotateCcw className="h-4 w-4" /></Button>}
                {(c.status === "sending" || c.status === "waiting") && <Button size="sm" variant="outline" onClick={() => act(`p-${c.id}`, () => call("pause", { campaign_id: c.id }))} disabled={busy === `p-${c.id}`}><Pause className="h-4 w-4" /></Button>}
                {c.status === "paused" && <Button size="sm" variant="outline" onClick={() => act(`p-${c.id}`, () => call("resume", { campaign_id: c.id }))} disabled={busy === `p-${c.id}`}><Play className="h-4 w-4" /></Button>}
                {(c.status === "sending" || c.status === "waiting" || c.status === "paused") && (
                  <Button size="sm" variant="ghost" onClick={async () => { if (await confirmDialog("Cancel this campaign? Unsent emails will be skipped.")) act(`x-${c.id}`, () => call("cancel", { campaign_id: c.id }), "Cancelled"); }}><XCircle className="h-4 w-4" /></Button>
                )}
              </div>
            </div>
            <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-muted"><div className="h-full bg-primary transition-all" style={{ width: `${c.total ? (c.sent / c.total) * 100 : 0}%` }} /></div>
          </div>
        ))}
        {campaigns.length > 8 && (
          <Button variant="ghost" size="sm" onClick={() => setShowAll(!showAll)}>
            {showAll ? <><ChevronUp className="mr-1 h-4 w-4" />Show less</> : <><ChevronDown className="mr-1 h-4 w-4" />Show all {campaigns.length}</>}
          </Button>
        )}
      </div>

      <Dialog open={!!detail} onOpenChange={(o) => !o && setDetail(null)}>
        <DialogContent className="max-h-[85vh] max-w-3xl overflow-y-auto">
          <DialogHeader><DialogTitle>{detail?.c.subject}</DialogTitle></DialogHeader>
          {detail && (
            <div className="space-y-4">
              <iframe title="Email content" sandbox="" srcDoc={detail.html} className="h-72 w-full rounded-xl border border-border bg-background" />
              <div className="flex flex-wrap gap-3"><select aria-label="Recipient status" className="rounded-md border border-input bg-background p-2 text-sm" value={recipientFilter} onChange={(e) => setRecipientFilter(e.target.value)}>{["all", "pending", "sending", "sent", "failed", "skipped"].map((s) => <option key={s} value={s}>{s}</option>)}</select><Button variant="outline" size="sm" onClick={() => { const text = [["Email", "Name", "Status", "Attempts", "Provider", "Error", "Accepted at"], ...detail.rows.map((r) => [r.email, r.name, r.status, r.attempts, r.provider || "", r.error || "", r.sent_at || ""])].map((r) => r.map(csvCell).join(",")).join("\n"); const url = URL.createObjectURL(new Blob([text], { type: "text/csv" })); const a = document.createElement("a"); a.href = url; a.download = `campaign-${detail.c.id}.csv`; a.click(); URL.revokeObjectURL(url); }}><Download className="mr-2 h-4 w-4" />Export recipients</Button></div>
              <div className="max-h-64 overflow-auto rounded-xl border border-border">
                <table className="w-full text-sm">
                  <thead className="sticky top-0 bg-card"><tr className="text-left text-xs text-muted-foreground"><th className="p-2">Recipient</th><th className="p-2">Status</th><th className="p-2">Via</th><th className="p-2">Error</th></tr></thead>
                  <tbody>
                    {detail.rows.filter((r) => recipientFilter === "all" || r.status === recipientFilter).map((r) => (
                      <tr key={r.email} className="border-t border-border">
                        <td className="p-2"><span className="block truncate">{r.name || "—"}</span><span className="block truncate text-xs text-muted-foreground">{r.email}</span></td>
                        <td className="p-2"><Badge variant={r.status === "sent" ? "default" : r.status === "failed" ? "destructive" : "secondary"}>{r.status}</Badge></td>
                        <td className="p-2 text-xs text-muted-foreground">{r.provider || "—"}</td>
                        <td className="max-w-[200px] truncate p-2 text-xs text-muted-foreground" title={r.error || ""}>{r.error || "—"}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </DialogContent>
      </Dialog>
    </Card>
  );
}
