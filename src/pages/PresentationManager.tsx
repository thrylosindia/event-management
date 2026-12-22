import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { supabase } from "@/integrations/supabase/client";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Button } from "@/components/ui/button";
import { toast } from "sonner";
import { confirmDialog } from "@/lib/dialogs";
import { Lock } from "lucide-react";
import { LogOut, FileDown, Save, ExternalLink, EyeOff } from "lucide-react";
import { exportMarksheetPdf } from "@/lib/marksheet-pdf";
import { fileViewUrl } from "@/lib/file-link";

type Item = { code: string; file_url: string | null; file_type: string | null; marks: Record<string, number>; remarks: string | null };

/** Blind evaluation: evaluators see only anonymous codes, never team or file identity. */
const PresentationManager = () => {
  const navigate = useNavigate();
  const [email, setEmail] = useState("");
  const [criteria, setCriteria] = useState<any[]>([]);
  const [items, setItems] = useState<Item[]>([]);
  const [draft, setDraft] = useState<Record<string, Record<string, string>>>({});
  const [notes, setNotes] = useState<Record<string, string>>({});
  const [search, setSearch] = useState("");
  const [view, setView] = useState<"all" | "pending" | "locked">("all");
  const [ready, setReady] = useState(false);
  const [released, setReleased] = useState<boolean | null>(null);
  const [round, setRound] = useState<number>(1);
  const [preview, setPreview] = useState<string | null>(null);
  const [checks, setChecks] = useState<Record<string, string[]>>(() => { try { return JSON.parse(localStorage.getItem("pm-checks") || "{}"); } catch { return {}; } });
  const CHECKS = ["File opens", "Problem is clear", "Solution explained", "Feasible / realistic", "Slides well designed"];
  const toggleCheck = (code: string, c: string) => setChecks((p) => { const cur = p[code] || []; const n = { ...p, [code]: cur.includes(c) ? cur.filter((x) => x !== c) : [...cur, c] }; localStorage.setItem("pm-checks", JSON.stringify(n)); return n; });
  const goNext = (after?: string) => { const n = items.find((i) => i.code !== after && !isLocked(i.code)); if (!n) return toast.success("All codes are marked"); setView("all"); setSearch(""); setTimeout(() => document.getElementById(`code-${n.code}`)?.scrollIntoView({ behavior: "smooth", block: "start" }), 80); };

  useEffect(() => { init(); }, []);

  const init = async () => {
    const { data: { user } } = await supabase.auth.getUser();
    if (!user?.email) { navigate("/presentation-login"); return; }
    setEmail(user.email.toLowerCase());
    const ok = await load();
    if (!ok) { await supabase.auth.signOut(); navigate("/not-found", { replace: true }); return; }
    supabase.rpc("results_released" as any).then(({ data }) => setReleased(!!data));
    setReady(true);
  };

  const load = async () => {
    const [{ data, error }, c] = await Promise.all([
      supabase.rpc("evaluator_submissions" as any),
      supabase.from("evaluation_criteria" as any).select("*").eq("active", true).order("display_order"),
    ]);
    const res = data as any;
    if (error || !res?.success) { toast.error(res?.error || error?.message || "No presentation access"); return false; }
    const crit = ((c.data as any[]) || []).map((x) => ({ ...x, round: Number(x.round || 1) }));
    setCriteria(crit);
    setRound((prev) => (crit.some((x) => x.round === prev) ? prev : Number(crit[0]?.round || 1)));
    setItems(res.items || []);
    return true;
  };

  const markFor = (code: string, critId: string) => {
    const d = draft[code]?.[critId];
    if (d !== undefined) return d;
    const v = items.find((i) => i.code === code)?.marks?.[critId];
    return v === undefined || v === null ? "" : String(v);
  };
  const noteFor = (code: string) => notes[code] ?? items.find((i) => i.code === code)?.remarks ?? "";

  const rounds = [1];
  const roundCriteria = criteria.filter((c) => Number(c.round || 1) === 1);
  const isLocked = (code: string) => { const m = items.find((i) => i.code === code)?.marks || {}; return roundCriteria.some((c) => m[c.id] !== undefined && m[c.id] !== null); };
  const extFor = (t?: string | null) => { t = (t || "").toLowerCase(); return t.includes("pdf") ? ".pdf" : t.includes("presentationml") ? ".pptx" : t.includes("powerpoint") ? ".ppt" : t.includes("png") ? ".png" : t.includes("jpeg") || t.includes("jpg") ? ".jpg" : t.includes("webp") ? ".webp" : ".pdf"; };
  const roundMax = roundCriteria.reduce((s, c) => s + Number(c.max_marks || 0), 0);
  const roundTotal = (code: string) => roundCriteria.reduce((s, c) => s + (Number(markFor(code, c.id)) || 0), 0);

  const save = async (code: string) => {
    if (isLocked(code)) { toast.error("Already marked and locked"); return; }
    const marks: Record<string, number> = {};
    for (const c of roundCriteria) {
      const v = Number(markFor(code, c.id) || 0);
      if (v < 0 || v > Number(c.max_marks)) { toast.error(`${c.name}: marks must be 0–${c.max_marks}`); return; }
      marks[c.id] = v;
    }
    const total = Object.values(marks).reduce((a, b) => a + b, 0);
    if (!(await confirmDialog(`${code} · Round 1\nTotal: ${total} / ${roundMax}\n\nOnce locked, these marks cannot be edited.`, { title: "Lock these marks?", confirmLabel: "Lock marks", destructive: false }))) return;
    const { data, error } = await supabase.rpc("save_coded_evaluation" as any, { _code: code, _marks: marks, _remarks: noteFor(code) });
    const res = data as any;
    if (error || !res?.success) { toast.error(res?.error || error?.message || "Save failed"); return; }
    toast.success("Marks locked — moving to next pending");
    setDraft((p) => ({ ...p, [code]: {} }));
    await load();
    goNext(code);
  };

  const exportPdf = () =>
    exportMarksheetPdf({
      criteria: roundCriteria.map((c) => ({ id: c.id, name: c.name, max_marks: c.max_marks })),
      rows: items.map((i) => ({
        team_id: i.code, team_name: "Anonymous submission", team_leader: "—",
        marks: Object.fromEntries(roundCriteria.map((c) => [c.id, Number(markFor(i.code, c.id)) || 0])),
      })),
      title: `Blind Evaluation Marksheet — Round ${round}`,
      subtitle: `Evaluator: ${email} • ${items.length} coded submissions`,
      fileName: `aarambhathon-blind-marksheet-round-${round}.pdf`,
    });

  const filtered = items.filter((i) => (!search || i.code.toLowerCase().includes(search.toLowerCase())) && (view === "all" || (view === "locked") === isLocked(i.code)));
  const lockedCount = items.filter((i) => isLocked(i.code)).length;

  if (!ready) return <div className="min-h-screen flex items-center justify-center text-muted-foreground">Loading…</div>;

  return (
    <div className="min-h-screen py-8 px-4">
      <div className="container mx-auto max-w-5xl space-y-6">
        <div className="flex flex-wrap justify-between items-center gap-3">
          <div>
            <h1 className="text-3xl font-bold glow-text-primary">Presentation Manager</h1>
            <p className="text-sm text-muted-foreground">{email} • {items.length} coded submissions</p>
          </div>
          <div className="flex items-center gap-2">
            {released !== null && (
              <span className={`text-xs px-3 py-1.5 rounded-full font-semibold ${released ? "bg-secondary/20 text-secondary" : "bg-accent/10 text-accent"}`}>
                {released ? "Results LIVE" : "Draft — not public"}
              </span>
            )}
            <Button variant="outline" onClick={exportPdf} disabled={!items.length}><FileDown className="mr-2 h-4 w-4" /> Export</Button>
            <Button variant="outline" onClick={async () => { await supabase.auth.signOut(); navigate("/presentation-login"); }}>
              <LogOut className="mr-2 h-4 w-4" /> Logout
            </Button>
          </div>
        </div>

        <Card className="p-4 flex items-center gap-3 border-primary/30 bg-primary/5">
          <EyeOff className="h-5 w-5 text-primary shrink-0" />
          <p className="text-sm text-muted-foreground">Blind evaluation — team names, members and file names are hidden. Judge only the content.</p>
        </Card>

        {rounds.length > 0 && (
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-xs uppercase tracking-wider text-muted-foreground mr-1">Round</span>
            {rounds.map((rd) => (
              <Button key={rd} size="sm" variant={round === rd ? "default" : "outline"} onClick={() => setRound(rd)}>Round {rd}</Button>
            ))}
            <span className="text-xs text-muted-foreground ml-1">Max {roundMax} marks</span>
          </div>
        )}

        <Card className="p-4 space-y-2">
          <div className="flex justify-between text-sm"><span>Progress</span><span className="font-semibold text-primary">{lockedCount} / {items.length} locked</span></div>
          <div className="h-2 rounded-full bg-muted overflow-hidden"><div className="h-full bg-primary transition-all" style={{ width: `${items.length ? (lockedCount / items.length) * 100 : 0}%` }} /></div>
        </Card>
        <div className="flex flex-wrap items-center gap-2">
          <Input placeholder="Search code (e.g. EVAL-7K3Q)…" value={search} onChange={(e) => setSearch(e.target.value)} className="max-w-md" />
          {(["all", "pending", "locked"] as const).map((v) => (
            <Button key={v} size="sm" variant={view === v ? "default" : "outline"} onClick={() => setView(v)} className="capitalize">{v}</Button>
          ))}
          <Button size="sm" variant="secondary" onClick={() => goNext()}>Next pending code</Button>
        </div>

        {items.length === 0 && <Card className="p-8 text-center text-muted-foreground">No submissions assigned to you yet.</Card>}

        {filtered.map((i) => (
          <Card key={i.code} id={`code-${i.code}`} className="p-5 space-y-4 scroll-mt-24">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <p className="font-mono text-xl font-bold text-primary">{i.code}</p>
              <div className="flex items-center gap-3">
                <span className="text-sm font-semibold text-primary">Round {round}: {roundTotal(i.code)}/{roundMax}</span>
                {i.file_url ? (
                  <>
                    <Button size="sm" variant={preview === i.code ? "default" : "secondary"} onClick={() => setPreview(preview === i.code ? null : i.code)}>{preview === i.code ? "Hide preview" : "Preview here"}</Button>
                    <a href={fileViewUrl(i.file_url, `${i.code}${extFor(i.file_type)}`)} target="_blank" rel="noreferrer">
                      <Button size="sm" variant="outline"><ExternalLink className="h-3 w-3 mr-1" /> Open</Button>
                    </a>
                  </>
                ) : <span className="text-xs text-destructive">No submission</span>}
              </div>
            </div>
            {preview === i.code && i.file_url && (
              <div className="overflow-hidden rounded-lg border border-border/50 bg-background">
                {extFor(i.file_type) === ".pdf"
                  ? <iframe title={`Preview ${i.code}`} src={fileViewUrl(i.file_url, `${i.code}.pdf`)} className="h-[70vh] w-full" />
                  : /\.(png|jpg|webp)$/.test(extFor(i.file_type)) ? <img src={fileViewUrl(i.file_url, `${i.code}${extFor(i.file_type)}`)} alt="" className="mx-auto max-h-[70vh]" />
                  : <p className="p-4 text-sm text-muted-foreground">PowerPoint files can't be previewed here — use Open to download and view.</p>}
              </div>
            )}
            <div className="flex flex-wrap gap-2">
              {CHECKS.map((c) => { const on = (checks[i.code] || []).includes(c); return (
                <button key={c} type="button" onClick={() => toggleCheck(i.code, c)} className={`rounded-full border px-3 py-1 text-xs ${on ? "border-primary bg-primary/15 text-primary" : "border-border text-muted-foreground"}`}>{on ? "✓ " : ""}{c}</button>
              ); })}
            </div>
            <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
              {roundCriteria.map((c) => (
                <div key={c.id}>
                  <label className="text-xs text-muted-foreground">{c.name} / {c.max_marks}</label>
                  <Input type="number" min={0} max={c.max_marks} disabled={isLocked(i.code)} value={markFor(i.code, c.id)}
                    onChange={(e) => setDraft((p) => ({ ...p, [i.code]: { ...(p[i.code] || {}), [c.id]: e.target.value } }))} />
                </div>
              ))}
              {!roundCriteria.length && <p className="text-sm text-muted-foreground col-span-full">No criteria for round {round} yet.</p>}
            </div>
            <Textarea placeholder="Remarks (optional)" disabled={isLocked(i.code)} value={noteFor(i.code)} onChange={(e) => setNotes((p) => ({ ...p, [i.code]: e.target.value }))} />
            {isLocked(i.code)
              ? <p className="flex items-center gap-2 text-sm font-semibold text-primary"><Lock className="h-4 w-4" /> Marks locked</p>
              : <Button onClick={() => save(i.code)} disabled={!roundCriteria.length}><Lock className="h-4 w-4 mr-2" /> Lock marks</Button>}
          </Card>
        ))}
      </div>
    </div>
  );
};

export default PresentationManager;
