import { confirmDialog, promptDialog } from "@/lib/dialogs";
import { csvCell } from "@/lib/csv-safe";
import { useEffect, useMemo, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { toast } from "sonner";
import { useFeatureFlags } from "@/hooks/use-feature-flags";
import {
  Rocket, SlidersHorizontal, Trophy, Scale, AlertTriangle, Map, Timer, KeyRound, ClipboardList, BarChart3,
  RefreshCw, Download, Check, Trash2, Plus, Shuffle, Lock,
} from "lucide-react";

const db = supabase as any;
const TOOLS = [
  { key: "tool_command_center", label: "Command Center", icon: Rocket },
  { key: "tool_event_control", label: "Event Control", icon: SlidersHorizontal },
  { key: "tool_shortlisting", label: "Shortlisting", icon: Trophy },
  { key: "tool_judging", label: "Judging", icon: Scale },
  { key: "tool_risk", label: "Risk Center", icon: AlertTriangle },
  { key: "tool_room_map", label: "Room Map", icon: Map },
  { key: "tool_timeline", label: "Timeline", icon: Timer },
  { key: "tool_override", label: "Override", icon: KeyRound },
  { key: "tool_audit", label: "Audit", icon: ClipboardList },
  { key: "tool_intelligence", label: "Intelligence", icon: BarChart3 },
];

const csv = (name: string, rows: any[]) => {
  if (!rows.length) return toast.info("Nothing to export");
  const keys = Object.keys(rows[0]);
  const esc = csvCell;
  const blob = new Blob([[keys.join(","), ...rows.map((r) => keys.map((k) => esc(typeof r[k] === "object" ? JSON.stringify(r[k]) : r[k])).join(","))].join("\n")], { type: "text/csv" });
  const a = document.createElement("a"); a.href = URL.createObjectURL(blob); a.download = `${name}.csv`; a.click();
};

const logDecision = async (action: string, target: string, reason: string, meta: any = {}) => {
  const { data: { user } } = await supabase.auth.getUser();
  await db.from("admin_decisions").insert({ actor: user?.email, action, target, reason, meta });
};

const rpcOk = async (fn: string, args?: any) => {
  const { data, error } = await db.rpc(fn, args);
  if (error || data?.success === false) { toast.error(data?.error || error?.message || "Action failed"); return null; }
  return data;
};

const CoordinatorTools = ({ isSuper }: { isSuper: boolean }) => {
  const { isOn } = useFeatureFlags();
  const visible = TOOLS.filter((t) => isOn(t.key));
  const [tab, setTab] = useState(visible[0]?.key || "");
  const [d, setD] = useState<any>({ teams: [], subs: [], att: [], evals: [], crit: [], assigns: [], rooms: [], codes: [], tasks: [], notes: [], decisions: [], audit: [], window: null });
  const [loading, setLoading] = useState(false);

  const load = async () => {
    setLoading(true);
    const q = (t: string, sel = "*") => db.from(t).select(sel).limit(5000);
    const [teams, subs, att, evals, crit, assigns, rooms, codes, tasks, notes, decisions, audit, win] = await Promise.all([
      q("teams", "team_id, team_name, team_leader, marks, room_number, is_finalist, is_winner, winner_rank, payment_transaction_id, leader_roll, created_at"),
      q("team_submissions", "team_id, status, uploaded_at, file_sha256, file_size"),
      q("attendance_records", "team_id, member_id, is_present, room, marked_at"),
      q("team_evaluations", "team_id, criterion_id, marks, evaluated_by, updated_at"),
      db.from("evaluation_criteria").select("*").order("display_order"),
      q("presentation_assignments"),
      db.from("attendance_rooms").select("*").order("name"),
      isSuper ? db.from("submission_codes").select("*").order("code") : Promise.resolve({ data: [] }),
      db.from("event_tasks").select("*").order("due_at", { ascending: true, nullsFirst: false }),
      db.from("coordinator_notes").select("*").order("created_at", { ascending: false }).limit(50),
      db.from("admin_decisions").select("*").order("created_at", { ascending: false }).limit(200),
      db.from("staff_audit").select("*").order("created_at", { ascending: false }).limit(200),
      db.rpc("submission_window"),
    ]);
    setD({
      teams: teams.data || [], subs: subs.data || [], att: att.data || [], evals: evals.data || [], crit: crit.data || [],
      assigns: assigns.data || [], rooms: rooms.data || [], codes: codes.data || [], tasks: tasks.data || [],
      notes: notes.data || [], decisions: decisions.data || [], audit: audit.data || [], window: win.data,
    });
    setLoading(false);
  };
  useEffect(() => { load(); }, []);
  useEffect(() => { if (!visible.some((v) => v.key === tab) && visible[0]) setTab(visible[0].key); }, [visible.length]);

  const subTeams = useMemo(() => new Set(d.subs.filter((s: any) => s.status !== "failed").map((s: any) => s.team_id)), [d.subs]);
  const presentTeams = useMemo(() => new Set(d.att.filter((a: any) => a.is_present).map((a: any) => a.team_id)), [d.att]);
  const evaluatedTeams = useMemo(() => new Set(d.evals.map((e: any) => e.team_id)), [d.evals]);

  if (!visible.length) return <Card className="p-8 text-center text-muted-foreground">All tools are switched off. Turn them on in Features.</Card>;

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center gap-2">
        {visible.map((t) => {
          const Icon = t.icon;
          return <Button key={t.key} size="sm" variant={tab === t.key ? "default" : "outline"} onClick={() => setTab(t.key)}><Icon className="mr-1.5 h-4 w-4" />{t.label}</Button>;
        })}
        <Button size="sm" variant="ghost" onClick={load} disabled={loading}><RefreshCw className={`mr-1 h-4 w-4 ${loading ? "animate-spin" : ""}`} />Refresh</Button>
      </div>
      {tab === "tool_command_center" && <CommandCenter d={d} subTeams={subTeams} presentTeams={presentTeams} evaluatedTeams={evaluatedTeams} reload={load} />}
      {tab === "tool_event_control" && <EventControl d={d} reload={load} />}
      {tab === "tool_shortlisting" && <Shortlisting d={d} reload={load} />}
      {tab === "tool_judging" && <Judging d={d} isSuper={isSuper} reload={load} />}
      {tab === "tool_risk" && <Risk d={d} subTeams={subTeams} />}
      {tab === "tool_room_map" && <RoomMap d={d} presentTeams={presentTeams} reload={load} />}
      {tab === "tool_timeline" && <Timeline d={d} reload={load} />}
      {tab === "tool_override" && <Override d={d} isSuper={isSuper} reload={load} />}
      {tab === "tool_audit" && <Audit d={d} />}
      {tab === "tool_intelligence" && <Intelligence d={d} subTeams={subTeams} presentTeams={presentTeams} evaluatedTeams={evaluatedTeams} />}
    </div>
  );
};

/* ---------- Command Center: search + quick actions + notes ---------- */
const CommandCenter = ({ d, subTeams, presentTeams, evaluatedTeams, reload }: any) => {
  const [q, setQ] = useState("");
  const [note, setNote] = useState("");
  const hits = q.trim() ? d.teams.filter((t: any) => `${t.team_id} ${t.team_name} ${t.team_leader}`.toLowerCase().includes(q.toLowerCase())).slice(0, 10) : [];
  const alerts = [
    d.teams.length - subTeams.size > 0 && `${d.teams.length - subTeams.size} teams have not submitted`,
    d.teams.filter((t: any) => !t.room_number).length > 0 && `${d.teams.filter((t: any) => !t.room_number).length} teams have no room`,
    subTeams.size - evaluatedTeams.size > 0 && `${Math.max(0, subTeams.size - evaluatedTeams.size)} submissions not yet evaluated`,
  ].filter(Boolean);
  const toggleFinalist = async (t: any) => {
    const { error } = await db.from("teams").update({ is_finalist: !t.is_finalist }).eq("team_id", t.team_id);
    if (error) return toast.error(error.message);
    await logDecision(t.is_finalist ? "unmark_finalist" : "mark_finalist", t.team_id, "Quick action from Command Center");
    toast.success("Updated"); reload();
  };
  const addNote = async () => {
    if (!note.trim()) return;
    const { data: { user } } = await supabase.auth.getUser();
    const { error } = await db.from("coordinator_notes").insert({ body: note.trim(), author: user?.email });
    if (error) return toast.error(error.message);
    setNote(""); reload();
  };
  return (
    <div className="grid gap-4 lg:grid-cols-2">
      <Card className="p-5 space-y-3">
        <h3 className="font-bold">Find a team & act</h3>
        <Input placeholder="Team ID, name or leader…" value={q} onChange={(e) => setQ(e.target.value)} />
        {hits.map((t: any) => (
          <div key={t.team_id} className="flex items-center justify-between rounded-lg border p-3 text-sm">
            <div><p className="font-mono text-xs text-primary">{t.team_id}</p><p className="font-medium">{t.team_name}</p>
              <p className="text-xs text-muted-foreground">{subTeams.has(t.team_id) ? "Submitted" : "No submission"} • {presentTeams.has(t.team_id) ? "Present" : "Absent"} • Room {t.room_number || "—"}</p></div>
            <Button size="sm" variant={t.is_finalist ? "default" : "outline"} onClick={() => toggleFinalist(t)}>{t.is_finalist ? "Finalist ✓" : "Make finalist"}</Button>
          </div>
        ))}
        <div className="pt-2 space-y-1">
          <p className="text-xs uppercase tracking-wider text-muted-foreground">Live alerts</p>
          {alerts.length ? alerts.map((a: any) => <p key={a} className="text-sm text-accent flex gap-2"><AlertTriangle className="h-4 w-4" />{a}</p>) : <p className="text-sm text-muted-foreground">All clear.</p>}
        </div>
      </Card>
      <Card className="p-5 space-y-3">
        <h3 className="font-bold">Coordinator handover board</h3>
        <div className="flex gap-2"><Input placeholder="Write a note for the team…" value={note} onChange={(e) => setNote(e.target.value)} onKeyDown={(e) => e.key === "Enter" && addNote()} /><Button onClick={addNote}><Plus className="h-4 w-4" /></Button></div>
        <div className="max-h-80 space-y-2 overflow-y-auto">
          {d.notes.map((n: any) => (
            <div key={n.id} className="flex items-start justify-between gap-2 rounded-lg border p-3 text-sm">
              <div><p>{n.body}</p><p className="text-xs text-muted-foreground">{n.author} • {new Date(n.created_at).toLocaleString("en-IN")}</p></div>
              <Button size="icon" variant="ghost" onClick={async () => { await db.from("coordinator_notes").delete().eq("id", n.id); reload(); }}><Trash2 className="h-4 w-4" /></Button>
            </div>
          ))}
        </div>
      </Card>
    </div>
  );
};

/* ---------- Event Control ---------- */
const EventControl = ({ d, reload }: any) => {
  const [flags, setFlags] = useState<any>({});
  const [deadline, setDeadline] = useState("");
  const loadFlags = async () => {
    const [r, rounds] = await Promise.all([db.rpc("results_released"), db.rpc("released_rounds")]);
    setFlags({ results: !!r.data, rounds: rounds.data });
  };
  useEffect(() => { loadFlags(); }, []);
  const win = d.window || {};
  const roundNums = Array.from(new Set(d.crit.map((c: any) => Number(c.round || 1)))).sort() as number[];
  const releasedRounds: number[] = Array.isArray(flags.rounds) ? flags.rounds : (flags.rounds?.rounds || []);
  const act = async (fn: string, args: any, label: string) => {
    if (await rpcOk(fn, args)) { await logDecision(fn, label, "Event Control Panel", args); toast.success(label); reload(); loadFlags(); }
  };
  return (
    <div className="grid gap-4 md:grid-cols-2">
      <Card className="p-5 space-y-3">
        <h3 className="font-bold">Registration</h3>
        <div className="flex gap-2">
          <Button onClick={() => act("set_registration_open", { _open: true, _message: null }, "Registration opened")}>Open</Button>
          <Button variant="outline" onClick={() => act("set_registration_open", { _open: false, _message: "Registrations are closed." }, "Registration closed")}>Close</Button>
        </div>
      </Card>
      <Card className="p-5 space-y-3">
        <h3 className="font-bold">Submissions <span className="text-xs font-normal text-muted-foreground">({win.open ? "open" : "closed"}{win.deadline ? ` • until ${new Date(win.deadline).toLocaleString("en-IN")}` : ""})</span></h3>
        <Input type="datetime-local" value={deadline} onChange={(e) => setDeadline(e.target.value)} />
        <div className="flex flex-wrap gap-2">
          <Button onClick={() => act("set_submission_window", { _open: true, _deadline: deadline ? new Date(deadline).toISOString() : win.deadline ?? null, _message: null }, "Submissions opened")}>Open / set deadline</Button>
          <Button variant="outline" onClick={() => act("set_submission_window", { _open: true, _deadline: new Date(Date.now() + 15 * 60000).toISOString(), _message: null }, "Extended 15 min")}>+15 min</Button>
          <Button variant="outline" onClick={() => act("set_submission_window", { _open: false, _deadline: win.deadline ?? null, _message: "Submissions are closed." }, "Submissions closed")}>Close</Button>
        </div>
      </Card>
      <Card className="p-5 space-y-3">
        <h3 className="font-bold">Rounds</h3>
        {roundNums.map((r) => (
          <div key={r} className="flex items-center justify-between text-sm">
            <span>Round {r} — {releasedRounds.includes(r) ? "released" : "hidden"}</span>
            <Button size="sm" variant="outline" onClick={() => act("set_round_released", { _round: r, _released: !releasedRounds.includes(r) }, `Round ${r} ${releasedRounds.includes(r) ? "hidden" : "released"}`)}>{releasedRounds.includes(r) ? "Hide" : "Release"}</Button>
          </div>
        ))}
        {!roundNums.length && <p className="text-sm text-muted-foreground">No criteria yet.</p>}
      </Card>
      <Card className="p-5 space-y-3">
        <h3 className="font-bold">Results — {flags.results ? "LIVE" : "hidden"}</h3>
        <Button onClick={() => act("set_results_released", { _released: !flags.results }, flags.results ? "Results hidden" : "Results published")}>{flags.results ? "Hide results" : "Publish results"}</Button>
      </Card>
    </div>
  );
};

/* ---------- Shortlisting ---------- */
const Shortlisting = ({ d, reload }: any) => {
  const [n, setN] = useState(10);
  const [minMarks, setMinMarks] = useState(0);
  const totals = useMemo(() => {
    const m: Record<string, number> = {};
    d.evals.forEach((e: any) => { m[e.team_id] = (m[e.team_id] || 0) + Number(e.marks || 0); });
    return d.teams.map((t: any) => ({ ...t, total: m[t.team_id] ?? 0 })).filter((t: any) => t.total >= minMarks).sort((a: any, b: any) => b.total - a.total);
  }, [d, minMarks]);
  const picks = totals.slice(0, n);
  const ties = picks.length && totals[n] && totals[n].total === picks[picks.length - 1].total;
  const apply = async (winners: boolean) => {
    if (!await confirmDialog(winners ? "Set ranks 1–3 for the top three?" : `Mark these ${picks.length} teams as finalists (others unmarked)?`)) return;
    if (winners) {
      for (let i = 0; i < Math.min(3, picks.length); i++) await db.from("teams").update({ is_winner: true, winner_rank: i + 1 }).eq("team_id", picks[i].team_id);
    } else {
      await db.from("teams").update({ is_finalist: false }).neq("team_id", "");
      const { error } = await db.from("teams").update({ is_finalist: true }).in("team_id", picks.map((p: any) => p.team_id));
      if (error) return toast.error(error.message);
    }
    await logDecision(winners ? "set_winners" : "set_finalists", picks.map((p: any) => p.team_id).join(","), "Shortlisting engine", { n, minMarks });
    toast.success("Applied"); reload();
  };
  return (
    <Card className="p-5 space-y-4">
      <div className="flex flex-wrap items-end gap-3">
        <label className="text-sm">Top N<Input type="number" value={n} onChange={(e) => setN(Math.max(1, +e.target.value))} className="w-24" /></label>
        <label className="text-sm">Min marks<Input type="number" value={minMarks} onChange={(e) => setMinMarks(+e.target.value)} className="w-24" /></label>
        <Button onClick={() => apply(false)} disabled={!picks.length}><Check className="mr-1 h-4 w-4" />Apply as finalists</Button>
        <Button variant="outline" onClick={() => apply(true)} disabled={picks.length < 1}><Trophy className="mr-1 h-4 w-4" />Set top 3 as winners</Button>
        <Button variant="ghost" onClick={() => csv("shortlist", picks.map((p: any, i: number) => ({ rank: i + 1, team_id: p.team_id, team_name: p.team_name, total: p.total })))}><Download className="mr-1 h-4 w-4" />CSV</Button>
      </div>
      {ties ? <p className="text-sm text-accent">Tie at the cut-off ({picks[picks.length - 1].total} marks) — review before applying.</p> : null}
      <div className="max-h-96 overflow-y-auto rounded-lg border text-sm">
        {picks.map((p: any, i: number) => <div key={p.team_id} className="flex justify-between border-b p-2"><span><b className="mr-2 text-primary">#{i + 1}</b>{p.team_id} — {p.team_name}</span><span className="font-bold">{p.total}</span></div>)}
      </div>
    </Card>
  );
};

/* ---------- Judging ---------- */
const Judging = ({ d, isSuper, reload }: any) => {
  const [emails, setEmails] = useState("");
  const load: Record<string, { total: number; done: number }> = {};
  const evaluated = new Set(d.evals.map((e: any) => e.team_id));
  d.assigns.forEach((a: any) => { const k = a.manager_email.toLowerCase(); load[k] = load[k] || { total: 0, done: 0 }; load[k].total++; if (evaluated.has(a.team_id)) load[k].done++; });
  const autoAssign = async () => {
    const list = emails.split(/[\s,]+/).map((e) => e.trim().toLowerCase()).filter(Boolean);
    if (!list.length) return toast.error("Enter evaluator emails");
    const assigned = new Set(d.assigns.map((a: any) => a.team_id));
    const pending = d.teams.filter((t: any) => !assigned.has(t.team_id)).sort(() => Math.random() - 0.5);
    if (!pending.length) return toast.info("Every team is already assigned");
    const rows = pending.map((t: any, i: number) => ({ team_id: t.team_id, manager_email: list[i % list.length] }));
    const { error } = await db.from("presentation_assignments").insert(rows);
    if (error) return toast.error(error.message);
    await db.rpc("ensure_submission_codes");
    await logDecision("auto_assign_evaluators", `${rows.length} teams`, "Round-robin blind split", { evaluators: list });
    toast.success(`Assigned ${rows.length} teams`); reload();
  };
  return (
    <div className="grid gap-4 lg:grid-cols-2">
      <Card className="p-5 space-y-3">
        <h3 className="font-bold">Evaluator workload</h3>
        {Object.entries(load).map(([e, v]) => (
          <div key={e} className="space-y-1 text-sm">
            <div className="flex justify-between"><span>{e}</span><span>{v.done}/{v.total}</span></div>
            <div className="h-2 rounded bg-muted"><div className="h-2 rounded bg-primary" style={{ width: `${v.total ? (v.done / v.total) * 100 : 0}%` }} /></div>
          </div>
        ))}
        {!Object.keys(load).length && <p className="text-sm text-muted-foreground">No assignments yet.</p>}
      </Card>
      <Card className="p-5 space-y-3">
        <h3 className="font-bold">Auto-assign unassigned teams</h3>
        <Textarea placeholder="evaluator1@…, evaluator2@…" value={emails} onChange={(e) => setEmails(e.target.value)} />
        <Button onClick={autoAssign}><Shuffle className="mr-1 h-4 w-4" />Split randomly</Button>
      </Card>
      {isSuper && <BlindCodes d={d} reload={reload} />}
    </div>
  );
};

const BlindCodes = ({ d, reload }: any) => {
  const [q, setQ] = useState("");
  const name = (id: string) => d.teams.find((t: any) => t.team_id === id)?.team_name || "";
  const rows = d.codes.filter((c: any) => !q || `${c.code} ${c.team_id} ${name(c.team_id)}`.toLowerCase().includes(q.toLowerCase()));
  return (
    <Card className="p-5 space-y-3 lg:col-span-2">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h3 className="font-bold flex items-center gap-2"><Lock className="h-4 w-4 text-primary" />Blind code decoder (super admin only)</h3>
        <div className="flex gap-2">
          <Button size="sm" variant="outline" onClick={async () => { if (await rpcOk("ensure_submission_codes")) { toast.success("Codes generated"); reload(); } }}>Generate missing</Button>
          <Button size="sm" variant="outline" onClick={async () => { if (await confirmDialog("Regenerate all codes? Evaluators will see new codes.") && await rpcOk("regenerate_submission_codes")) { await logDecision("regenerate_codes", "all", "Manual regeneration"); toast.success("Regenerated"); reload(); } }}>Regenerate all</Button>
          <Button size="sm" variant="ghost" onClick={() => csv("blind-codes", d.codes.map((c: any) => ({ code: c.code, team_id: c.team_id, team_name: name(c.team_id) })))}><Download className="h-4 w-4" /></Button>
        </div>
      </div>
      <Input placeholder="Search code or team…" value={q} onChange={(e) => setQ(e.target.value)} className="max-w-sm" />
      <div className="grid max-h-80 gap-1 overflow-y-auto text-sm sm:grid-cols-2">
        {rows.map((c: any) => <div key={c.code} className="flex justify-between rounded border p-2"><span className="font-mono text-primary">{c.code}</span><span>{c.team_id} — {name(c.team_id)}</span></div>)}
      </div>
    </Card>
  );
};

/* ---------- Risk ---------- */
const Risk = ({ d, subTeams }: any) => {
  const flags: { level: string; text: string }[] = [];
  const dup = (arr: any[], key: string, label: string) => {
    const m: Record<string, string[]> = {};
    arr.forEach((r) => { const v = (r[key] || "").toString().trim().toLowerCase(); if (v) (m[v] = m[v] || []).push(r.team_id); });
    Object.entries(m).forEach(([v, ids]) => { if (new Set(ids).size > 1) flags.push({ level: "high", text: `Duplicate ${label} "${v}" used by ${[...new Set(ids)].join(", ")}` }); });
  };
  dup(d.teams, "payment_transaction_id", "transaction ID");
  dup(d.teams, "leader_roll", "leader roll");
  dup(d.subs, "file_sha256", "presentation file");
  d.teams.filter((t: any) => !subTeams.has(t.team_id)).forEach((t: any) => flags.push({ level: "medium", text: `${t.team_id} has no submission` }));
  d.crit.forEach((c: any) => d.evals.filter((e: any) => e.criterion_id === c.id && Number(e.marks) > Number(c.max_marks)).forEach((e: any) => flags.push({ level: "high", text: `${e.team_id}: ${c.name} marks ${e.marks} exceed max ${c.max_marks}` })));
  const byJudge: Record<string, number[]> = {};
  d.evals.forEach((e: any) => (byJudge[e.evaluated_by || "?"] = byJudge[e.evaluated_by || "?"] || []).push(Number(e.marks)));
  const all = d.evals.map((e: any) => Number(e.marks)); const avg = all.reduce((a: number, b: number) => a + b, 0) / (all.length || 1);
  Object.entries(byJudge).forEach(([j, m]) => { const a = m.reduce((x, y) => x + y, 0) / m.length; if (m.length >= 5 && Math.abs(a - avg) > avg * 0.35) flags.push({ level: "medium", text: `Evaluator ${j} averages ${a.toFixed(1)} vs overall ${avg.toFixed(1)} — possible bias` }); });
  return (
    <Card className="p-5 space-y-2">
      <div className="flex items-center justify-between"><h3 className="font-bold">{flags.length} issues found</h3><Button size="sm" variant="ghost" onClick={() => csv("risk-report", flags)}><Download className="mr-1 h-4 w-4" />Export</Button></div>
      <div className="max-h-[28rem] space-y-1 overflow-y-auto">
        {flags.sort((a) => (a.level === "high" ? -1 : 1)).map((f, i) => <p key={i} className={`rounded border p-2 text-sm ${f.level === "high" ? "border-destructive/50 text-destructive" : "text-muted-foreground"}`}>{f.level.toUpperCase()} — {f.text}</p>)}
        {!flags.length && <p className="text-sm text-muted-foreground">No anomalies detected.</p>}
      </div>
    </Card>
  );
};

/* ---------- Room Map ---------- */
const RoomMap = ({ d, presentTeams, reload }: any) => {
  const [cap, setCap] = useState(10);
  const rooms: string[] = d.rooms.filter((r: any) => r.active !== false).map((r: any) => r.name);
  const auto = async () => {
    if (!rooms.length) return toast.error("Add rooms first in Attendance");
    const pending = d.teams.filter((t: any) => !t.room_number);
    const count: Record<string, number> = Object.fromEntries(rooms.map((r) => [r, d.teams.filter((t: any) => t.room_number === r).length]));
    let moved = 0;
    for (const t of pending) {
      const room = rooms.filter((r) => count[r] < cap).sort((a, b) => count[a] - count[b])[0];
      if (!room) break;
      await db.from("teams").update({ room_number: room }).eq("team_id", t.team_id); count[room]++; moved++;
    }
    await logDecision("auto_room_allocation", `${moved} teams`, "Room map auto-allocate", { cap });
    toast.success(`Allocated ${moved} teams`); reload();
  };
  const move = async (teamId: string, room: string) => {
    const { error } = await db.from("teams").update({ room_number: room || null }).eq("team_id", teamId);
    if (error) return toast.error(error.message); reload();
  };
  return (
    <div className="space-y-4">
      <Card className="flex flex-wrap items-end gap-3 p-4">
        <label className="text-sm">Capacity per room<Input type="number" value={cap} onChange={(e) => setCap(Math.max(1, +e.target.value))} className="w-24" /></label>
        <Button onClick={auto}>Auto-allocate unassigned teams</Button>
        <Button variant="ghost" onClick={() => csv("room-allocation", d.teams.map((t: any) => ({ room: t.room_number, team_id: t.team_id, team_name: t.team_name, present: presentTeams.has(t.team_id) })))}><Download className="mr-1 h-4 w-4" />CSV</Button>
      </Card>
      <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">
        {[...rooms, ""].map((r) => {
          const list = d.teams.filter((t: any) => (t.room_number || "") === r);
          return (
            <Card key={r || "none"} className="p-4 space-y-2">
              <div className="flex justify-between"><b>{r || "Unassigned"}</b><span className="text-xs text-muted-foreground">{list.filter((t: any) => presentTeams.has(t.team_id)).length}/{list.length} present{r ? ` • cap ${cap}` : ""}</span></div>
              <div className="max-h-56 space-y-1 overflow-y-auto">
                {list.map((t: any) => (
                  <div key={t.team_id} className="flex items-center justify-between gap-2 text-xs">
                    <span className={presentTeams.has(t.team_id) ? "text-primary" : ""}>{t.team_id} {t.team_name}</span>
                    <select className="rounded border bg-background px-1 py-0.5" value={t.room_number || ""} onChange={(e) => move(t.team_id, e.target.value)}>
                      <option value="">—</option>{rooms.map((x) => <option key={x}>{x}</option>)}
                    </select>
                  </div>
                ))}
              </div>
            </Card>
          );
        })}
      </div>
    </div>
  );
};

/* ---------- Timeline ---------- */
const Timeline = ({ d, reload }: any) => {
  const [title, setTitle] = useState(""); const [due, setDue] = useState(""); const [who, setWho] = useState("");
  const [now, setNow] = useState(Date.now());
  useEffect(() => { const i = setInterval(() => setNow(Date.now()), 1000); return () => clearInterval(i); }, []);
  const add = async () => {
    if (!title.trim()) return;
    const { error } = await db.from("event_tasks").insert({ title: title.trim(), due_at: due ? new Date(due).toISOString() : null, assignee: who || null });
    if (error) return toast.error(error.message); setTitle(""); setDue(""); setWho(""); reload();
  };
  const fmt = (ms: number) => { const s = Math.abs(Math.floor(ms / 1000)); return `${ms < 0 ? "-" : ""}${Math.floor(s / 3600)}h ${Math.floor((s % 3600) / 60)}m ${s % 60}s`; };
  const next = d.tasks.find((t: any) => !t.done && t.due_at && new Date(t.due_at).getTime() > now);
  return (
    <Card className="p-5 space-y-4">
      {next && <div className="rounded-xl border border-primary/40 bg-primary/5 p-4 text-center"><p className="text-xs uppercase text-muted-foreground">Next: {next.title}</p><p className="font-mono text-3xl font-bold text-primary">{fmt(new Date(next.due_at).getTime() - now)}</p></div>}
      <div className="flex flex-wrap gap-2">
        <Input placeholder="Phase / task (e.g. Round 1 ends)" value={title} onChange={(e) => setTitle(e.target.value)} className="min-w-[200px] flex-1" />
        <Input type="datetime-local" value={due} onChange={(e) => setDue(e.target.value)} className="w-56" />
        <Input placeholder="Owner" value={who} onChange={(e) => setWho(e.target.value)} className="w-40" />
        <Button onClick={add}><Plus className="h-4 w-4" /></Button>
      </div>
      <div className="space-y-1">
        {d.tasks.map((t: any) => {
          const late = !t.done && t.due_at && new Date(t.due_at).getTime() < now;
          return (
            <div key={t.id} className={`flex items-center justify-between gap-2 rounded border p-2 text-sm ${late ? "border-destructive/50" : ""}`}>
              <label className="flex items-center gap-2"><input type="checkbox" checked={t.done} onChange={async () => { await db.from("event_tasks").update({ done: !t.done }).eq("id", t.id); reload(); }} />
                <span className={t.done ? "line-through text-muted-foreground" : ""}>{t.title}</span>{t.assignee && <span className="text-xs text-muted-foreground">• {t.assignee}</span>}</label>
              <div className="flex items-center gap-2 text-xs">{t.due_at && <span className={late ? "text-destructive" : "text-muted-foreground"}>{new Date(t.due_at).toLocaleString("en-IN")}{!t.done && ` (${fmt(new Date(t.due_at).getTime() - now)})`}</span>}
                <Button size="icon" variant="ghost" onClick={async () => { await db.from("event_tasks").delete().eq("id", t.id); reload(); }}><Trash2 className="h-4 w-4" /></Button></div>
            </div>
          );
        })}
      </div>
    </Card>
  );
};

/* ---------- Emergency Override ---------- */
const Override = ({ d, isSuper, reload }: any) => {
  const [team, setTeam] = useState(""); const [reason, setReason] = useState(""); const [room, setRoom] = useState(""); const [judge, setJudge] = useState("");
  if (!isSuper) return <Card className="p-8 text-center text-muted-foreground">Super admin access required.</Card>;
  const need = () => { if (!reason.trim()) { toast.error("A reason is required"); return false; } return true; };
  const t = d.teams.find((x: any) => x.team_id.toLowerCase() === team.trim().toLowerCase());
  const run = async (label: string, fn: () => Promise<any>) => {
    if (!need()) return;
    const res = await fn(); if (res?.error) return toast.error(res.error.message || String(res.error));
    await logDecision(label, t?.team_id || "global", reason.trim()); toast.success(label); setReason(""); reload();
  };
  return (
    <Card className="p-5 space-y-4">
      <Textarea placeholder="Mandatory reason (logged)" value={reason} onChange={(e) => setReason(e.target.value)} />
      <div className="flex flex-wrap gap-2">
        <Button variant="outline" onClick={() => run("override_reopen_submissions_30m", () => db.rpc("set_submission_window", { _open: true, _deadline: new Date(Date.now() + 30 * 60000).toISOString(), _message: null }))}>Reopen submissions 30 min</Button>
        <Button variant="outline" onClick={() => run("override_reopen_registration", () => db.rpc("set_registration_open", { _open: true, _message: null }))}>Reopen registration</Button>
      </div>
      <div className="grid gap-3 md:grid-cols-3">
        <Input placeholder="Team ID" value={team} onChange={(e) => setTeam(e.target.value)} />
        <div className="flex gap-2"><Input placeholder="New room" value={room} onChange={(e) => setRoom(e.target.value)} /><Button disabled={!t} onClick={() => run("override_move_room", () => db.from("teams").update({ room_number: room || null }).eq("team_id", t.team_id))}>Move</Button></div>
        <div className="flex gap-2"><Input placeholder="New evaluator email" value={judge} onChange={(e) => setJudge(e.target.value)} /><Button disabled={!t || !judge} onClick={() => run("override_reassign_evaluator", async () => { await db.from("presentation_assignments").delete().eq("team_id", t.team_id); return db.from("presentation_assignments").insert({ team_id: t.team_id, manager_email: judge.trim().toLowerCase() }); })}>Reassign</Button></div>
      </div>
      {team && <p className="text-xs text-muted-foreground">{t ? `${t.team_id} — ${t.team_name} (room ${t.room_number || "—"})` : "No team with that ID"}</p>}
      {t && <div className="flex flex-wrap gap-2">
        <Button variant="outline" onClick={() => run("override_clear_marks", () => db.from("team_evaluations").delete().eq("team_id", t.team_id))}>Clear this team's marks</Button>
        <Button variant="outline" onClick={() => run("override_toggle_finalist", () => db.from("teams").update({ is_finalist: !t.is_finalist }).eq("team_id", t.team_id))}>{t.is_finalist ? "Remove finalist" : "Force finalist"}</Button>
      </div>}
    </Card>
  );
};

/* ---------- Audit ---------- */
const Audit = ({ d }: any) => {
  const [q, setQ] = useState("");
  const rows = [
    ...d.decisions.map((x: any) => ({ when: x.created_at, who: x.actor, what: x.action, target: x.target, why: x.reason })),
    ...d.audit.map((x: any) => ({ when: x.created_at, who: x.staff_email, what: x.action, target: JSON.stringify(x.details || {}).slice(0, 80), why: "" })),
  ].filter((r) => !q || JSON.stringify(r).toLowerCase().includes(q.toLowerCase())).sort((a, b) => +new Date(b.when) - +new Date(a.when));
  return (
    <Card className="p-5 space-y-3">
      <div className="flex gap-2"><Input placeholder="Filter by person, action, team…" value={q} onChange={(e) => setQ(e.target.value)} /><Button variant="outline" onClick={() => csv("audit-log", rows)}><Download className="h-4 w-4" /></Button></div>
      <div className="max-h-[30rem] overflow-y-auto text-sm">
        {rows.map((r, i) => <div key={i} className="grid grid-cols-[140px_1fr] gap-2 border-b py-2"><span className="text-xs text-muted-foreground">{new Date(r.when).toLocaleString("en-IN")}</span><div><b>{r.what}</b> <span className="text-primary">{r.target}</span><p className="text-xs text-muted-foreground">{r.who}{r.why && ` — ${r.why}`}</p></div></div>)}
        {!rows.length && <p className="text-muted-foreground">No entries.</p>}
      </div>
    </Card>
  );
};

/* ---------- Intelligence: exports ---------- */
const Intelligence = ({ d, subTeams, presentTeams, evaluatedTeams }: any) => {
  const rows = d.teams.map((t: any) => ({
    team_id: t.team_id, team_name: t.team_name, room: t.room_number, submitted: subTeams.has(t.team_id), present: presentTeams.has(t.team_id),
    evaluated: evaluatedTeams.has(t.team_id), total: d.evals.filter((e: any) => e.team_id === t.team_id).reduce((s: number, e: any) => s + Number(e.marks || 0), 0),
    finalist: !!t.is_finalist, winner_rank: t.winner_rank, registered: t.created_at,
  }));
  const reports = [
    { label: "Full event report", run: () => csv("event-report", rows) },
    { label: "Teams without submission", run: () => csv("no-submission", rows.filter((r: any) => !r.submitted)) },
    { label: "Absent teams", run: () => csv("absent-teams", rows.filter((r: any) => !r.present)) },
    { label: "Pending evaluation", run: () => csv("pending-evaluation", rows.filter((r: any) => r.submitted && !r.evaluated)) },
    { label: "Attendance log", run: () => csv("attendance-log", d.att) },
    { label: "Marks by criterion", run: () => csv("marks-by-criterion", d.evals.map((e: any) => ({ team_id: e.team_id, criterion: d.crit.find((c: any) => c.id === e.criterion_id)?.name, marks: e.marks, evaluator: e.evaluated_by }))) },
    { label: "Registrations by day", run: () => { const m: Record<string, number> = {}; d.teams.forEach((t: any) => { const k = (t.created_at || "").slice(0, 10); m[k] = (m[k] || 0) + 1; }); csv("registrations-by-day", Object.entries(m).map(([day, count]) => ({ day, count }))); } },
  ];
  return (
    <Card className="p-5 space-y-3">
      <h3 className="font-bold">One-click reports</h3>
      <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
        {reports.map((r) => <Button key={r.label} variant="outline" className="justify-start" onClick={r.run}><Download className="mr-2 h-4 w-4" />{r.label}</Button>)}
      </div>
    </Card>
  );
};

export default CoordinatorTools;
