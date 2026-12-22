import { useEffect, useMemo, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { promptDialog } from "@/lib/dialogs";
import { toast } from "sonner";
import { History, Lock, Pencil } from "lucide-react";

/** Admin-only correction of locked evaluator marks. Every change is logged server-side. */
const EvaluationCorrections = () => {
  const [rows, setRows] = useState<any[]>([]);
  const [crit, setCrit] = useState<Record<string, any>>({});
  const [log, setLog] = useState<any[]>([]);
  const [q, setQ] = useState("");
  const [edit, setEdit] = useState<Record<string, string>>({});

  const load = async () => {
    const [e, c, l] = await Promise.all([
      supabase.from("team_evaluations" as any).select("*").like("evaluated_by", "%@%").order("team_id"),
      supabase.from("evaluation_criteria" as any).select("id,name,max_marks"),
      supabase.from("evaluation_change_log" as any).select("*").order("created_at", { ascending: false }).limit(100),
    ]);
    setRows((e.data as any[]) || []);
    setCrit(Object.fromEntries(((c.data as any[]) || []).map((x) => [x.id, x])));
    setLog((l.data as any[]) || []);
  };
  useEffect(() => { load(); }, []);

  const filtered = useMemo(() => rows.filter((r) => !q || r.team_id.toLowerCase().includes(q.toLowerCase())), [rows, q]);
  const key = (r: any) => `${r.team_id}:${r.criterion_id}`;

  const save = async (r: any) => {
    const v = Number(edit[key(r)]);
    if (Number.isNaN(v)) return toast.error("Enter a number");
    if (v === Number(r.marks)) return toast.info("No change");
    const reason = await promptDialog(`Change ${crit[r.criterion_id]?.name || "criterion"} for ${r.team_id} from ${r.marks} to ${v}. Reason (required):`, "", { title: "Reason for correction", confirmLabel: "Save change" });
    if (!reason?.trim()) return;
    const { data, error } = await supabase.rpc("admin_update_evaluation" as any, { _team_id: r.team_id, _criterion_id: r.criterion_id, _marks: v, _remarks: r.remarks, _reason: reason });
    const res = data as any;
    if (error || !res?.success) return toast.error(res?.error || error?.message || "Failed");
    toast.success("Marks corrected and logged");
    setEdit((p) => ({ ...p, [key(r)]: "" }));
    load();
  };

  return (
    <Card className="space-y-4 p-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h3 className="flex items-center gap-2 text-lg font-bold"><Lock className="h-5 w-5 text-primary" />Locked presentation marks</h3>
        <Input className="max-w-xs" placeholder="Filter by Team ID" value={q} onChange={(e) => setQ(e.target.value)} />
      </div>
      <p className="text-xs text-muted-foreground">Evaluators can't change marks once they're locked. Only admins can correct them here, and every change is recorded.</p>
      <div className="max-h-[420px] overflow-auto rounded-lg border border-border/50">
        <table className="w-full text-sm">
          <thead className="sticky top-0 bg-card text-left text-xs text-muted-foreground">
            <tr><th className="p-2">Team</th><th className="p-2">Criterion</th><th className="p-2">Marks</th><th className="p-2">Evaluator</th><th className="p-2">Correct</th></tr>
          </thead>
          <tbody>
            {filtered.map((r) => (
              <tr key={key(r)} className="border-t border-border/40">
                <td className="p-2 font-mono">{r.team_id}</td>
                <td className="p-2">{crit[r.criterion_id]?.name || "—"}</td>
                <td className="p-2 font-bold">{r.marks}<span className="text-muted-foreground">/{crit[r.criterion_id]?.max_marks ?? "?"}</span></td>
                <td className="p-2 text-xs text-muted-foreground">{r.evaluated_by}</td>
                <td className="p-2">
                  <div className="flex gap-1">
                    <Input type="number" className="h-8 w-20" placeholder={String(r.marks)} value={edit[key(r)] ?? ""} onChange={(e) => setEdit((p) => ({ ...p, [key(r)]: e.target.value }))} />
                    <Button size="sm" variant="outline" onClick={() => save(r)}><Pencil className="h-3 w-3" /></Button>
                  </div>
                </td>
              </tr>
            ))}
            {!filtered.length && <tr><td colSpan={5} className="p-4 text-center text-muted-foreground">No locked marks yet.</td></tr>}
          </tbody>
        </table>
      </div>
      <div>
        <h4 className="mb-2 flex items-center gap-2 font-semibold"><History className="h-4 w-4 text-primary" />Change log</h4>
        <ul className="max-h-60 space-y-2 overflow-auto text-sm">
          {log.map((l) => (
            <li key={l.id} className="rounded-lg border border-border/40 bg-background/30 p-2">
              <span className="font-mono">{l.team_id}</span> · {crit[l.criterion_id]?.name || "criterion"}: <b>{l.old_marks}</b> → <b className="text-primary">{l.new_marks}</b>
              <p className="text-xs text-muted-foreground">{l.changed_by} · {new Date(l.created_at).toLocaleString("en-IN")} · {l.reason}</p>
            </li>
          ))}
          {!log.length && <p className="text-xs text-muted-foreground">No changes yet.</p>}
        </ul>
      </div>
    </Card>
  );
};

export default EvaluationCorrections;
