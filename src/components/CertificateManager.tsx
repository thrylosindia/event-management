import { useEffect, useMemo, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Badge } from "@/components/ui/badge";
import { toast } from "@/hooks/use-toast";
import {
  Upload, Loader2, ShieldCheck, Mail, KeyRound, FileCheck2, RefreshCw, Search,
} from "lucide-react";
import { uploadToTelegram } from "@/lib/telegram-upload";
import { fileViewUrl } from "@/lib/file-link";
import { sendParticipantNotice } from '@/lib/participant-notice';
import { certificateMailDate } from '../../supabase/functions/_shared/participant-mail-rules';
import OtpCountdown from "./OtpCountdown";
import { useOtpTimer } from "@/hooks/use-otp-timer";
import CertificateResultsMailer from './CertificateResultsMailer';

interface MemberRow {
  id: string;
  team_id: string;
  member_index: number;
  member_id: string;
  member_name: string;
  member_email: string | null;
  member_passcode: string | null;
  credentials_emailed_at: string | null;
  certificate_url: string | null;
  certificate_issued_at?: string | null;
}

const ADMIN_EMAIL = "aarambhathon@gmail.com";

const newPasscode = () => Array.from(crypto.getRandomValues(new Uint32Array(10)), (n) => "ABCDEFGHJKMNPQRSTUVWXYZ23456789"[n % 31]).join("");

/**
 * Certificates are issued manually: an organiser picks a member, uploads the
 * finished PDF, a passcode is minted, and mailing is a deliberate, separate
 * step that is always protected by an admin email OTP.
 */
const CertificateManager = ({ onLookup }: { onLookup?: () => void }) => {
  const [members, setMembers] = useState<MemberRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [filter, setFilter] = useState("");
  const [assignFilter, setAssignFilter] = useState("");
  const [selected, setSelected] = useState<string>("");
  const [file, setFile] = useState<File | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [uploading, setUploading] = useState(false);

  // OTP-gated mailing
  const [mailTargets, setMailTargets] = useState<string[] | null>(null);
  const [otpStep, setOtpStep] = useState<"idle" | "sending" | "otp">("idle");
  const [otp, setOtp] = useState("");
  const [mailBusy, setMailBusy] = useState(false);
  const timer = useOtpTimer("certificate-mailer");
  // Per-member outcome of the most recent mailing run: member_id -> reason.
  const [mailFailures, setMailFailures] = useState<Record<string, string>>({});
  const [statusFilter, setStatusFilter] = useState<"all" | "mailed" | "failed" | "pending">("all");

  const loadAll = async () => {
    setLoading(true);
    const { data } = await supabase
      .from("member_credentials" as any)
      .select("*")
      .order("team_id")
      .order("member_index")
      .limit(3000);
    setMembers((data as any) || []);
    setLoading(false);
  };
  useEffect(() => { loadAll(); }, []);

  const assigned = useMemo(() => {
    const q = filter.trim().toLowerCase();
    return members
      .filter((m) => !!m.certificate_url)
      .filter((m) => {
        if (statusFilter === "mailed") return !!certificateMailDate(m);
        if (statusFilter === "failed") return !!mailFailures[m.member_id];
        if (statusFilter === "pending") return !certificateMailDate(m) && !mailFailures[m.member_id];
        return true;
      })
      .filter((m) => !q ||
        m.member_id.toLowerCase().includes(q) ||
        m.team_id.toLowerCase().includes(q) ||
        m.member_name.toLowerCase().includes(q) ||
        (m.member_email || "").toLowerCase().includes(q));
  }, [members, filter, statusFilter, mailFailures]);

  const stats = useMemo(() => {
    const withCert = members.filter((m) => !!m.certificate_url);
    return {
      assigned: withCert.length,
      mailed: withCert.filter((m) => !!certificateMailDate(m)).length,
      failed: Object.keys(mailFailures).length,
      pending: withCert.filter((m) => !certificateMailDate(m)).length,
    };
  }, [members, mailFailures]);

  // "Assign new certificate" only ever lists participants who do NOT have a
  // certificate yet — re-issuing is done from the assigned list instead.
  const assignable = useMemo(() => {
    const pool = members.filter((m) => !m.certificate_url);
    const q = assignFilter.trim().toLowerCase();
    if (!q) return pool.slice(0, 30);
    return pool.filter((m) =>
      m.member_id.toLowerCase().includes(q) ||
      m.team_id.toLowerCase().includes(q) ||
      m.member_name.toLowerCase().includes(q) ||
      (m.member_email || "").toLowerCase().includes(q)).slice(0, 30);
  }, [members, assignFilter]);


  const selectedMember = members.find((m) => m.member_id === selected) || null;

  // ---- Assign (upload only, no mail) ----
  const assignCertificate = async () => {
    if (!selectedMember || !file) return;
    setUploading(true);
    try {
      const uploaded = await uploadToTelegram(file, "certificates", `certificate:${selectedMember.member_id}`);
      const passcode = selectedMember.member_passcode || newPasscode();
      const { error } = await supabase
        .from("member_credentials" as any)
        .update({
          certificate_url: uploaded.url,
          certificate_issued_at: new Date().toISOString(),
          member_passcode: passcode,
        })
        .eq("member_id", selectedMember.member_id);
      if (error) throw error;
      toast({ title: "Certificate assigned", description: `${selectedMember.member_id} • passcode ${passcode}` });
      setFile(null); setSelected("");
      await loadAll();
    } catch (e: any) {
      toast({ title: "Assign failed", description: e.message, variant: "destructive" });
    } finally { setUploading(false); }
  };

  const regeneratePasscode = async (m: MemberRow) => {
    setBusyId(m.member_id);
    try {
      const passcode = newPasscode();
      const { error } = await supabase
        .from("member_credentials" as any)
        .update({ member_passcode: passcode })
        .eq("member_id", m.member_id);
      if (error) throw error;
      toast({ title: "New passcode", description: `${m.member_id} • ${passcode}` });
      await loadAll();
    } catch (e: any) {
      toast({ title: "Failed", description: e.message, variant: "destructive" });
    } finally { setBusyId(null); }
  };

  // ---- Mail (always OTP verified) ----
  const requestMail = async (ids: string[]) => {
    if (timer.resendIn > 0 && otpStep === "otp") return;
    if (!ids.length) return;
    setMailTargets(ids);
    setOtpStep("sending");
    try {
      const { data, error } = await supabase.functions.invoke("send-email", {
        body: { type: "send_otp", data: { email: ADMIN_EMAIL } },
      });
      if (data?.code === "otp_cooldown") {
        timer.resume(data);
        setOtpStep("otp");
        toast({ title: "Code already requested", description: data.error });
        return;
      }
      if (error || data?.error) throw new Error(data?.error || error?.message || "Failed to send OTP");
      toast({ title: "Verification code sent", description: `Check ${ADMIN_EMAIL}` });
      setOtpStep("otp");
      timer.start(data);
    } catch (e: any) {
      toast({ title: "Could not send code", description: e.message, variant: "destructive" });
      setOtpStep("idle"); setMailTargets(null);
    }
  };

  const confirmMail = async () => {
    if (!mailTargets) return;
    setMailBusy(true);
    try {
      const { data: vr, error: vErr } = await supabase.functions.invoke("send-email", {
        body: { type: "verify_otp", data: { email: ADMIN_EMAIL, otp } },
      });
      if (vErr || vr?.error || vr?.valid === false) {
        throw new Error(vr?.error || "Invalid verification code");
      }

      if (mailTargets.length !== 1) throw new Error('Use Participant email lookup for filtered list sends. Certificate emails here are sent individually.');
      const member = members.find(m => m.member_id === mailTargets[0]);
      if (!member) throw new Error('Participant no longer exists. Refresh first.');
      await sendParticipantNotice('certificate', member.member_id, { resend: !!certificateMailDate(member) });
      setMailFailures(prev => { const next = { ...prev }; delete next[member.member_id]; return next; });
      toast({ title: 'Certificate email accepted', description: member.member_name });
      setOtpStep("idle"); setOtp(""); setMailTargets(null);
      await loadAll();
    } catch (e: any) {
      if (mailTargets?.length === 1) setMailFailures(prev => ({ ...prev, [mailTargets[0]]: e.message }));
      toast({ title: "Mailing failed", description: e.message, variant: "destructive" });
    } finally { setMailBusy(false); }
  };

  return (
    <Card className="p-4 sm:p-6 bg-card/50 backdrop-blur-sm border-primary/30">
      <Tabs defaultValue="results">
        <TabsList className="h-auto flex-wrap justify-start">
          <TabsTrigger value="results"><Mail className="w-4 h-4 mr-2" />Certificates & results emails</TabsTrigger>
          <TabsTrigger value="assigned"><FileCheck2 className="w-4 h-4 mr-2" />Assigned certificates ({assigned.length})</TabsTrigger>
          <TabsTrigger value="assign"><Upload className="w-4 h-4 mr-2" />Assign new certificate</TabsTrigger>
        </TabsList>
        <TabsContent value="results" className="mt-6"><CertificateResultsMailer /></TabsContent>

        {/* ============ ASSIGNED ============ */}
        <TabsContent value="assigned" className="mt-6 space-y-3">
          {/* Assignment / delivery status panel */}
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
            {([
              { key: "all", label: "Assigned", value: stats.assigned, tone: "text-foreground border-primary/30" },
              { key: "mailed", label: "Mailed", value: stats.mailed, tone: "text-primary border-primary/40" },
              { key: "pending", label: "Not mailed", value: stats.pending, tone: "text-muted-foreground border-border" },
              { key: "failed", label: "Failed", value: stats.failed, tone: "text-destructive border-destructive/40" },
            ] as const).map((s2) => (
              <button
                key={s2.key}
                type="button"
                onClick={() => setStatusFilter(s2.key as any)}
                className={`rounded-xl border bg-background/40 p-3 text-left transition-all ${s2.tone} ${statusFilter === s2.key ? "ring-1 ring-primary/50" : "hover:bg-background/70"}`}
              >
                <div className="text-2xl font-bold">{s2.value}</div>
                <div className="text-[10px] uppercase tracking-[0.18em] text-muted-foreground">{s2.label}</div>
              </button>
            ))}
          </div>

          <div className="flex flex-wrap gap-2 items-center">
            <div className="relative max-w-md flex-1 min-w-[220px]">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
              <Input className="pl-9" placeholder="Search member, team, name or email"
                value={filter} onChange={(e) => setFilter(e.target.value)} />
            </div>
            {onLookup && <Button variant="secondary" onClick={onLookup}><Mail className="w-4 h-4 mr-2" />Filtered email lookup</Button>}
            <Button variant="ghost" onClick={loadAll}><RefreshCw className="w-4 h-4 mr-2" />Refresh</Button>
          </div>

          {otpStep !== "idle" && (
            <div className="rounded-2xl border border-primary/30 bg-primary/5 p-4 space-y-3 max-w-md">
              <div className="flex items-center gap-2 text-sm font-semibold">
                <ShieldCheck className="w-4 h-4 text-primary" /> Mail verification required
              </div>
              <p className="text-xs text-muted-foreground">
                {otpStep === "sending"
                  ? "Sending a 6-digit code to the admin email…"
                  : `Enter the code sent to ${ADMIN_EMAIL} to mail ${mailTargets?.length ?? 0} certificate(s).`}
              </p>
              {otpStep === "otp" && (
                <div className="flex gap-2">
                  <Input value={otp} onChange={(e) => setOtp(e.target.value.replace(/\D/g, "").slice(0, 6))}
                    placeholder="000000" className="max-w-[140px] text-center font-mono tracking-[6px]" />
                  <Button onClick={confirmMail} disabled={mailBusy || otp.length !== 6 || timer.validFor === 0}>
                    {mailBusy ? <Loader2 className="w-4 h-4 mr-2 animate-spin" /> : null} Verify & Send
                  </Button>
                  <Button variant="ghost" onClick={() => { setOtpStep("idle"); setOtp(""); setMailTargets(null); }}>Cancel</Button>
                </div>
              )}
            </div>
          )}
          {otpStep === "otp" && <OtpCountdown validFor={timer.validFor} resendIn={timer.resendIn} busy={mailBusy} onResend={() => requestMail(mailTargets || [])} />}


          <div className="border border-primary/20 rounded-lg divide-y divide-primary/10 max-h-[600px] overflow-y-auto">
            {loading && <div className="p-6 text-center text-sm text-muted-foreground">Loading…</div>}
            {!loading && assigned.map((m) => (
              <div key={m.id} className="p-3 flex flex-wrap items-center gap-3">
                <div className="flex-1 min-w-[220px]">
                  <div className="font-semibold text-sm">
                    {m.member_name}
                    <Badge variant="secondary" className="ml-2 font-mono text-[10px]">{m.member_id}</Badge>
                  </div>
                  <div className="text-xs text-muted-foreground">{m.member_email || "—"} • Team {m.team_id}</div>
                  <div className="text-[10px] text-muted-foreground/80">
                    Passcode: <span className="font-mono text-foreground">{m.member_passcode || "—"}</span>
                    {" • "}
                    {certificateMailDate(m)
                      ? <span className="text-primary">mailed {new Date(m.credentials_emailed_at).toLocaleDateString()}</span>
                      : <span>not mailed</span>}
                  </div>
                  <div className="mt-1 flex flex-wrap gap-1.5">
                    <Badge variant="outline" className="text-[10px]">Assigned</Badge>
                    {certificateMailDate(m) && <Badge className="text-[10px]">Mailed</Badge>}
                    {mailFailures[m.member_id] && (
                      <Badge variant="destructive" className="text-[10px]">Failed · {mailFailures[m.member_id]}</Badge>
                    )}
                  </div>
                </div>
                <a href={fileViewUrl(m.certificate_url, `${m.member_id}_certificate.pdf`)} target="_blank" rel="noreferrer"
                  className="text-xs text-primary underline">View certificate</a>
                <Button size="sm" variant="outline" disabled={busyId === m.member_id}
                  onClick={() => regeneratePasscode(m)}>
                  <KeyRound className="w-3 h-3 mr-1" /> New passcode
                </Button>
                <Button size="sm" variant="secondary" disabled={otpStep !== "idle" || !m.member_email}
                  onClick={() => requestMail([m.member_id])}>
                  <Mail className="w-3 h-3 mr-1" /> Mail
                </Button>
              </div>
            ))}
            {!loading && !assigned.length && (
              <div className="p-6 text-center text-sm text-muted-foreground">No certificates assigned yet.</div>
            )}
          </div>
        </TabsContent>

        {/* ============ ASSIGN NEW ============ */}
        <TabsContent value="assign" className="mt-6 max-w-2xl space-y-5">
          <div>
            <Label className="text-xs uppercase tracking-wider text-muted-foreground">1 · Pick a member</Label>
            <div className="relative mt-2">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
              <Input className="pl-9" placeholder="Search member ID, team, name or email"
                value={assignFilter} onChange={(e) => setAssignFilter(e.target.value)} />
            </div>
            <div className="mt-2 border border-primary/20 rounded-lg divide-y divide-primary/10 max-h-64 overflow-y-auto">
              {assignable.map((m) => (
                <button key={m.id} type="button" onClick={() => setSelected(m.member_id)}
                  className={`w-full text-left p-3 text-sm transition-colors ${selected === m.member_id ? "bg-primary/10" : "hover:bg-primary/5"}`}>
                  <span className="font-semibold">{m.member_name}</span>
                  <span className="ml-2 font-mono text-[10px] text-muted-foreground">{m.member_id}</span>
                  <div className="text-xs text-muted-foreground">{m.member_email || "no email"} • Team {m.team_id}
                    {m.certificate_url && <span className="text-primary"> • already has a certificate</span>}
                  </div>
                </button>
              ))}
              {!assignable.length && <div className="p-4 text-sm text-muted-foreground text-center">No matches.</div>}
            </div>
          </div>

          <div>
            <Label className="text-xs uppercase tracking-wider text-muted-foreground">2 · Upload the certificate PDF</Label>
            <Input className="mt-2" type="file" accept="application/pdf"
              onChange={(e) => setFile(e.target.files?.[0] || null)} />
            <p className="mt-1 text-[11px] text-muted-foreground">
              A passcode is created automatically if the member doesn't have one. Mailing is a separate, verified step.
            </p>
          </div>

          <Button className="w-full" disabled={!selectedMember || !file || uploading} onClick={assignCertificate}>
            {uploading ? <Loader2 className="w-4 h-4 mr-2 animate-spin" /> : <Upload className="w-4 h-4 mr-2" />}
            {selectedMember ? `Assign certificate to ${selectedMember.member_id}` : "Select a member to continue"}
          </Button>
        </TabsContent>
      </Tabs>
    </Card>
  );
};

export default CertificateManager;
