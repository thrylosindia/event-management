import { useEffect, useRef, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Slider } from "@/components/ui/slider";
import { Checkbox } from "@/components/ui/checkbox";
import { useToast } from "@/hooks/use-toast";
import { Play, Pause, RotateCcw, Send, Plus, Trash2 } from "lucide-react";
import { PresentationPreflight, PitchScriptBuilder, ParticipantResourceLibrary } from "@/components/ParticipantActions";

const Panel = ({ eyebrow, title, desc, children }: { eyebrow: string; title: string; desc: string; children: React.ReactNode }) => (
  <div className="h-full rounded-3xl border border-border bg-card/55 p-5 backdrop-blur-xl sm:p-6">
    <p className="mb-2 text-xs font-semibold uppercase tracking-[0.25em] text-accent">{eyebrow}</p>
    <h3 className="text-xl font-bold text-foreground sm:text-2xl">{title}</h3>
    <p className="mt-1 mb-5 text-sm text-muted-foreground">{desc}</p>
    {children}
  </div>
);

const useLocal = <T,>(key: string, init: T) => {
  const [v, setV] = useState<T>(() => {
    try { const s = localStorage.getItem(key); return s ? JSON.parse(s) : init; } catch { return init; }
  });
  useEffect(() => { try { localStorage.setItem(key, JSON.stringify(v)); } catch { /* ignore */ } }, [key, v]);
  return [v, setV] as const;
};

export const PitchTimer = () => {
  const [minutes, setMinutes] = useState(5);
  const [left, setLeft] = useState(300);
  const [running, setRunning] = useState(false);
  const ref = useRef<number>();
  useEffect(() => {
    if (!running) return;
    ref.current = window.setInterval(() => setLeft((l) => (l <= 1 ? (setRunning(false), 0) : l - 1)), 1000);
    return () => window.clearInterval(ref.current);
  }, [running]);
  const total = minutes * 60;
  const pct = total ? left / total : 0;
  const tone = pct > 0.4 ? "text-primary" : pct > 0.15 ? "text-accent" : "text-destructive";
  return (
    <Panel eyebrow="Practice" title="Pitch Timer" desc="Rehearse your presentation against the clock.">
      <div className={`text-center font-mono text-6xl font-bold tabular-nums ${tone}`}>
        {String(Math.floor(left / 60)).padStart(2, "0")}:{String(left % 60).padStart(2, "0")}
      </div>
      <div className="my-4 h-2 overflow-hidden rounded-full bg-muted">
        <div className="h-full bg-primary transition-all" style={{ width: `${pct * 100}%` }} />
      </div>
      <div className="mb-4 flex flex-wrap justify-center gap-2">
        {[3, 5, 7, 10].map((m) => (
          <Button key={m} size="sm" variant={minutes === m ? "default" : "outline"} onClick={() => { setMinutes(m); setLeft(m * 60); setRunning(false); }}>{m} min</Button>
        ))}
      </div>
      <div className="flex justify-center gap-2">
        <Button onClick={() => setRunning((r) => !r)} disabled={left === 0}>{running ? <Pause className="mr-2 h-4 w-4" /> : <Play className="mr-2 h-4 w-4" />}{running ? "Pause" : "Start"}</Button>
        <Button variant="outline" onClick={() => { setRunning(false); setLeft(total); }}><RotateCcw className="mr-2 h-4 w-4" />Reset</Button>
      </div>
      {left === 0 && <p className="mt-3 text-center text-sm font-semibold text-destructive">Time's up!</p>}
    </Panel>
  );
};

const CHECKS = [
  "Problem statement clearly defined",
  "Solution & unique value explained",
  "Tech stack / architecture slide",
  "Working demo or prototype screenshots",
  "Impact & feasibility covered",
  "Team member names & Team ID on title slide",
  "File is PPT/PDF and under size limit",
  "Rehearsed within time limit",
];

export const SubmissionChecklist = () => {
  const [done, setDone] = useLocal<boolean[]>("aar.checklist", CHECKS.map(() => false));
  const count = done.filter(Boolean).length;
  return (
    <Panel eyebrow="Prepare" title="Submission Readiness" desc="Tick off every item before you submit. Saved on this device.">
      <div className="mb-4 flex items-center gap-3">
        <div className="h-2 flex-1 overflow-hidden rounded-full bg-muted"><div className="h-full bg-primary transition-all" style={{ width: `${(count / CHECKS.length) * 100}%` }} /></div>
        <span className="text-sm font-semibold text-primary">{count}/{CHECKS.length}</span>
      </div>
      <div className="space-y-2">
        {CHECKS.map((c, i) => (
          <label key={c} className="flex cursor-pointer items-center gap-3 rounded-xl border border-border/60 px-3 py-2 text-sm hover:bg-muted/40">
            <Checkbox checked={!!done[i]} onCheckedChange={(v) => setDone(done.map((d, j) => (j === i ? !!v : d)))} />
            <span className={done[i] ? "text-muted-foreground line-through" : "text-foreground"}>{c}</span>
          </label>
        ))}
      </div>
      {count === CHECKS.length && <Button asChild className="mt-4 w-full"><a href="/submit-ppt">Ready — Submit PPT</a></Button>}
    </Panel>
  );
};

export const AskDoubt = () => {
  const { toast } = useToast();
  const [f, setF] = useState({ name: "", email: "", message: "" });
  const [busy, setBusy] = useState(false);
  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (f.name.trim().length < 2 || !/^\S+@\S+\.\S+$/.test(f.email) || f.message.trim().length < 5) {
      toast({ title: "Please fill all fields correctly", variant: "destructive" }); return;
    }
    setBusy(true);
    const { error } = await supabase.from("contact_messages").insert({ name: f.name.trim().slice(0, 100), email: f.email.trim().slice(0, 255), message: `[Doubt] ${f.message.trim().slice(0, 1000)}` });
    setBusy(false);
    if (error) { toast({ title: "Could not send", description: error.message, variant: "destructive" }); return; }
    toast({ title: "Doubt sent", description: "Our team will reply to your email." });
    setF({ name: "", email: "", message: "" });
  };
  return (
    <Panel eyebrow="Help" title="Ask a Doubt" desc="Stuck? Send your question straight to the organisers.">
      <form onSubmit={submit} className="space-y-3">
        <Input placeholder="Your name" maxLength={100} value={f.name} onChange={(e) => setF({ ...f, name: e.target.value })} />
        <Input type="email" placeholder="Email for reply" maxLength={255} value={f.email} onChange={(e) => setF({ ...f, email: e.target.value })} />
        <Textarea rows={4} placeholder="Your question…" maxLength={1000} value={f.message} onChange={(e) => setF({ ...f, message: e.target.value })} />
        <Button type="submit" className="w-full" disabled={busy}><Send className="mr-2 h-4 w-4" />{busy ? "Sending…" : "Send Doubt"}</Button>
      </form>
    </Panel>
  );
};

const CRITERIA = ["Innovation", "Feasibility", "Impact", "Technical depth", "Presentation"];

export const IdeaScorecard = () => {
  const [scores, setScores] = useLocal<number[]>("aar.idea", CRITERIA.map(() => 5));
  const avg = scores.reduce((a, b) => a + b, 0) / scores.length;
  const weakest = CRITERIA[scores.indexOf(Math.min(...scores))];
  return (
    <Panel eyebrow="Self-check" title="Idea Scorecard" desc="Rate your idea honestly to find where to improve.">
      <div className="space-y-4">
        {CRITERIA.map((c, i) => (
          <div key={c}>
            <div className="mb-1 flex justify-between text-sm"><span>{c}</span><span className="font-semibold text-primary">{scores[i]}/10</span></div>
            <Slider min={0} max={10} step={1} value={[scores[i]]} onValueChange={([v]) => setScores(scores.map((s, j) => (j === i ? v : s)))} />
          </div>
        ))}
      </div>
      <div className="mt-5 rounded-2xl border border-primary/30 bg-primary/10 p-4 text-sm">
        <p className="text-2xl font-bold text-primary">{avg.toFixed(1)} / 10</p>
        <p className="text-muted-foreground">Focus next on <span className="font-semibold text-foreground">{weakest}</span>.</p>
      </div>
    </Panel>
  );
};

type Task = { id: number; text: string; done: boolean };

export const HackathonPlanner = () => {
  const [tasks, setTasks] = useLocal<Task[]>("aar.planner", []);
  const [text, setText] = useState("");
  const add = () => { const t = text.trim(); if (!t) return; setTasks([...tasks, { id: Date.now(), text: t.slice(0, 120), done: false }]); setText(""); };
  return (
    <Panel eyebrow="Organise" title="My Hackathon Planner" desc="Your team's to-do list, saved on this device.">
      <div className="mb-3 flex gap-2">
        <Input placeholder="Add a task…" value={text} maxLength={120} onChange={(e) => setText(e.target.value)} onKeyDown={(e) => e.key === "Enter" && add()} />
        <Button size="icon" onClick={add} aria-label="Add task"><Plus className="h-4 w-4" /></Button>
      </div>
      <div className="max-h-64 space-y-2 overflow-y-auto">
        {tasks.length === 0 && <p className="text-sm text-muted-foreground">No tasks yet — add your first one.</p>}
        {tasks.map((t) => (
          <div key={t.id} className="flex items-center gap-3 rounded-xl border border-border/60 px-3 py-2 text-sm">
            <Checkbox checked={t.done} onCheckedChange={(v) => setTasks(tasks.map((x) => (x.id === t.id ? { ...x, done: !!v } : x)))} />
            <span className={`flex-1 ${t.done ? "text-muted-foreground line-through" : ""}`}>{t.text}</span>
            <button onClick={() => setTasks(tasks.filter((x) => x.id !== t.id))} aria-label="Delete task" className="text-muted-foreground hover:text-destructive"><Trash2 className="h-4 w-4" /></button>
          </div>
        ))}
      </div>
    </Panel>
  );
};

export const ParticipantToolkit = ({ isOn }: { isOn: (k: string) => boolean }) => {
  const items = [
    ["presentation_preflight", <PresentationPreflight key="file-check" />],
    ["pitch_script", <PitchScriptBuilder key="script" />],
    ["resource_library", <ParticipantResourceLibrary key="resources" />],
    ["pitch_timer", <PitchTimer key="p" />],
    ["submission_checklist", <SubmissionChecklist key="s" />],
    ["idea_validator", <IdeaScorecard key="i" />],
    ["schedule_planner", <HackathonPlanner key="h" />],
    ["ask_doubt", <AskDoubt key="a" />],
  ].filter(([k]) => isOn(k as string));
  if (!items.length) return null;
  return (
    <section id="participant-toolkit" className="scroll-mt-24 py-16 sm:py-24">
      <div className="container mx-auto px-4">
        <p className="mb-3 text-center text-xs font-semibold uppercase tracking-[0.25em] text-accent">Participant Toolkit</p>
        <h2 className="mb-10 text-center text-3xl font-bold glow-text-primary sm:text-5xl">Tools to Build & Pitch Better</h2>
        <div className="grid items-start gap-5 md:grid-cols-2 xl:grid-cols-3">{items.map(([, el]) => el)}</div>
      </div>
    </section>
  );
};

export default ParticipantToolkit;
