import ResilientImage from "@/components/ResilientImage";
import { confirmDialog, promptDialog } from "@/lib/dialogs";
import { useEffect, useMemo, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Checkbox } from "@/components/ui/checkbox";
import { toast } from "sonner";
import { Gavel, Loader2, Plus, Trash2, Shuffle, Unlock, FileDown, AlertTriangle, User, Power, Mail } from "lucide-react";
import { uploadToStorage } from "@/lib/telegram-upload";
import { exportBrandedTable } from "@/lib/branded-pdf";

type Judge = { id: string; name: string; email: string; photo_url: string | null; expertise: string | null; active: boolean };
type Team = { team_id: string; team_name: string; is_finalist: boolean | null };
type Crit = { id: string; name: string; max_marks: number; round: number; active: boolean };
type Score = { judge_id: string; team_id: string; criterion_id: string; round: number; marks: number; status: string };

const JudgePanelAdmin = () => {
  const [judges, setJudges] = useState<Judge[]>([]);
  const [teams, setTeams] = useState<Team[]>([]);
  const [crit, setCrit] = useState<Crit[]>([]);
  const [jr, setJr] = useState<{ judge_id: string; round: number }[]>([]);
  const [jt, setJt] = useState<{ judge_id: string; team_id: string }[]>([]);
  const [scores, setScores] = useState<Score[]>([]);
  const [loading, setLoading] = useState(true);
  const [selected, setSelected] = useState<string | null>(null);
  const [form, setForm] = useState({ name: "", email: "", expertise: "" });
  const [photo, setPhoto] = useState<File | null>(null);
  const [busy, setBusy] = useState(false);
  const [inviting, setInviting] = useState<string | null>(null);
  const invite = async (id: string, eventId = crypto.randomUUID()) => {
    setInviting(id);
    try {
      const { data, error } = await supabase.functions.invoke('judge-invite', { body: { judge_id: id, event_id: eventId } });
      if (error || !data?.success) throw new Error(data?.error || error?.message || 'Could not send invitation');
      toast.success('Judge invitation sent');
    } catch(e) { toast.error(`Judge saved, but invitation was not sent: ${e instanceof Error ? e.message : 'Please retry'}`); }
    finally { setInviting(null); }
  };

  const load = async () => {
    const [a, b, c, d, e, f] = await Promise.all([
      supabase.from("panel_judges" as any).select("*").order("created_at"),
      supabase.from("teams").select("team_id, team_name, is_finalist").eq("is_finalist", true).order("team_id"),
      supabase.from("evaluation_criteria").select("id, name, max_marks, round, active").order("round").order("display_order"),
      supabase.from("judge_round_assignments" as any).select("judge_id, round"),
      supabase.from("judge_team_assignments" as any).select("judge_id, team_id"),
      supabase.from("judge_scores" as any).select("judge_id, team_id, criterion_id, round, marks, status"),
    ]);
    const err = [a, b, c, d, e, f].find((r) => r.error)?.error;
    if (err) toast.error(err.message);
    setJudges((a.data || []) as any);
    setTeams((b.data || []) as any);
    setCrit((c.data || []) as any);
    setJr((d.data || []) as any);
    setJt((e.data || []) as any);
    setScores((f.data || []) as any);
    setLoading(false);
  };
  useEffect(() => { load(); const t = setInterval(load, 20000); return () => clearInterval(t); }, []);

  const roundStats = useMemo(() => {
    const allTeams = new Set<string>(jt.map((x) => x.team_id));
    teams.forEach((t) => allTeams.add(t.team_id));
    const R = [1, 2, 3];
    const per = judges.map((j) => {
      const mine = jt.filter((x) => x.judge_id === j.id).length || allTeams.size;
      const byRound = R.map((r) => {
        const locked = new Set<string>(), draft = new Set<string>();
        scores.forEach((s) => { if (s.judge_id === j.id && s.round === r) (s.status === "submitted" ? locked : draft).add(s.team_id); });
        locked.forEach((t) => draft.delete(t));
        return { r, locked: locked.size, draft: draft.size, pending: Math.max(0, mine - locked.size), assigned: jr.some((x) => x.judge_id === j.id && x.round === r) };
      });
      return { j, total: mine, byRound };
    });
    const overall = R.map((r) => {
      const any = new Set<string>();
      scores.forEach((s) => { if (s.round === r && s.status === "submitted") any.add(s.team_id); });
      return { r, locked: any.size, pending: Math.max(0, allTeams.size - any.size) };
    });
    return { per, overall, teamCount: allTeams.size };
  }, [judges, jt, jr, scores, teams]);

  const rounds = useMemo(() => [...new Set(crit.filter((c) => c.active).map((c) => c.round))].sort((x, y) => x - y), [crit]);
  const roundMax = (r: number) => crit.filter((c) => c.active && c.round === r).reduce((s, c) => s + c.max_marks, 0);
  const sel = judges.find((j) => j.id === selected) || null;

  const addJudge = async (e: React.FormEvent) => {
    e.preventDefault();
    const email = form.email.trim().toLowerCase();
    if (!form.name.trim() || !email) return toast.error("Name and email are required");
    setBusy(true);
    try {
      const photo_url = photo ? await uploadToStorage(photo, "panel-judges") : null;
      const { data: added, error } = await supabase.from("panel_judges" as any).insert({ name: form.name.trim(), email, expertise: form.expertise || null, photo_url }).select('id').single();
      if (error) throw error;
      setForm({ name: "", email: "", expertise: "" });
      setPhoto(null);
      toast.success("Judge added");
      if ((added as any)?.id) await invite((added as any).id, (added as any).id);
      load();
    } catch (e: any) { toast.error(e.message); } finally { setBusy(false); }
  };

  const delJudge = async (j: Judge) => {
    if (!await confirmDialog(`Remove judge ${j.name}? Their scores will be deleted.`)) return;
    const { error } = await supabase.from("panel_judges" as any).delete().eq("id", j.id);
    if (error) return toast.error(error.message);
    if (selected === j.id) setSelected(null);
    load();
  };

  const toggleActive = async (j: Judge) => {
    const { error } = await supabase.from("panel_judges" as any).update({ active: !j.active }).eq("id", j.id);
    if (error) return toast.error(error.message);
    load();
  };

  const toggleRound = async (judge_id: string, round: number, on: boolean) => {
    const q = on
      ? supabase.from("judge_round_assignments" as any).insert({ judge_id, round })
      : supabase.from("judge_round_assignments" as any).delete().eq("judge_id", judge_id).eq("round", round);
    const { error } = await q;
    if (error) return toast.error(error.message);
    load();
  };

  const toggleTeam = async (judge_id: string, team_id: string, on: boolean) => {
    const q = on
      ? supabase.from("judge_team_assignments" as any).insert({ judge_id, team_id })
      : supabase.from("judge_team_assignments" as any).delete().eq("judge_id", judge_id).eq("team_id", team_id);
    const { error } = await q;
    if (error) return toast.error(error.message);
    load();
  };

  const setAllTeams = async (judge_id: string, on: boolean) => {
    await supabase.from("judge_team_assignments" as any).delete().eq("judge_id", judge_id);
    if (on && teams.length) {
      const { error } = await supabase.from("judge_team_assignments" as any).insert(teams.map((t) => ({ judge_id, team_id: t.team_id })));
      if (error) toast.error(error.message);
    }
    load();
  };

  const autoSplit = async () => {
    const active = judges.filter((j) => j.active);
    if (!active.length || !teams.length) return toast.error("Need active judges and finalist teams");
    if (!await confirmDialog(`Replace all team assignments and split ${teams.length} finalists evenly across ${active.length} judges?`)) return;
    setBusy(true);
    await supabase.from("judge_team_assignments" as any).delete().in("judge_id", judges.map((j) => j.id));
    const rows = teams.map((t, i) => ({ judge_id: active[i % active.length].id, team_id: t.team_id }));
    const { error } = await supabase.from("judge_team_assignments" as any).insert(rows);
    setBusy(false);
    if (error) return toast.error(error.message);
    toast.success("Teams split evenly");
    load();
  };

  const unlock = async (judge_id: string, team_id: string, round: number) => {
    const { error } = await supabase.from("judge_scores" as any).update({ status: "draft" }).eq("judge_id", judge_id).eq("team_id", team_id).eq("round", round);
    if (error) return toast.error(error.message);
    toast.success("Score sheet unlocked");
    load();
  };

  const sheetStatus = (judge_id: string, team_id: string, round: number) => {
    const s = scores.filter((x) => x.judge_id === judge_id && x.team_id === team_id && x.round === round);
    if (!s.length) return "pending";
    return s.some((x) => x.status === "submitted") ? "locked" : "draft";
  };

  const progress = (j: Judge) => {
    const myRounds = jr.filter((x) => x.judge_id === j.id).map((x) => x.round);
    const myTeams = jt.filter((x) => x.judge_id === j.id).map((x) => x.team_id);
    let locked = 0, draft = 0, total = 0;
    myTeams.forEach((t) => myRounds.forEach((r) => { total++; const st = sheetStatus(j.id, t, r); if (st === "locked") locked++; else if (st === "draft") draft++; }));
    return { locked, draft, pending: total - locked - draft, total };
  };

  // Disagreement: per team+round, spread between judges' submitted totals > 20% of max.
  const disagreements = useMemo(() => {
    const out: { team_id: string; round: number; spread: number; max: number }[] = [];
    const map = new Map<string, Map<string, number>>();
    scores.filter((s) => s.status === "submitted").forEach((s) => {
      const k = `${s.team_id}|${s.round}`;
      const m = map.get(k) || new Map();
      m.set(s.judge_id, (m.get(s.judge_id) || 0) + Number(s.marks));
      map.set(k, m);
    });
    map.forEach((m, k) => {
      if (m.size < 2) return;
      const [team_id, r] = k.split("|");
      const vals = [...m.values()];
      const spread = Math.max(...vals) - Math.min(...vals);
      const max = roundMax(Number(r));
      if (max && spread / max > 0.2) out.push({ team_id, round: Number(r), spread, max });
    });
    return out;
  }, [scores, crit]);

  const exportJudge = async (j: Judge) => {
    const myTeams = jt.filter((x) => x.judge_id === j.id).map((x) => x.team_id);
    const myRounds = jr.filter((x) => x.judge_id === j.id).map((x) => x.round).sort();
    const rows: Record<string, string>[] = [];
    myTeams.forEach((tid) => myRounds.forEach((r) => {
      const s = scores.filter((x) => x.judge_id === j.id && x.team_id === tid && x.round === r);
      rows.push({
        team: `${tid} · ${teams.find((t) => t.team_id === tid)?.team_name || ""}`,
        round: `Round ${r}`,
        status: sheetStatus(j.id, tid, r),
        total: s.length ? `${s.reduce((a, b) => a + Number(b.marks), 0)} / ${roundMax(r)}` : "—",
      });
    }));
    if (!rows.length) return toast.error("No assignments for this judge");
    await exportBrandedTable({
      title: `Judge Marksheet — ${j.name}`,
      subtitle: j.expertise || undefined,
      columns: [
        { key: "team", label: "Team", weight: 5 },
        { key: "round", label: "Round", weight: 2, align: "center" },
        { key: "status", label: "Status", weight: 2, align: "center" },
        { key: "total", label: "Total", weight: 2, align: "right", bold: true },
      ],
      rows,
      fileName: `judge-${j.name.replace(/\s+/g, "-").toLowerCase()}-marksheet.pdf`,
      emphasizeLast: true,
    });
  };

  if (loading) return <Card className="coordinator-card p-6"><Loader2 className="h-5 w-5 animate-spin" /></Card>;

  return (
    <Card className="coordinator-card p-6 space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-2xl font-bold flex items-center gap-2"><Gavel className="h-6 w-6 text-primary" />Judge Panel</h2>
          <p className="text-sm text-muted-foreground">Add judges, give them rounds and finalist teams. Judges sign in at <span className="font-mono text-primary">/judge-login</span>.</p>
        </div>
        <Button variant="outline" onClick={autoSplit} disabled={busy}><Shuffle className="mr-2 h-4 w-4" />Split finalists evenly</Button>
      </div>

      <form onSubmit={addJudge} className="grid gap-2 md:grid-cols-[1fr_1fr_1fr_auto_auto] items-center rounded-xl border border-border/50 bg-background/30 p-3">
        <Input placeholder="Judge name" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} />
        <Input type="email" placeholder="Judge email (for sign-in)" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} />
        <Input placeholder="Expertise (optional)" value={form.expertise} onChange={(e) => setForm({ ...form, expertise: e.target.value })} />
        <label className="cursor-pointer rounded-md border border-input px-3 py-2 text-xs text-muted-foreground truncate max-w-[140px]">{photo ? photo.name : "Photo"}<input type="file" accept="image/*" className="hidden" onChange={(e) => setPhoto(e.target.files?.[0] || null)} /></label>
        <Button type="submit" disabled={busy}><Plus className="mr-1 h-4 w-4" />Add</Button>
      </form>

      <div className="space-y-3 rounded-xl border border-primary/30 bg-primary/5 p-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h3 className="font-semibold">Judging progress by round</h3>
          <span className="text-xs text-muted-foreground">{roundStats.teamCount} teams · updates every 20 s</span>
        </div>
        <div className="grid gap-2 sm:grid-cols-3">
          {roundStats.overall.map((o) => (
            <div key={o.r} className="rounded-lg border border-border/50 bg-background/40 p-3">
              <p className="text-xs text-muted-foreground">Round {o.r}</p>
              <p className="text-lg font-bold"><span className="text-primary">{o.locked}</span> done · {o.pending} left</p>
              <p className="text-[11px] text-muted-foreground">Teams locked by at least one judge</p>
            </div>
          ))}
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead><tr className="text-left text-xs text-muted-foreground">
              <th className="p-2">Judge</th>
              {[1, 2, 3].map((r) => <th key={r} className="p-2">Round {r}<br /><span className="font-normal">done / draft / pending</span></th>)}
              <th className="p-2">Total done</th>
            </tr></thead>
            <tbody>
              {roundStats.per.map(({ j, total, byRound }) => (
                <tr key={j.id} className="border-t border-border/40">
                  <td className="p-2 font-medium">{j.name}<div className="text-[11px] text-muted-foreground">{total} teams</div></td>
                  {byRound.map((b) => (
                    <td key={b.r} className={`p-2 ${b.assigned ? "" : "opacity-50"}`}>
                      <span className="font-bold text-primary">{b.locked}</span> / {b.draft} / {b.pending}
                      {!b.assigned && <div className="text-[10px] text-muted-foreground">round not given</div>}
                    </td>
                  ))}
                  <td className="p-2 font-bold">{byRound.reduce((a, b) => a + b.locked, 0)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {rounds.length === 0 && <p className="text-sm text-muted-foreground">No marking rounds yet. Add round-wise criteria in the Evaluation tab first.</p>}

      <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">
        {judges.map((j) => {
          const p = progress(j);
          const pct = p.total ? Math.round((p.locked / p.total) * 100) : 0;
          return (
            <div key={j.id} className={`rounded-xl border p-4 transition ${selected === j.id ? "border-primary bg-primary/5" : "border-border/50 bg-background/30"} ${j.active ? "" : "opacity-60"}`}>
              <div className="flex items-center gap-3">
                <div className="h-12 w-12 overflow-hidden rounded-full border border-primary/40 bg-primary/10 flex items-center justify-center shrink-0">
                  {j.photo_url ? <ResilientImage src={j.photo_url} alt="" className="h-full w-full object-cover" /> : <User className="h-5 w-5 text-primary" />}
                </div>
                <div className="min-w-0 flex-1">
                  <p className="font-semibold truncate">{j.name}</p>
                  <p className="text-xs text-muted-foreground truncate">{j.email}</p>
                </div>
              </div>
              <div className="mt-3 h-1.5 rounded-full bg-muted overflow-hidden"><div className="h-full bg-primary" style={{ width: `${pct}%` }} /></div>
              <p className="mt-1 text-[11px] text-muted-foreground">{p.locked} locked · {p.pending + p.draft} pending of {p.total}</p>
              <div className="mt-3 flex flex-wrap gap-1.5">
                <Button size="sm" variant={selected === j.id ? "default" : "outline"} onClick={() => setSelected(selected === j.id ? null : j.id)}>Assign</Button>
                <Button size="sm" variant="outline" disabled={!j.active || inviting !== null} onClick={() => invite(j.id)}><Mail className="h-3.5 w-3.5 mr-1" />{inviting === j.id ? 'Sending…' : 'Resend invite'}</Button>
                <Button size="sm" variant="outline" onClick={() => exportJudge(j)}><FileDown className="h-3.5 w-3.5" /></Button>
                <Button size="sm" variant="outline" onClick={() => toggleActive(j)} title={j.active ? "Deactivate" : "Activate"}><Power className="h-3.5 w-3.5" /></Button>
                <Button size="sm" variant="destructive" onClick={() => delJudge(j)}><Trash2 className="h-3.5 w-3.5" /></Button>
              </div>
            </div>
          );
        })}
      </div>

      {sel && (
        <div className="rounded-xl border border-primary/30 bg-background/40 p-4 space-y-4">
          <h3 className="font-bold">Assignments for {sel.name}</h3>
          <div>
            <p className="text-sm font-semibold mb-2">Rounds</p>
            <div className="flex flex-wrap gap-3">
              {rounds.map((r) => {
                const on = jr.some((x) => x.judge_id === sel.id && x.round === r);
                return (
                  <label key={r} className="flex items-center gap-2 rounded-lg border border-border/50 px-3 py-2 text-sm cursor-pointer">
                    <Checkbox checked={on} onCheckedChange={(v) => toggleRound(sel.id, r, !!v)} />Round {r} <span className="text-xs text-muted-foreground">({roundMax(r)} marks)</span>
                  </label>
                );
              })}
            </div>
          </div>
          <div>
            <div className="flex items-center justify-between mb-2">
              <p className="text-sm font-semibold">Finalist teams ({jt.filter((x) => x.judge_id === sel.id).length}/{teams.length})</p>
              <div className="flex gap-2">
                <Button size="sm" variant="outline" onClick={() => setAllTeams(sel.id, true)}>Select all</Button>
                <Button size="sm" variant="outline" onClick={() => setAllTeams(sel.id, false)}>Clear</Button>
              </div>
            </div>
            {teams.length === 0 ? <p className="text-sm text-muted-foreground">No finalists yet.</p> : (
              <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3 max-h-80 overflow-y-auto">
                {teams.map((t) => {
                  const on = jt.some((x) => x.judge_id === sel.id && x.team_id === t.team_id);
                  const myRounds = jr.filter((x) => x.judge_id === sel.id).map((x) => x.round);
                  return (
                    <div key={t.team_id} className="flex items-center gap-2 rounded-lg border border-border/50 px-3 py-2 text-sm">
                      <Checkbox checked={on} onCheckedChange={(v) => toggleTeam(sel.id, t.team_id, !!v)} />
                      <span className="min-w-0 flex-1 truncate">{t.team_id} · {t.team_name}</span>
                      {on && myRounds.map((r) => sheetStatus(sel.id, t.team_id, r) === "locked" && (
                        <button key={r} onClick={() => unlock(sel.id, t.team_id, r)} title={`Unlock round ${r}`} className="text-primary"><Unlock className="h-3.5 w-3.5" /></button>
                      ))}
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      )}

      {disagreements.length > 0 && (
        <div className="rounded-xl border border-destructive/40 bg-destructive/5 p-4">
          <p className="font-semibold flex items-center gap-2 text-destructive"><AlertTriangle className="h-4 w-4" />Judges disagree on these teams</p>
          <ul className="mt-2 text-sm space-y-1">
            {disagreements.map((d) => <li key={d.team_id + d.round}>{d.team_id} · Round {d.round}: scores differ by {d.spread} of {d.max}</li>)}
          </ul>
        </div>
      )}
    </Card>
  );
};

export default JudgePanelAdmin;
