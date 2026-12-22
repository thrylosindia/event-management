import { useEffect, useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { toast } from "sonner";
import { Trophy, Loader2, Save, Eye, EyeOff, Upload } from "lucide-react";
import { uploadToStorage } from "@/lib/telegram-upload";
import { DEFAULT_STATE, startRankingShow, type BroadcastState } from "@/lib/broadcast";
import { Tv } from "lucide-react";

type T = { team_id: string; team_name: string; is_finalist: boolean | null; is_winner: boolean | null; winner_rank: number | null; winner_photo_url: string | null };
const RANKS = [1, 2, 3] as const;
const LABEL: Record<number, string> = { 1: "1st Place", 2: "2nd Place", 3: "3rd Place" };

const WinnersDeclare = () => {
  const qc = useQueryClient();
  const [teams, setTeams] = useState<T[]>([]);
  const [pick, setPick] = useState<Record<number, string>>({});
  const [files, setFiles] = useState<Record<number, File | null>>({});
  const [published, setPublished] = useState<boolean | null>(null);
  const [busy, setBusy] = useState(false);

  const load = async () => {
    const [{ data }, { data: s }] = await Promise.all([
      supabase.from("teams").select("team_id, team_name, is_finalist, is_winner, winner_rank, winner_photo_url").order("team_id"),
      supabase.from("site_settings" as any).select("value").eq("key", "winners").maybeSingle(),
    ]);
    const list = (data || []) as T[];
    setTeams(list);
    const p: Record<number, string> = {};
    list.filter((t) => t.is_winner && t.winner_rank).forEach((t) => (p[t.winner_rank!] = t.team_id));
    setPick(p);
    setFiles({});
    setPublished((s as any)?.value?.published !== false);
  };
  useEffect(() => { load(); }, []);

  const finalists = teams.filter((t) => t.is_finalist);
  const options = finalists.length ? finalists : teams;

  const save = async () => {
    const chosen = RANKS.map((r) => pick[r]).filter(Boolean);
    if (new Set(chosen).size !== chosen.length) return toast.error("A team can only hold one position");
    setBusy(true);
    try {
      const prev = teams.filter((t) => t.is_winner).map((t) => t.team_id);
      if (prev.length) {
        const { error } = await supabase.from("teams").update({ is_winner: false, winner_rank: null }).in("team_id", prev);
        if (error) throw error;
      }
      for (const r of RANKS) {
        const id = pick[r];
        if (!id) continue;
        const patch: any = { is_winner: true, winner_rank: r };
        if (files[r]) patch.winner_photo_url = await uploadToStorage(files[r]!, `winners/${id}`);
        const { error } = await supabase.from("teams").update(patch).eq("team_id", id);
        if (error) throw error;
      }
      toast.success("Winners saved");
      qc.invalidateQueries({ queryKey: ["winners"] });
      load();
    } catch (e: any) { toast.error(e.message || "Save failed"); } finally { setBusy(false); }
  };

  const togglePublish = async () => {
    setBusy(true);
    const { error } = await supabase.rpc("set_winners_published" as any, { _published: !published });
    setBusy(false);
    if (error) return toast.error(error.message);
    setPublished(!published);
    qc.invalidateQueries({ queryKey: ["winners"] });
    toast.success(!published ? "Winners are now visible on the homepage" : "Winners hidden from the homepage");
  };

  return (
    <Card className="coordinator-card p-6 space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-2xl font-bold flex items-center gap-2"><Trophy className="h-6 w-6 text-primary" />Declare Winners</h2>
          <p className="text-sm text-muted-foreground">Pick finalists for the podium, upload team photos, then publish to the homepage.</p>
        </div>
        <div className="flex items-center gap-2">
          <span className={`rounded-full px-3 py-1 text-xs font-bold ${published ? "bg-primary/15 text-primary" : "bg-muted text-muted-foreground"}`}>{published ? "PUBLISHED" : "HIDDEN"}</span>
          <Button variant="outline" onClick={togglePublish} disabled={busy || published === null}>{published ? <><EyeOff className="mr-2 h-4 w-4" />Unpublish</> : <><Eye className="mr-2 h-4 w-4" />Publish</>}</Button>
        </div>
      </div>
      <div className="grid gap-4 md:grid-cols-3">
        {RANKS.map((r) => {
          const team = teams.find((t) => t.team_id === pick[r]);
          const preview = files[r] ? URL.createObjectURL(files[r]!) : team?.winner_photo_url;
          return (
            <div key={r} className="rounded-xl border border-primary/25 bg-background/30 p-4 space-y-3">
              <p className="font-['Orbitron'] text-sm font-black text-primary">{LABEL[r]}</p>
              <select className="w-full rounded-md border border-input bg-background px-3 py-2 text-sm" value={pick[r] || ""} onChange={(e) => setPick({ ...pick, [r]: e.target.value })}>
                <option value="">— None —</option>
                {options.map((t) => <option key={t.team_id} value={t.team_id}>{t.team_id} · {t.team_name}</option>)}
              </select>
              <label className="flex aspect-video cursor-pointer items-center justify-center overflow-hidden rounded-lg border border-dashed border-primary/30 bg-primary/5 text-xs text-muted-foreground">
                {preview ? <img src={preview} alt="" className="h-full w-full object-cover" /> : <span className="flex items-center gap-1"><Upload className="h-4 w-4" />Team photo</span>}
                <input type="file" accept="image/*" className="hidden" onChange={(e) => setFiles({ ...files, [r]: e.target.files?.[0] || null })} />
              </label>
            </div>
          );
        })}
      </div>
      {!finalists.length && <p className="text-xs text-muted-foreground">No finalists marked yet, so all teams are listed.</p>}
      <div className="flex flex-wrap gap-2">
      <Button variant="outline" disabled={busy} onClick={async () => {
        const entries = RANKS.map((r) => { const t = teams.find((x) => x.team_id === pick[r]); return t ? { position: r, teamId: t.team_id, teamName: t.team_name } : null; }).filter(Boolean) as any[];
        if (!entries.length) { toast.error("Pick and save winners first"); return; }
        try {
          const { data } = await supabase.from("broadcast_state" as any).select("state").eq("id", "live").maybeSingle();
          const cur = { ...DEFAULT_STATE, ...(((data as any)?.state) || {}) } as BroadcastState;
          await startRankingShow(cur, { title: "WINNERS", subtitle: "AARAMBHATHON 2.0", limit: entries.length, entries, autoSec: 8, auto: true }, "coordinator");
          toast.success("Winners podium is playing on /tv");
        } catch (e: any) { toast.error(e?.message || "Could not send to TV (broadcast access needed)"); }
      }}><Tv className="mr-2 h-4 w-4" />Show podium on TV</Button>
      <Button onClick={save} disabled={busy}>{busy ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <Save className="mr-2 h-4 w-4" />}Save winners</Button>
      </div>
    </Card>
  );
};

export default WinnersDeclare;
