import { useEffect, useMemo, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { toast } from "sonner";
import { useQueryClient } from "@tanstack/react-query";
import { Loader2, Mail, Save, Search, UserCog } from "lucide-react";
import { normalizeMembers, type EditableMember } from "@/lib/team-editor";
import UniversityPicker from "@/components/UniversityPicker";
import type { UniversityChoice } from "@/lib/registration-university";
import { sendParticipantNotice } from '@/lib/participant-notice';

type Cred = { member_id: string; member_name: string; member_email: string | null; member_roll: string | null; team_id: string; member_index: number };
const FIELDS: [keyof EditableMember, string][] = [["name", "Name"], ["email", "Email"], ["phone", "Phone"], ["roll", "Roll no."], ["course", "Course"], ["branch", "Branch"], ["year", "Year"]];
const norm = (s: unknown) => String(s ?? "").toLowerCase();

/** Search any participant by name / roll / email / phone / ID, edit their details and send any email. */
export default function MemberHub() {
  const qc = useQueryClient();
  const [creds, setCreds] = useState<Cred[]>([]);
  const [teams, setTeams] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [q, setQ] = useState("");
  const [sel, setSel] = useState<string | null>(null);
  const [draft, setDraft] = useState<EditableMember | null>(null);
  const [busy, setBusy] = useState<string | null>(null);
  const [meal, setMeal] = useState("Lunch");
  const [scope, setScope] = useState<"member" | "team">("member");

  const load = async () => {
    setLoading(true);
    const [c, t] = await Promise.all([
      supabase.from("member_credentials").select("member_id, member_name, member_email, member_roll, team_id, member_index").order("team_id").order("member_index").limit(5000),
      supabase.from("teams").select("*").limit(3000),
    ]);
    setCreds((c.data as any) || []); setTeams((t.data as any) || []); setLoading(false);
  };
  useEffect(() => { load(); }, []);

  const teamOf = (id: string) => teams.find((t) => t.team_id === id);
  /** Team members with stable identities filled in from credentials. */
  const membersOf = (team: any): EditableMember[] => {
    const list: EditableMember[] = Array.isArray(team?.member_details) && team.member_details.length
      ? team.member_details.map((m: any, i: number) => ({ ...m, name: m.name || "", role: m.role || (i === 0 ? "leader" : "member") }))
      : (team?.team_members || []).map((n: string, i: number) => ({ name: n, role: i === 0 ? "leader" : "member" }));
    return list.map((m, i) => ({ ...m, member_id: m.member_id || creds.find((c) => c.team_id === team.team_id && c.member_index === i + 1)?.member_id }));
  };

  const results = useMemo(() => {
    const words = norm(q).split(/\s+/).filter(Boolean);
    if (!words.length) return [];
    return creds.filter((c) => {
      const t = teamOf(c.team_id);
      const d = membersOf(t).find((m) => m.member_id === c.member_id) || {};
      const hay = norm([c.member_id, c.member_name, c.member_email, c.member_roll, c.team_id, t?.team_name, (d as any).phone, (d as any).roll, (d as any).email, (d as any).university_name].join(" "));
      return words.every((w) => hay.includes(w));
    }).slice(0, 30);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [q, creds, teams]);

  const selCred = creds.find((c) => c.member_id === sel) || null;
  const [history, setHistory] = useState<{ kind: string; at: string; status: string; subject?: string | null }[]>([]);
  const loadHistory = async (email?: string | null, memberId?: string) => {
    if (!email) return setHistory([]);
    const [a, c, f] = await Promise.all([
      supabase.from("email_audit").select("template, status, subject, created_at").ilike("recipient", email).order("created_at", { ascending: false }).limit(60),
      supabase.from("email_campaign_recipients").select("status, subject, sent_at, updated_at").ilike("email", email).order("updated_at", { ascending: false }).limit(30),
      memberId ? supabase.from("food_coupons").select("meal, emailed_at").eq("member_id", memberId).not("emailed_at", "is", null) : Promise.resolve({ data: [] as any[] }),
    ]);
    const rows = [
      ...((a.data as any[]) || []).map((r) => ({ kind: r.template, at: r.created_at, status: r.status, subject: r.subject })),
      ...((c.data as any[]) || []).map((r) => ({ kind: "campaign", at: r.sent_at || r.updated_at, status: r.status, subject: r.subject })),
      ...((f.data as any[]) || []).map((r) => ({ kind: "food_coupon", at: r.emailed_at, status: "sent", subject: `Food QR — ${r.meal}` })),
    ].sort((x, y) => +new Date(y.at) - +new Date(x.at));
    setHistory(rows);
  };
  useEffect(() => { loadHistory(selCred?.member_email, selCred?.member_id); }, [sel, selCred?.member_email]);
  const lastOf = (kinds: string[]) => history.find((h) => kinds.includes(h.kind) && h.status !== "failed");
  const selTeam = selCred ? teamOf(selCred.team_id) : null;
  const pick = (c: Cred) => {
    const t = teamOf(c.team_id);
    setSel(c.member_id);
    setDraft({ ...(membersOf(t).find((m) => m.member_id === c.member_id) || { name: c.member_name, email: c.member_email || "", roll: c.member_roll || "" }) });
  };

  const save = async () => {
    if (!draft || !selTeam) return;
    setBusy("save");
    try {
      const all = membersOf(selTeam).map((m) => (m.member_id === draft.member_id ? { ...m, ...draft } : m));
      if (!all.some((m) => m.member_id === draft.member_id)) throw new Error("Member not found in team — reload and try again");
      const t = selTeam;
      const details = { team_name: t.team_name, team_logo_url: t.team_logo_url || "", winner_photo_url: t.winner_photo_url || "", is_finalist: !!t.is_finalist, is_winner: !!t.is_winner, winner_rank: t.winner_rank ?? "", result_grade: t.result_grade || "", room_number: t.room_number || "", payment_transaction_id: t.payment_transaction_id || "", payment_note: t.payment_note || "", payment_amount: String(t.payment_amount ?? 0), payment_status: t.payment_status || "pending" };
      const { data, error } = await supabase.rpc("coordinator_update_team", { _id: t.id, _expected_updated_at: t.updated_at, _details: details as any, _members: normalizeMembers(all) as any });
      if (error) throw error;
      if (!(data as any)?.saved) throw new Error("Could not save");
      ["Participants", "Finalists", "winners"].forEach((k) => qc.invalidateQueries({ queryKey: [k] }));
      toast.success("Member details updated everywhere");
      await load();
    } catch (e: any) { toast.error(e?.message || "Save failed"); } finally { setBusy(null); }
  };

  /** Recipients: this member only, or every member of the team with an email. */
  const recipients = (): Cred[] => {
    if (!selCred) return [];
    const list = scope === "member" ? [selCred] : creds.filter((c) => c.team_id === selCred.team_id);
    return list.filter((c) => c.member_email);
  };
  const invoke = async (body: any) => {
    const { data, error } = await supabase.functions.invoke("send-email", { body });
    const err = error?.message || (data as any)?.error;
    if (err) throw new Error(err);
    return data;
  };
  const send = async (kind: string) => {
    if (!selCred || !selTeam) return;
    const list = recipients();
    if (!list.length) return toast.error("No email on file — add one and save first");
    setBusy(kind);
    try {
      if (kind === "attendance") {
        for (const m of list) await invoke({ type: "member_attendance_qr", to_email: m.member_email, to_name: m.member_name, data: { member_id: m.member_id, member_name: m.member_name, member_email: m.member_email, team_id: m.team_id, team_name: selTeam.team_name, qr_value: m.member_id } });
      } else if (kind === "food") {
        if (!meal.trim()) throw new Error("Enter a meal name");
        if (list.length !== 1) throw new Error('Food coupons are sent individually. Choose This member.');
        await sendParticipantNotice('food', list[0].member_id, { meal: meal.trim(), resend: true });
      } else if (kind === "ppt") {
        const { data: w } = await supabase.rpc("submission_window" as any);
        for (const m of list) await invoke({ type: "submission_reminder", to_email: m.member_email, to_name: m.member_name, data: { team_id: selTeam.team_id, team_name: selTeam.team_name, team_leader: m.member_name, deadline: (w as any)?.deadline || null } });
      } else if (kind === "result") {
        if (!selTeam.result_token) await supabase.rpc("ensure_result_tokens" as any);
        const { data: fresh } = await supabase.from("teams").select("result_token, result_grade, marks").eq("team_id", selTeam.team_id).maybeSingle();
        const [{ data: crit }, { data: evals }] = await Promise.all([
          supabase.from("evaluation_criteria").select("id, name, max_marks, round, display_order").eq("active", true).order("display_order"),
          supabase.from("team_evaluations").select("criterion_id, marks").eq("team_id", selTeam.team_id),
        ]);
        const byC = new Map(((evals as any[]) || []).map((e) => [e.criterion_id, Number(e.marks || 0)]));
        const criteria = ((crit as any[]) || []).map((c) => ({ name: c.name, max_marks: Number(c.max_marks || 0), marks: byC.get(c.id) || 0, round: Number(c.round || 1) }));
        const total = (fresh as any)?.marks ?? criteria.reduce((s, c) => s + c.marks, 0);
        const max_total = criteria.reduce((s, c) => s + c.max_marks, 0);
        const token = (fresh as any)?.result_token;
        if (!token) throw new Error("Result link not ready yet");
        const leaderEmail = String(selTeam.leader_email || "").trim().toLowerCase();
        if (!leaderEmail) throw new Error("This team has no leader email saved");
        for (const m of [{ member_email: leaderEmail, member_name: selTeam.team_leader || "Team Leader", member_id: "leader" }]) await invoke({ type: "team_result", to_email: m.member_email, data: { team_id: selTeam.team_id, team_name: selTeam.team_name, team_leader: selTeam.team_leader, recipient_name: m.member_name, total, max_total, criteria, grade: (fresh as any)?.result_grade, result_token: token, result_url: `https://aarambhathon.in/results/${token}`, idempotency_key: `manual-result-${selTeam.team_id}-${m.member_id}-${Date.now()}` } });
      }
      setTimeout(() => loadHistory(selCred.member_email, selCred.member_id), 1500);
      toast.success(kind === "food" ? "Food coupon email accepted" : `Sent to ${list.length} ${list.length === 1 ? "person" : "people"}`);
    } catch (e: any) { toast.error(e?.message || "Could not send"); } finally { setBusy(null); }
  };

  return (
    <Card className="coordinator-card space-y-4 p-4 sm:p-6">
      <div>
        <h3 className="flex items-center gap-2 text-lg font-bold"><UserCog className="h-5 w-5 text-primary" /> Member desk</h3>
        <p className="text-sm text-muted-foreground">Find anyone by name, roll number, email, phone, personal ID or team. Edit their details and send any email.</p>
      </div>
      <div className="relative">
        <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
        <Input className="pl-9" placeholder="Search name, roll, email, phone, ID…" value={q} onChange={(e) => setQ(e.target.value)} />
      </div>
      {loading ? <Loader2 className="mx-auto h-5 w-5 animate-spin" /> : q && (
        <div className="max-h-64 space-y-1 overflow-y-auto">
          {results.length === 0 && <p className="text-sm text-muted-foreground">No match.</p>}
          {results.map((c) => (
            <button key={c.member_id} onClick={() => pick(c)} className={`flex w-full items-center justify-between gap-2 rounded-lg border px-3 py-2 text-left text-sm hover:bg-primary/5 ${sel === c.member_id ? "border-primary/40 bg-primary/5" : "border-border/40"}`}>
              <span className="min-w-0"><b>{c.member_name}</b> <span className="text-muted-foreground">· {c.member_roll || "no roll"} · {c.member_email || "no email"}</span></span>
              <Badge variant="outline" className="shrink-0">{c.team_id}</Badge>
            </button>
          ))}
        </div>
      )}

      {draft && selCred && selTeam && (
        <div className="space-y-4 rounded-xl border border-primary/20 p-4">
          <div className="flex flex-wrap items-center gap-2">
            <b>{selCred.member_name}</b><Badge variant="outline">{selCred.member_id}</Badge>
            <span className="text-sm text-muted-foreground">{selTeam.team_name} ({selTeam.team_id}) · {draft.role === "leader" ? "Leader" : "Member"}</span>
          </div>
          <div className="grid gap-2 sm:grid-cols-2">
            {FIELDS.map(([k, label]) => (
              <label key={k as string} className="text-xs text-muted-foreground">{label}
                <Input value={String(draft[k] ?? "")} onChange={(e) => setDraft({ ...draft, [k]: k === "phone" ? e.target.value.replace(/\D/g, "").slice(0, 10) : e.target.value })} />
              </label>
            ))}
          </div>
          <UniversityPicker
            label="University"
            choice={(draft.university_choice as UniversityChoice) || ("" as any)}
            name={String(draft.university_name || "")}
            onChoice={(v) => setDraft({ ...draft, university_choice: v })}
            onName={(v) => setDraft({ ...draft, university_name: v })}
          />
          <Button onClick={save} disabled={busy === "save"}>{busy === "save" ? <Loader2 className="mr-1 h-4 w-4 animate-spin" /> : <Save className="mr-1 h-4 w-4" />} Save details</Button>

          <div className="space-y-2 border-t border-border/40 pt-3">
            <div className="flex flex-wrap items-center gap-2 text-sm">
              <Mail className="h-4 w-4 text-primary" /> Send to:
              <Button size="sm" variant={scope === "member" ? "default" : "outline"} onClick={() => setScope("member")}>This member</Button>
              <Button size="sm" variant={scope === "team" ? "default" : "outline"} onClick={() => setScope("team")}>Whole team</Button>
            </div>
            <div className="flex flex-wrap gap-2">
              <Button size="sm" variant="outline" disabled={!!busy} onClick={() => send("attendance")}>{busy === "attendance" && <Loader2 className="mr-1 h-4 w-4 animate-spin" />}Attendance QR</Button>
              <span className="flex items-center gap-1"><Input className="h-9 w-28" value={meal} onChange={(e) => setMeal(e.target.value)} placeholder="Meal" />
                <Button size="sm" variant="outline" disabled={!!busy} onClick={() => send("food")}>{busy === "food" && <Loader2 className="mr-1 h-4 w-4 animate-spin" />}Food QR</Button></span>
              <Button size="sm" variant="outline" disabled={!!busy} onClick={() => send("ppt")}>{busy === "ppt" && <Loader2 className="mr-1 h-4 w-4 animate-spin" />}PPT deadline reminder</Button>
              <Button size="sm" variant="outline" disabled={!!busy} onClick={() => send("result")}>{busy === "result" && <Loader2 className="mr-1 h-4 w-4 animate-spin" />}Result</Button>
            </div>
            <div className="grid gap-1 rounded-lg border border-border/40 p-2 text-xs sm:grid-cols-2">
              {([["Attendance QR", ["member_attendance_qr"]], ["Food QR", ["food_coupon", "food_coupons_send", "food_coupon_email"]], ["PPT reminder", ["submission_reminder"]], ["Result", ["team_result"]]] as const).map(([label, kinds]) => {
                const h = lastOf(kinds as unknown as string[]);
                return <p key={label}><b>{label}:</b> {h ? <span className="text-secondary">last sent {new Date(h.at).toLocaleString("en-IN", { day: "2-digit", month: "short", hour: "2-digit", minute: "2-digit" })}</span> : <span className="text-muted-foreground">never sent</span>}</p>;
              })}
            </div>
            {history.length > 0 && (
              <details className="text-xs">
                <summary className="cursor-pointer text-muted-foreground">All emails to {selCred.member_email} ({history.length})</summary>
                <ul className="mt-1 max-h-48 space-y-1 overflow-y-auto">
                  {history.map((h, i) => (
                    <li key={i} className="flex justify-between gap-2 border-b border-border/30 py-1">
                      <span className="truncate">{h.subject || h.kind.replace(/_/g, " ")}</span>
                      <span className={h.status === "failed" ? "text-destructive" : "text-muted-foreground"}>{h.status} · {new Date(h.at).toLocaleString("en-IN", { day: "2-digit", month: "short", hour: "2-digit", minute: "2-digit" })}</span>
                    </li>
                  ))}
                </ul>
              </details>
            )}
            <p className="text-xs text-muted-foreground">Bulk result emails go to team leaders only; use this to send a result to anyone else by hand.</p>
          </div>
        </div>
      )}
    </Card>
  );
}
