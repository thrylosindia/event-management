import { useEffect, useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Play, Pause, RotateCcw, Plus, Timer } from "lucide-react";

/** Presentation countdown. Remembers the last chosen length on this device. */
const PitchTimer = ({ storageKey = "pitch-timer-min" }: { storageKey?: string }) => {
  const [mins, setMins] = useState(() => Number(localStorage.getItem(storageKey)) || 5);
  const [left, setLeft] = useState(mins * 60);
  const [running, setRunning] = useState(false);
  const ref = useRef<number>();

  useEffect(() => { localStorage.setItem(storageKey, String(mins)); }, [mins, storageKey]);
  useEffect(() => {
    if (!running) return;
    ref.current = window.setInterval(() => setLeft((l) => (l <= 1 ? (setRunning(false), 0) : l - 1)), 1000);
    return () => window.clearInterval(ref.current);
  }, [running]);

  const mm = String(Math.floor(left / 60)).padStart(2, "0");
  const ss = String(left % 60).padStart(2, "0");
  const warn = left <= 60;

  return (
    <div className="flex flex-wrap items-center gap-2 rounded-xl border border-primary/30 bg-primary/5 p-3">
      <Timer className="h-5 w-5 text-primary" />
      <span className={`font-mono text-3xl font-black tabular-nums ${left === 0 ? "text-destructive animate-pulse" : warn ? "text-destructive" : "text-primary"}`}>{mm}:{ss}</span>
      <Button size="sm" onClick={() => setRunning(!running)} disabled={left === 0}>{running ? <Pause className="h-4 w-4" /> : <Play className="h-4 w-4" />}</Button>
      <Button size="sm" variant="outline" onClick={() => { setRunning(false); setLeft(mins * 60); }}><RotateCcw className="h-4 w-4" /></Button>
      <Button size="sm" variant="outline" onClick={() => setLeft((l) => l + 60)}><Plus className="h-4 w-4" />1m</Button>
      <label className="ml-auto flex items-center gap-1 text-xs text-muted-foreground">Minutes
        <Input type="number" min={1} max={60} className="h-8 w-16" value={mins} onChange={(e) => { const v = Math.max(1, Math.min(60, Number(e.target.value) || 1)); setMins(v); if (!running) setLeft(v * 60); }} />
      </label>
    </div>
  );
};

export default PitchTimer;
