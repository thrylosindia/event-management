/**
 * Director panel for the cinematic rankings reveal.
 * Search registered teams, assign positions, validate and drive the show.
 */
import { useCallback, useEffect, useMemo, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Card } from "@/components/ui/card";
import { useToast } from "@/hooks/use-toast";
import {
  BroadcastState, RankingEntry, currentRankingEntry, endRankingShow, jumpToRank,
  nextRankingEntry, patchBroadcastState, revealNextRank, revealPreviousRank,
  startRankingShow, validateRanking,
} from "@/lib/broadcast";
import { ArrowDown, ArrowUp, Play, RotateCcw, Search, Square, Trash2, X } from "lucide-react";

type TeamRow = { team_id: string; team_name: string };

const PRESETS = [3, 10, 25, 50, 100];

export default function RankingsPanel({ state, email }: { state: BroadcastState; email: string }) {
  const { toast } = useToast();
  const r = state.ranking;
  const [busy, setBusy] = useState<string | null>(null);
  const [teams, setTeams] = useState<TeamRow[]>([]);
  const [query, setQuery] = useState("");
  const [limit, setLimit] = useState<number>(r.limit || 10);
  const [customLimit, setCustomLimit] = useState(String(r.limit || 10));
  const [title, setTitle] = useState(r.title);
  const [subtitle, setSubtitle] = useState(r.subtitle);
  const [picked, setPicked] = useState<TeamRow[]>(
    [...(r.entries || [])].sort((a, b) => a.position - b.position).map(e => ({ team_id: e.teamId, team_name: e.teamName })),
  );

  useEffect(() => {
    let cancelled = false;
    (async () => {
      const { data, error } = await supabase
        .from("public_teams" as any)
        .select("team_id,team_name")
        .order("team_id");
      if (cancelled) return;
      if (error) { toast({ title: "Could not load teams", description: error.message, variant: "destructive" }); return; }
      setTeams(((data || []) as any[]).map(t => ({ team_id: t.team_id, team_name: t.team_name })));
    })();
    return () => { cancelled = true; };
  }, [toast]);

  const results = useMemo(() => {
    const q = query.trim().toLowerCase();
    const chosen = new Set(picked.map(p => p.team_id));
    return teams
      .filter(t => !chosen.has(t.team_id))
      .filter(t => !q || t.team_id.toLowerCase().includes(q) || (t.team_name || "").toLowerCase().includes(q))
      .slice(0, 40);
  }, [teams, query, picked]);

  /** picked[0] is 1st place. */
  const entries: RankingEntry[] = useMemo(
    () => picked.map((t, i) => ({ position: i + 1, teamId: t.team_id, teamName: t.team_name })),
    [picked],
  );

  const add = (t: TeamRow) => {
    if (picked.length >= limit) { toast({ title: `Top ${limit} is already full`, variant: "destructive" }); return; }
    setPicked(p => [...p, t]);
  };
  const remove = (id: string) => setPicked(p => p.filter(x => x.team_id !== id));
  const move = (idx: number, dir: -1 | 1) => setPicked(p => {
    const next = [...p];
    const j = idx + dir;
    if (j < 0 || j >= next.length) return p;
    [next[idx], next[j]] = [next[j], next[idx]];
    return next;
  });

  const run = useCallback(async (key: string, fn: () => Promise<any>) => {
    setBusy(key);
    try { await fn(); toast({ title: "Rankings updated", description: key }); }
    catch (e: any) { toast({ title: "Rankings action failed", description: e?.message || "Try again", variant: "destructive" }); }
    finally { setBusy(null); }
  }, [toast]);

  const start = () => {
    const problem = validateRanking(entries, limit);
    if (problem) { toast({ title: "Cannot start the reveal", description: problem, variant: "destructive" }); return; }
    void run(`Start Top ${limit}`, () => startRankingShow(state, {
      title: title.trim() || "FINAL STANDINGS",
      subtitle: subtitle.trim() || "AARAMBHATHON 2.0",
      limit, entries, autoSec: r.autoSec || 8, auto: false,
    }, email));
  };

  const current = currentRankingEntry(r);
  const upcoming = nextRankingEntry(r);
  const live = r.visible && r.entries.length > 0;

  return (
    <div className="grid gap-5 xl:grid-cols-[1fr_1fr]">
      {/* builder */}
      <Card className="rounded-3xl border-white/10 bg-white/[.025] p-5">
        <p className="text-[10px] font-bold uppercase tracking-[.3em] text-white/40">Build the reveal</p>
        <div className="mt-4 grid gap-3 sm:grid-cols-2">
          <Input value={title} onChange={e => setTitle(e.target.value)} placeholder="FINAL STANDINGS" className="rounded-xl bg-black/20" />
          <Input value={subtitle} onChange={e => setSubtitle(e.target.value)} placeholder="AARAMBHATHON 2.0" className="rounded-xl bg-black/20" />
        </div>

        <div className="mt-4 flex flex-wrap items-center gap-2">
          <span className="text-[10px] uppercase tracking-wider text-white/40">Show top</span>
          {PRESETS.map(n => (
            <Button key={n} size="sm" variant={limit === n ? "default" : "outline"} className="rounded-xl border-white/10 text-[11px]"
              onClick={() => { setLimit(n); setCustomLimit(String(n)); }}>{n}</Button>
          ))}
          <Input value={customLimit} inputMode="numeric" onChange={e => setCustomLimit(e.target.value)}
            onBlur={() => { const n = Math.max(1, Math.min(200, Number(customLimit) || limit)); setLimit(n); setCustomLimit(String(n)); }}
            className="h-9 w-20 rounded-xl bg-black/20" />
          <span className="text-[11px] text-white/45">{picked.length}/{limit} selected</span>
        </div>

        <div className="relative mt-4">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-white/30" />
          <Input value={query} onChange={e => setQuery(e.target.value)} placeholder="Search by Team ID or team name" className="rounded-xl bg-black/20 pl-9" />
        </div>
        <div className="mt-3 max-h-56 space-y-1.5 overflow-y-auto pr-1">
          {results.length === 0 && <p className="py-4 text-center text-xs text-white/35">No matching teams</p>}
          {results.map(t => (
            <button key={t.team_id} onClick={() => add(t)}
              className="flex w-full items-center justify-between rounded-xl border border-white/10 bg-black/10 px-3 py-2 text-left transition hover:border-primary/50">
              <span className="truncate text-xs font-semibold">{t.team_name}</span>
              <span className="ml-3 shrink-0 font-mono text-[10px] tracking-widest text-primary/70">{t.team_id}</span>
            </button>
          ))}
        </div>
      </Card>

      {/* order + controls */}
      <div className="space-y-5">
        <Card className="rounded-3xl border-white/10 bg-white/[.025] p-5">
          <div className="flex items-center justify-between">
            <p className="text-[10px] font-bold uppercase tracking-[.3em] text-white/40">Final order (1st at top)</p>
            {picked.length > 0 && (
              <Button size="sm" variant="outline" className="rounded-xl border-white/10 text-[10px]" onClick={() => setPicked([])}>
                <Trash2 className="mr-1.5 h-3 w-3" /> CLEAR
              </Button>
            )}
          </div>
          <div className="mt-3 max-h-72 space-y-1.5 overflow-y-auto pr-1">
            {picked.length === 0 && <p className="py-6 text-center text-xs text-white/35">Pick teams from the search list</p>}
            {picked.map((t, i) => (
              <div key={t.team_id} className="flex items-center gap-2 rounded-xl border border-white/10 bg-black/10 px-3 py-2">
                <span className="w-7 shrink-0 font-black tabular-nums text-primary">{i + 1}</span>
                <div className="min-w-0 flex-1">
                  <p className="truncate text-xs font-semibold">{t.team_name}</p>
                  <p className="font-mono text-[10px] tracking-widest text-primary/60">{t.team_id}</p>
                </div>
                <Button size="icon" variant="ghost" className="h-7 w-7" onClick={() => move(i, -1)}><ArrowUp className="h-3.5 w-3.5" /></Button>
                <Button size="icon" variant="ghost" className="h-7 w-7" onClick={() => move(i, 1)}><ArrowDown className="h-3.5 w-3.5" /></Button>
                <Button size="icon" variant="ghost" className="h-7 w-7" onClick={() => remove(t.team_id)}><X className="h-3.5 w-3.5" /></Button>
              </div>
            ))}
          </div>
        </Card>

        <Card className="rounded-3xl border-white/10 bg-white/[.025] p-5">
          <p className="text-[10px] font-bold uppercase tracking-[.3em] text-white/40">Show control</p>
          <div className="mt-3 grid gap-2 text-xs text-white/60 sm:grid-cols-2">
            <p>Revealed <span className="font-black text-white">{r.revealed}/{r.entries.length || 0}</span> · phase <span className="uppercase text-primary">{r.phase}</span></p>
            <p>On screen: <span className="text-white">{current ? `#${current.position} ${current.teamId}` : "—"}</span></p>
            <p className="sm:col-span-2">Next up: <span className="text-white">{upcoming ? `${upcoming.position} place · ${upcoming.teamId}` : "—"}</span></p>
          </div>
          <div className="mt-4 flex flex-wrap gap-2">
            <Button disabled={busy !== null} onClick={start} className="rounded-xl"><Play className="mr-2 h-4 w-4" /> START REVEAL</Button>
            <Button disabled={busy !== null || !live} variant="outline" className="rounded-xl border-white/10"
              onClick={() => void run("Reveal next", () => revealNextRank(state, email))}>REVEAL NEXT</Button>
            <Button disabled={busy !== null || !live} variant="outline" className="rounded-xl border-white/10"
              onClick={() => void run("Previous", () => revealPreviousRank(state, email))}>BACK</Button>
            <Button disabled={busy !== null || !live} variant="outline" className="rounded-xl border-white/10"
              onClick={() => void run("Restart reveal", () => jumpToRank(state, 0, email))}><RotateCcw className="mr-2 h-4 w-4" /> RESTART</Button>
            <Button disabled={busy !== null || !live} variant="outline" className="rounded-xl border-white/10"
              onClick={() => void run("Show full board", () => jumpToRank(state, r.entries.length, email))}>SHOW FULL BOARD</Button>
            <Button disabled={busy !== null || !live} variant="outline" className="rounded-xl border-white/10"
              onClick={() => void run("End rankings", () => endRankingShow(state, email))}><Square className="mr-2 h-4 w-4" /> END</Button>
          </div>
          <div className="mt-4 flex flex-wrap items-center gap-2 text-[11px] text-white/45">
            <span>Preview:</span>
            <a href="/rankings" target="_blank" rel="noreferrer" className="rounded-lg border border-white/10 px-2 py-1 hover:border-primary/50">/rankings</a>
            <a href="/broadcast/rankings" target="_blank" rel="noreferrer" className="rounded-lg border border-white/10 px-2 py-1 hover:border-primary/50">/broadcast/rankings (OBS)</a>
            <Button size="sm" variant="ghost" className="ml-auto h-7 text-[10px]"
              onClick={() => void run("Toggle rankings graphic", () => patchBroadcastState(state, { ranking: { visible: !r.visible } }, email))}>
              {r.visible ? "HIDE GRAPHIC" : "SHOW GRAPHIC"}
            </Button>
          </div>
        </Card>
      </div>
    </div>
  );
}
