import { useEffect, useMemo, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { toast } from "@/hooks/use-toast";
import { Mail, Loader2, Link2, Copy } from "lucide-react";
import { enqueueMail } from "@/lib/mail-queue";
import ManualMailQueue from "./ManualMailQueue";
import OtpCountdown from "./OtpCountdown";
import { useOtpTimer } from "@/hooks/use-otp-timer";

interface Row {
  team_id: string;
  team_name: string;
  team_leader: string | null;
  leader_email: string | null;
  marks: number | null;
  result_token: string | null;
  result_grade: string | null;
  recipients: { name: string; email: string }[];
  total: number;
  criteria: { name: string; max_marks: number; marks: number; round: number }[];
}

/**
 * Mails every team its private result link (results@aarambhathon.in) after a
 * super-admin OTP check. The link opens /results/<token>, which stays sealed
 * until results are published.
 */
const ResultsMailer = () => {
  const [rows, setRows] = useState<Row[]>([]);
  const [rounds, setRounds] = useState<number[]>([]);
  const [round, setRound] = useState<number | "all">("all");
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const timer = useOtpTimer("results-mailer");
  const [step, setStep] = useState<"idle" | "otp">("idle");
  const [otp, setOtp] = useState("");
  const [filter, setFilter] = useState("");
  // Bulk result emails go to the team leader only; other members get theirs from the Member desk by hand.
  const pick = (r: Row) => (r.leader_email ? r.recipients.slice(0, 1) : []);

  const load = async () => {
    setLoading(true);
    const [{ data: teams }, { data: criteria }, { data: evals }, { data: members }] = await Promise.all([
      supabase.from("teams").select("team_id, team_name, team_leader, leader_email, marks, result_token, result_grade" as any),
      supabase.from("evaluation_criteria" as any).select("id, name, max_marks, display_order, round").eq("active", true).order("display_order"),
      supabase.from("team_evaluations" as any).select("team_id, criterion_id, marks"),
      supabase.from("member_credentials").select("team_id, member_name, member_email"),
    ]);
    const crit = (criteria as any[]) || [];
    setRounds(Array.from(new Set(crit.map((c) => Number(c.round || 1)))).sort((a, b) => a - b));
    const byTeam = new Map<string, Map<string, number>>();
    ((evals as any[]) || []).forEach((e) => {
      if (!byTeam.has(e.team_id)) byTeam.set(e.team_id, new Map());
      const marks = byTeam.get(e.team_id);
      if (marks) marks.set(e.criterion_id, Number(e.marks || 0));
    });
    const list: Row[] = ((teams as any[]) || []).map((t) => {
      const m = byTeam.get(t.team_id) || new Map();
      const detail = crit.map((c) => ({ name: c.name, max_marks: Number(c.max_marks || 0), marks: Number(m.get(c.id) || 0), round: Number(c.round || 1) }));
      const sum = detail.reduce((s, c) => s + c.marks, 0);
      const leaderEmail = String(t.leader_email || "").trim().toLowerCase();
      const others = ((members as any[]) || [])
        .filter((member) => member.team_id === t.team_id && member.member_email)
        .map((member) => ({ name: member.member_name, email: String(member.member_email).trim().toLowerCase() }))
        .filter((r, i, arr) => r.email !== leaderEmail && arr.findIndex((x) => x.email === r.email) === i);
      // Leader is always first; extra members only receive results if the coordinator opts in.
      const recipients = leaderEmail ? [{ name: t.team_leader || "Team Leader", email: leaderEmail }, ...others] : others;
      return { ...t, recipients, criteria: detail, total: t.marks != null ? Number(t.marks) : sum } as Row;
    }).filter((t) => t.marks != null || t.criteria.some((c) => c.marks > 0));
    list.sort((a, b) => b.total - a.total);
    setRows(list);
    setLoading(false);
  };

  useEffect(() => { load(); }, []);

  const scoped = useMemo(() => {
    const list = rows.map((r) => {
      const criteria = round === "all" ? r.criteria : r.criteria.filter((c) => c.round === round);
      const total = round === "all" ? r.total : criteria.reduce((s, c) => s + c.marks, 0);
      return { ...r, criteria, total };
    }).filter((r) => r.criteria.length > 0);
    list.sort((a, b) => b.total - a.total);
    return list;
  }, [rows, round]);

  const maxTotal = useMemo(
    () => (scoped[0]?.criteria || []).reduce((s, c) => s + c.max_marks, 0),
    [scoped],
  );

  const roundLabel = round === "all" ? "Overall result" : `Round ${round}`;

  const visible = useMemo(() => {
    const q = filter.trim().toLowerCase();
    if (!q) return scoped;
    return scoped.filter((r) => r.team_id.toLowerCase().includes(q) || (r.team_name || "").toLowerCase().includes(q));
  }, [scoped, filter]);

  const mailable = visible.filter((r) => pick(r).length > 0);
  const recipientCount = mailable.reduce((total, row) => total + pick(row).length, 0);

  const sendOtp = async () => {
    if (timer.resendIn > 0) return;
    const { data: { user } } = await supabase.auth.getUser();
    const mail = user?.email?.toLowerCase() || "";
    setBusy(true);
    const { data, error } = await supabase.functions.invoke("send-email", {
      body: { type: "send_otp", data: { email: mail }, portal: "coordinator" },
    });
    setBusy(false);
    if (data?.code === "otp_cooldown") {
      timer.resume(data);
      setStep("otp");
      return toast({ title: "Code already requested", description: data.error });
    }
    if (error || (data as any)?.error) {
      return toast({ title: "Could not send OTP", description: (data as any)?.error || error?.message, variant: "destructive" });
    }
    setStep("otp");
    timer.start(data);
    toast({ title: "OTP sent", description: `Check ${mail}` });
  };

  const mailAll = async () => {
    setBusy(true);
    try {
      const { data: { user } } = await supabase.auth.getUser();
      const mail = user?.email?.toLowerCase() || "";
      const { data: vr, error: verr } = await supabase.functions.invoke("send-email", {
        body: { type: "verify_otp", data: { email: mail, otp }, portal: "coordinator" },
      });
      if (verr || (vr as any)?.error) throw new Error((vr as any)?.error || verr?.message || "Invalid OTP");

       const { data: tokenResult, error: tokenError } = await supabase.rpc("ensure_result_tokens" as any);
       if (tokenError || (tokenResult as any)?.success === false) throw new Error((tokenResult as any)?.error || tokenError?.message || "Could not prepare result links");
       const { data: refreshedTeams, error: refreshError } = await supabase
         .from("teams")
         .select("team_id, result_token, result_grade" as any)
         .in("team_id", mailable.map((row) => row.team_id));
       if (refreshError) throw refreshError;
       const freshByTeam = new Map(((refreshedTeams as any[]) || []).map((team) => [team.team_id, team]));
       const jobs = mailable.flatMap((row) => {
         const fresh = freshByTeam.get(row.team_id);
         if (!fresh?.result_token) return [];
         return pick(row).map((recipient) => ({ row: { ...row, result_token: fresh.result_token, result_grade: fresh.result_grade }, recipient }));
       });
      const queued = enqueueMail(`results-${round}`, `${roundLabel} emails`, jobs.map(({ row: r, recipient }) => {
         const rank = scoped.findIndex((team) => team.team_id === r.team_id) + 1;
        return {
          id: `result-${round}-${r.team_id}-${r.total}-${recipient.email}`,
          label: recipient.name, email: recipient.email,
          body: {
            type: "team_result",
             to_email: recipient.email,
            data: {
              team_id: r.team_id,
              team_name: r.team_name,
              team_leader: r.team_leader,
               recipient_name: recipient.name,
              total: r.total,
              max_total: maxTotal,
               round: round === "all" ? null : round,
               round_label: roundLabel,
               rank,
               ranked_of: scoped.length,
               grade: r.result_grade,
              criteria: r.criteria,
              result_token: r.result_token,
              result_url: `https://aarambhathon.in/results/${r.result_token}`,
               idempotency_key: `result-${round}-${r.team_id}-${r.total}-${recipient.email}`,
            },
          },
        };
      }));
      setStep("idle"); setOtp("");
       await load();
       toast({ title: "Results queued", description: `${queued} emails ready for the next manual batch` });
    } catch (e: any) {
      toast({ title: "Could not mail results", description: e.message, variant: "destructive" });
    } finally {
      setBusy(false);
    }
  };

  return (
    <Card className="p-6">
      <div className="flex items-center gap-3 mb-2">
        <Mail className="w-6 h-6 text-primary" />
        <h2 className="text-2xl font-bold">Mail results to teams</h2>
      </div>
      <p className="text-sm text-muted-foreground mb-4">
         Only the team leader receives the team's score summary from <span className="font-semibold">results@aarambhathon.in</span> with a
        private “View Detailed Results” link. Publish results first — the link stays locked until then.
      </p>

      <div className="flex flex-wrap items-center gap-2 mb-4">
        <span className="text-xs uppercase tracking-wider text-muted-foreground mr-1">Mail results for</span>
        <Button size="sm" variant={round === "all" ? "hero" : "outline"} onClick={() => { setRound("all"); setStep("idle"); setOtp(""); }}>
          All rounds
        </Button>
        {rounds.map((rd) => (
          <Button key={rd} size="sm" variant={round === rd ? "hero" : "outline"} onClick={() => { setRound(rd); setStep("idle"); setOtp(""); }}>
            Round {rd}
          </Button>
        ))}
      </div>

      <div className="flex flex-wrap items-center gap-3 mb-4">
        <Badge variant="secondary">{scoped.length} evaluated teams</Badge>
         <Badge variant="outline">{recipientCount} team leaders</Badge>
        <span className="text-xs text-muted-foreground">Leaders only · send to other members from the Member desk</span>
        <Badge variant="outline">{roundLabel} • max {maxTotal}</Badge>
      </div>


      {step === "idle" ? (
        <Button variant="hero" disabled={busy || loading || mailable.length === 0} onClick={sendOtp}>
          {busy ? <Loader2 className="w-4 h-4 mr-2 animate-spin" /> : <Mail className="w-4 h-4 mr-2" />}
           {`Mail ${roundLabel.toLowerCase()} to all participants (email verification)`}
        </Button>
      ) : (
        <div className="flex flex-wrap items-center gap-2">
          <Input className="max-w-[180px]" placeholder="6-digit OTP" value={otp}
            onChange={(e) => setOtp(e.target.value.replace(/\D/g, "").slice(0, 6))} />
          <Button variant="hero" disabled={busy || otp.length !== 6 || timer.validFor === 0} onClick={mailAll}>
             {busy ? "Preparing…" : `Verify & queue ${recipientCount}`}
          </Button>
          <Button variant="ghost" onClick={() => { setStep("idle"); setOtp(""); }}>Cancel</Button>
        </div>
      )}
      {step === "otp" && <OtpCountdown validFor={timer.validFor} resendIn={timer.resendIn} onResend={sendOtp} busy={busy} />}
      <div className="mt-4"><ManualMailQueue only={rounds.map(r => `results-${r}`).concat("results-all")} /></div>

      <div className="mt-6">
        <Input placeholder="Search team ID or name…" value={filter} onChange={(e) => setFilter(e.target.value)} className="max-w-sm mb-3" />
        <div className="max-h-72 overflow-auto rounded-lg border border-border/60 divide-y divide-border/50">
          {loading && <div className="p-4 text-sm text-muted-foreground">Loading…</div>}
          {!loading && visible.slice(0, 200).map((r, i) => (
            <div key={r.team_id} className="flex items-center justify-between gap-3 px-4 py-2.5 text-sm">
              <div className="min-w-0">
                <p className="font-medium truncate">#{i + 1} {r.team_name}</p>
                <p className="text-xs text-muted-foreground truncate">{r.team_id} • {r.leader_email || "no leader email"}</p>
              </div>
              <div className="flex items-center gap-2 shrink-0">
                <span className="font-mono text-xs">{r.total}/{maxTotal}</span>
                {r.result_token && (
                  <Button size="sm" variant="ghost" title="Copy private result link"
                    onClick={() => {
                      navigator.clipboard.writeText(`https://aarambhathon.in/results/${r.result_token}`);
                      toast({ title: "Link copied" });
                    }}>
                    <Copy className="w-3.5 h-3.5" />
                  </Button>
                )}
                {r.result_token && (
                  <a href={`/results/${r.result_token}`} target="_blank" rel="noreferrer" className="text-muted-foreground hover:text-primary">
                    <Link2 className="w-3.5 h-3.5" />
                  </a>
                )}
              </div>
            </div>
          ))}
          {!loading && visible.length === 0 && <div className="p-4 text-sm text-muted-foreground">No evaluated teams yet.</div>}
        </div>
      </div>
    </Card>
  );
};

export default ResultsMailer;
