import { useEffect, useMemo, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { useToast } from "@/hooks/use-toast";
import { Trash2, FileDown, ClipboardList, UserPlus, Save, Pencil, Mail } from "lucide-react";
import { exportMarksheetPdf } from "@/lib/marksheet-pdf";
import { fileViewUrl } from "@/lib/file-link";
import ResultsRelease from "@/components/ResultsRelease";


interface Props {
  teams: any[];
  teamSubmissions: any[];
}

const PresentationManagement = ({ teams, teamSubmissions }: Props) => {
  const { toast } = useToast();
  const [criteria, setCriteria] = useState<any[]>([]);
  const [managers, setManagers] = useState<any[]>([]);
  const [assignments, setAssignments] = useState<any[]>([]);
  const [evaluations, setEvaluations] = useState<any[]>([]);
  const [critName, setCritName] = useState("");
  const [critMax, setCritMax] = useState("10");
  const [critRound, setCritRound] = useState("1");
  const [roundState, setRoundState] = useState<Record<string, boolean>>({});
  const [roundBusy, setRoundBusy] = useState<number | null>(null);
  const [mgrEmail, setMgrEmail] = useState("");
  const [mgrLabel, setMgrLabel] = useState("");
  const [assignTo, setAssignTo] = useState("");
  const [assignCount, setAssignCount] = useState("20");
  const [search, setSearch] = useState("");
  const [topN, setTopN] = useState("");
  const [draft, setDraft] = useState<Record<string, Record<string, string>>>({});
  const [picked, setPicked] = useState<Record<string, boolean>>({});
  const [editMgr, setEditMgr] = useState<string | null>(null);
  const [editLabel, setEditLabel] = useState("");
  const [editEmail, setEditEmail] = useState("");
  const [activeRound, setActiveRound] = useState<number>(1);
  const [inviting, setInviting] = useState<string | null>(null);

  const inviteManager = async (id: string, eventId = crypto.randomUUID()) => {
    setInviting(id);
    try {
      const { data, error } = await supabase.functions.invoke('presentation-manager-invite', { body: { manager_id: id, event_id: eventId } });
      if (error || data?.error) throw new Error(data?.error || error?.message || 'Invitation could not be sent.');
      toast({ title: 'Invitation accepted for sending' });
    } catch (error: any) {
      toast({ title: 'Manager saved, but invitation was not sent', description: error.message, variant: 'destructive' });
    } finally { setInviting(null); }
  };


  useEffect(() => { fetchAll(); }, []);

  const fetchAll = async () => {
    const [c, m, a, e, s] = await Promise.all([
      supabase.from("evaluation_criteria" as any).select("*").order("round").order("display_order"),
      supabase.from("attendance_staff" as any).select("*").eq("portal", "presentation").order("created_at"),
      supabase.from("presentation_assignments" as any).select("*"),
      supabase.from("team_evaluations" as any).select("*"),
      supabase.from("site_settings" as any).select("value").eq("key", "results").maybeSingle(),
    ]);
    setCriteria((c.data as any[]) || []);
    setManagers((m.data as any[]) || []);
    setAssignments((a.data as any[]) || []);
    setEvaluations((e.data as any[]) || []);
    setRoundState(((s.data as any)?.value?.rounds || {}) as Record<string, boolean>);
  };

  /** Publish (or unpublish) one evaluation round to every team's result link. */
  const toggleRound = async (round: number, next: boolean) => {
    setRoundBusy(round);
    const { data, error } = await supabase.rpc("set_round_released" as any, { _round: round, _released: next } as any);
    setRoundBusy(null);
    if (error || (data as any)?.success === false) {
      return toast({ title: "Could not update round", description: (data as any)?.error || error?.message, variant: "destructive" });
    }
    toast({ title: next ? `Round ${round} results are LIVE` : `Round ${round} results hidden` });
    fetchAll();
  };

  const addCriterion = async () => {
    if (!critName.trim()) return;
    const round = Math.max(1, Number(critRound) || 1);
    const { error } = await supabase.from("evaluation_criteria" as any).insert({
      name: critName.trim(), max_marks: Number(critMax) || 10, round,
      display_order: criteria.filter((c) => Number(c.round || 1) === round).length,
    });
    if (error) return toast({ title: "Error", description: error.message, variant: "destructive" });
    setCritName(""); setCritMax("10"); fetchAll();
  };

  const removeCriterion = async (id: string) => {
    const { error } = await supabase.from("evaluation_criteria" as any).delete().eq("id", id);
    if (error) return toast({ title: "Error", description: error.message, variant: "destructive" });
    fetchAll();
  };

  const addManager = async () => {
    const email = mgrEmail.trim().toLowerCase();
    if (!email) return;
    const { data, error } = await supabase.from("attendance_staff" as any)
      .insert({ email, portal: "presentation", label: mgrLabel.trim() || null }).select('id').single();
    if (error) return toast({ title: "Error", description: error.message, variant: "destructive" });
    setMgrEmail(""); setMgrLabel("");
    toast({ title: "Access granted", description: `${email} can log into /presentation-login` });
    if ((data as any)?.id) await inviteManager((data as any).id, (data as any).id);
    fetchAll();
  };

  const removeManager = async (id: string) => {
    await supabase.from("attendance_staff" as any).delete().eq("id", id);
    fetchAll();
  };

  /** Rename a manager or move their access to a different address (assignments follow). */
  const saveManager = async (m: any) => {
    const email = editEmail.trim().toLowerCase();
    if (!email) return;
    const { error } = await supabase.from("attendance_staff" as any)
      .update({ email, label: editLabel.trim() || null }).eq("id", m.id);
    if (error) return toast({ title: "Error", description: error.message, variant: "destructive" });
    if (email !== m.email?.toLowerCase()) {
      await supabase.from("presentation_assignments" as any)
        .update({ manager_email: email }).ilike("manager_email", m.email);
    }
    toast({ title: "Manager updated", description: email });
    if (email !== m.email?.toLowerCase()) await inviteManager(m.id);
    setEditMgr(null);
    fetchAll();
  };


  const assignedFor = (email: string) =>
    assignments.filter((a) => a.manager_email?.toLowerCase() === email.toLowerCase());

  const assignBatch = async () => {
    const email = assignTo.trim().toLowerCase();
    const n = Number(assignCount) || 0;
    if (!email || n <= 0) return;
    const taken = new Set(assignments.map((a) => a.team_id));
    const pool = teams.filter((t) => !taken.has(t.team_id)).slice(0, n);
    if (!pool.length) return toast({ title: "Nothing to assign", description: "All teams already assigned." });
    const { error } = await supabase.from("presentation_assignments" as any)
      .insert(pool.map((t) => ({ team_id: t.team_id, manager_email: email })));
    if (error) return toast({ title: "Error", description: error.message, variant: "destructive" });
    toast({ title: "Assigned", description: `${pool.length} teams assigned to ${email}` });
    fetchAll();
  };

  /** Assign exactly the teams ticked in the list below. */
  const assignPicked = async () => {
    const email = assignTo.trim().toLowerCase();
    const ids = Object.keys(picked).filter((id) => picked[id]);
    if (!email || !ids.length) return;
    const taken = new Set(assignments.map((a) => a.team_id));
    const fresh = ids.filter((id) => !taken.has(id));
    if (!fresh.length) return toast({ title: "Already assigned", description: "Unassign them first to reassign." });
    const { error } = await supabase.from("presentation_assignments" as any)
      .insert(fresh.map((team_id) => ({ team_id, manager_email: email })));
    if (error) return toast({ title: "Error", description: error.message, variant: "destructive" });
    toast({ title: "Assigned", description: `${fresh.length} selected teams assigned to ${email}` });
    setPicked({});
    fetchAll();
  };

  const unassign = async (teamId: string) => {
    await supabase.from("presentation_assignments" as any).delete().eq("team_id", teamId);
    fetchAll();
  };

  const markFor = (teamId: string, critId: string) => {
    const d = draft[teamId]?.[critId];
    if (d !== undefined) return d;
    const row = evaluations.find((e) => e.team_id === teamId && e.criterion_id === critId);
    return row ? String(row.marks) : "";
  };

  const setMark = (teamId: string, critId: string, value: string) =>
    setDraft((prev) => ({ ...prev, [teamId]: { ...(prev[teamId] || {}), [critId]: value } }));

  /** Rounds that have at least one criterion, ascending. */
  const rounds = useMemo(
    () => Array.from(new Set(criteria.map((c) => Number(c.round || 1)))).sort((a, b) => a - b),
    [criteria],
  );
  const roundCriteria = useMemo(
    () => criteria.filter((c) => Number(c.round || 1) === activeRound),
    [criteria, activeRound],
  );

  useEffect(() => {
    if (rounds.length && !rounds.includes(activeRound)) setActiveRound(rounds[0]);
  }, [rounds, activeRound]);

  /** Saves only the round currently being edited, leaving other rounds untouched. */
  const saveTeam = async (teamId: string) => {
    const rows = roundCriteria.map((c) => ({
      team_id: teamId,
      criterion_id: c.id,
      marks: Number(markFor(teamId, c.id) || 0),
      evaluated_by: "coordinator override",
    }));
    if (!rows.length) return;
    const { error } = await supabase.from("team_evaluations" as any)
      .upsert(rows, { onConflict: "team_id,criterion_id" });
    if (error) return toast({ title: "Error", description: error.message, variant: "destructive" });
    toast({ title: "Saved", description: `Round ${activeRound} marks updated for ${teamId}` });
    setDraft((p) => ({ ...p, [teamId]: {} }));
    fetchAll();
  };

  const roundTotalFor = (teamId: string) =>
    roundCriteria.reduce((s, c) => s + (Number(markFor(teamId, c.id)) || 0), 0);
  const roundMaxMarks = roundCriteria.reduce((s, c) => s + Number(c.max_marks || 0), 0);

  const totalFor = (teamId: string) =>
    criteria.reduce((s, c) => s + (Number(markFor(teamId, c.id)) || 0), 0);


  const filteredTeams = useMemo(() => {
    const q = search.toLowerCase();
    return teams.filter((t) =>
      !q || t.team_id?.toLowerCase().includes(q) || t.team_name?.toLowerCase().includes(q) ||
      (assignments.find((a) => a.team_id === t.team_id)?.manager_email || "").toLowerCase().includes(q));
  }, [teams, search, assignments]);

  const exportPdf = async () => {
    const n = Number(topN) || 0;
    const rows = teams.map((t) => ({
      team_id: t.team_id,
      team_name: t.team_name,
      team_leader: t.team_leader,
      manager_email: assignments.find((a) => a.team_id === t.team_id)?.manager_email || null,
      marks: Object.fromEntries(criteria.map((c) => [c.id, Number(markFor(t.team_id, c.id)) || 0])),
    }));
    const sorted = rows.sort((a, b) =>
      criteria.reduce((s, c) => s + b.marks[c.id], 0) - criteria.reduce((s, c) => s + a.marks[c.id], 0));
    await exportMarksheetPdf({
      criteria: criteria.map((c) => ({ id: c.id, name: c.name, max_marks: c.max_marks })),
      rows: n > 0 ? sorted.slice(0, n) : sorted,
      title: n > 0 ? `Top ${n} Teams — Evaluation Marksheet` : "Presentation Evaluation Marksheet",
      subtitle: `${(n > 0 ? sorted.slice(0, n) : sorted).length} teams • ${criteria.length} criteria`,
      fileName: n > 0 ? `aarambhathon-top-${n}-marksheet.pdf` : "aarambhathon-marksheet.pdf",
    });
  };

  return (
    <div className="space-y-6">
      <ResultsRelease />
      <Card className="p-6">

        <div className="flex items-center gap-3 mb-4">
          <ClipboardList className="w-6 h-6 text-primary" />
          <h2 className="text-2xl font-bold">Evaluation Criteria</h2>
        </div>
        <p className="text-sm text-muted-foreground mb-4">
          Add criteria round-wise, then publish each round separately (Round 1 results 19/20, Round 2 27/30, …).
          The final combined result appears once every round is live.
        </p>
        <div className="flex flex-col md:flex-row gap-3 mb-5">
          <Input placeholder="Criterion (e.g. Innovation)" value={critName} onChange={(e) => setCritName(e.target.value)} className="flex-1" />
          <Input placeholder="Max marks" type="number" value={critMax} onChange={(e) => setCritMax(e.target.value)} className="w-32" />
          <Input placeholder="Round" type="number" min={1} value={critRound} onChange={(e) => setCritRound(e.target.value)} className="w-28" />
          <Button onClick={addCriterion}>Add criterion</Button>
        </div>
        {criteria.length === 0 && <p className="text-sm text-muted-foreground">No criteria yet — add them before assigning teams.</p>}
        <div className="space-y-4">
          {Array.from(new Set(criteria.map((c) => Number(c.round || 1)))).sort((a, b) => a - b).map((round) => {
            const items = criteria.filter((c) => Number(c.round || 1) === round);
            const live = !!roundState[String(round)];
            return (
              <div key={round} className="rounded-xl border p-4">
                <div className="flex flex-wrap items-center justify-between gap-3 mb-3">
                  <div>
                    <p className="font-semibold">Round {round}</p>
                    <p className="text-xs text-muted-foreground">
                      {items.length} criteria • {items.reduce((s, c) => s + Number(c.max_marks || 0), 0)} marks
                      {live ? " • LIVE to teams" : " • draft"}
                    </p>
                  </div>
                  <Button size="sm" variant={live ? "outline" : "hero"} disabled={roundBusy === round}
                    onClick={() => toggleRound(round, !live)}>
                    {roundBusy === round ? "Updating…" : live ? `Hide Round ${round}` : `Publish Round ${round}`}
                  </Button>
                </div>
                <div className="flex flex-wrap gap-2">
                  {items.map((c) => (
                    <span key={c.id} className="inline-flex items-center gap-2 px-3 py-1.5 rounded-full border border-primary/30 bg-primary/5 text-sm">
                      {c.name} · {c.max_marks}
                      <button className="text-destructive text-xs" onClick={() => removeCriterion(c.id)}>✕</button>
                    </span>
                  ))}
                </div>
              </div>
            );
          })}
        </div>
      </Card>

      <Card className="p-6">
        <div className="flex items-center gap-3 mb-4">
          <UserPlus className="w-6 h-6 text-accent" />
          <h2 className="text-2xl font-bold">Presentation Managers</h2>
        </div>
        <p className="text-sm text-muted-foreground mb-4">
          These emails can log into <span className="font-mono text-primary">/presentation-login</span> and evaluate only the teams assigned to them.
        </p>
        <div className="flex flex-col md:flex-row gap-3 mb-4">
          <Input placeholder="manager@email.com" value={mgrEmail} onChange={(e) => setMgrEmail(e.target.value)} className="flex-1" />
          <Input placeholder="Name (e.g. Prem)" value={mgrLabel} onChange={(e) => setMgrLabel(e.target.value)} className="flex-1" />
          <Button onClick={addManager}>Grant access</Button>
        </div>
        <div className="space-y-2 mb-6">
          {managers.map((m) => {
            const editing = editMgr === m.id;
            return (
              <div key={m.id} className="flex flex-col md:flex-row md:items-center justify-between gap-3 p-3 border rounded-lg">
                {editing ? (
                  <div className="flex flex-col md:flex-row gap-2 flex-1">
                    <Input value={editLabel} onChange={(e) => setEditLabel(e.target.value)} placeholder="Name" className="flex-1" />
                    <Input value={editEmail} onChange={(e) => setEditEmail(e.target.value)} placeholder="email@domain.com" className="flex-1" />
                  </div>
                ) : (
                  <div className="min-w-0">
                    <p className="font-medium text-sm truncate">{m.label || "Manager"} — {m.email}</p>
                    <p className="text-xs text-muted-foreground">{assignedFor(m.email).length} teams assigned</p>
                  </div>
                )}
                <div className="flex gap-2 shrink-0">
                  {editing ? (
                    <>
                      <Button size="sm" onClick={() => saveManager(m)}>Save</Button>
                      <Button size="sm" variant="ghost" onClick={() => setEditMgr(null)}>Cancel</Button>
                    </>
                  ) : (
                    <>
                      <Button size="sm" variant="outline" disabled={inviting !== null} onClick={() => inviteManager(m.id)}>
                        <Mail className="h-3.5 w-3.5 mr-1" />{inviting === m.id ? 'Sending…' : 'Resend invite'}
                      </Button>
                      <Button size="sm" variant="outline" onClick={() => { setEditMgr(m.id); setEditLabel(m.label || ""); setEditEmail(m.email); }}>
                        <Pencil className="h-3.5 w-3.5 mr-1" /> Edit
                      </Button>
                      <Button size="sm" variant="ghost" onClick={() => removeManager(m.id)}>
                        <Trash2 className="h-4 w-4 text-destructive" />
                      </Button>
                    </>
                  )}
                </div>
              </div>
            );
          })}
          {managers.length === 0 && <p className="text-sm text-muted-foreground text-center py-3">No managers yet</p>}
        </div>


        <div className="flex flex-col md:flex-row gap-3 items-center border-t pt-4">
          <select
            className="h-10 rounded-md border border-input bg-background px-3 text-sm flex-1"
            value={assignTo}
            onChange={(e) => setAssignTo(e.target.value)}
          >
            <option value="">Select manager…</option>
            {managers.map((m) => <option key={m.id} value={m.email}>{m.label ? `${m.label} — ` : ""}{m.email}</option>)}
          </select>
          <Input type="number" className="w-32" value={assignCount} onChange={(e) => setAssignCount(e.target.value)} placeholder="How many" />
          <Button onClick={assignBatch} disabled={!assignTo}>Assign next N</Button>
          <Button variant="outline" onClick={assignPicked} disabled={!assignTo || !Object.values(picked).some(Boolean)}>
            Assign selected ({Object.values(picked).filter(Boolean).length})
          </Button>
        </div>
        <p className="text-xs text-muted-foreground mt-2">
          Tick teams in the list below to hand-pick an evaluator's set, or use “Assign next N” for a quick batch.
        </p>
      </Card>

      <Card className="p-6">
        <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
          <h2 className="text-2xl font-bold">Marks & Overrides</h2>
          <div className="flex gap-2 items-center">
            <Input className="w-28" type="number" placeholder="Top N" value={topN} onChange={(e) => setTopN(e.target.value)} />
            <Button variant="outline" onClick={exportPdf}><FileDown className="mr-2 h-4 w-4" /> Export marksheet PDF</Button>
          </div>
        </div>
        <Input placeholder="Search team or manager…" value={search} onChange={(e) => setSearch(e.target.value)} className="mb-4 max-w-md" />

        <div className="flex flex-wrap items-center gap-2 mb-4">
          {rounds.map((r) => (
            <button
              key={r}
              onClick={() => setActiveRound(r)}
              className={`px-4 py-1.5 rounded-full text-sm border transition-colors ${
                activeRound === r
                  ? "bg-primary text-primary-foreground border-primary"
                  : "border-primary/30 text-muted-foreground hover:border-primary/60"
              }`}
            >
              Round {r}
              {roundState[String(r)] ? " • live" : ""}
            </button>
          ))}
          {rounds.length === 0 && <p className="text-sm text-muted-foreground">Add criteria first to enter marks.</p>}
          {rounds.length > 0 && (
            <span className="text-xs text-muted-foreground">
              Editing Round {activeRound} only • out of {roundMaxMarks} marks
            </span>
          )}
        </div>

        <div className="space-y-3 max-h-[640px] overflow-y-auto">
          {filteredTeams.map((t) => {
            const mgr = assignments.find((a) => a.team_id === t.team_id)?.manager_email;
            const sub = teamSubmissions.find((s) => s.team_id === t.team_id);
            return (
              <div key={t.team_id} className="p-4 border rounded-lg space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="min-w-0 flex items-start gap-3">
                    <input
                      type="checkbox"
                      className="mt-1 h-4 w-4 accent-primary"
                      checked={!!picked[t.team_id]}
                      onChange={(e) => setPicked((p) => ({ ...p, [t.team_id]: e.target.checked }))}
                      aria-label={`Select ${t.team_id}`}
                    />
                    <div className="min-w-0">
                      <p className="font-bold text-sm">{t.team_id} — {t.team_name}</p>
                      <p className="text-xs text-muted-foreground">
                        {mgr ? `Evaluator: ${mgr}` : "Unassigned"} • {sub ? "Submission received" : "No submission"}
                      </p>
                    </div>
                  </div>
                  <div className="flex gap-2 items-center">
                    <span className="text-sm font-semibold text-primary">
                      R{activeRound} {roundTotalFor(t.team_id)}/{roundMaxMarks}
                    </span>
                    <span className="text-xs text-muted-foreground">All rounds {totalFor(t.team_id)}</span>
                    {sub && <a href={fileViewUrl(sub.file_url, sub.file_name)} target="_blank" rel="noreferrer"><Button size="sm" variant="ghost">Open PPT</Button></a>}
                    {mgr && <Button size="sm" variant="ghost" onClick={() => unassign(t.team_id)}>Unassign</Button>}
                    <Button size="sm" disabled={!roundCriteria.length} onClick={() => saveTeam(t.team_id)}><Save className="h-3 w-3 mr-1" /> Save</Button>
                  </div>
                </div>
                <div className="grid grid-cols-2 md:grid-cols-4 gap-2">
                  {roundCriteria.map((c) => (
                    <div key={c.id}>
                      <label className="text-xs text-muted-foreground">{c.name} / {c.max_marks}</label>
                      <Input type="number" min={0} max={c.max_marks} value={markFor(t.team_id, c.id)} onChange={(e) => setMark(t.team_id, c.id, e.target.value)} />
                    </div>
                  ))}
                </div>
              </div>
            );
          })}

          {filteredTeams.length === 0 && <p className="text-center text-muted-foreground py-6">No teams found</p>}
        </div>
      </Card>
    </div>
  );
};

export default PresentationManagement;
