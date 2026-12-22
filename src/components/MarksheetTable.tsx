import { useEffect, useMemo, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { toast } from "sonner";
import { Table2, Save, RefreshCw, FileDown, Loader2 } from "lucide-react";
import { exportMarksheetPdf } from "@/lib/marksheet-pdf";

interface BackfillReport {
  updated_count: number;
  skipped_count: number;
  updated: any[];
  skipped: any[];
}

/**
 * Spreadsheet-style marksheet: every team as a row, every active criterion as
 * an editable column, live totals, one-click save of changed cells, a branded
 * PDF export and the admin re-sync (backfill) with a per-team report.
 */
const MarksheetTable = () => {
  const [teams, setTeams] = useState<any[]>([]);
  const [criteria, setCriteria] = useState<any[]>([]);
  const [marks, setMarks] = useState<Record<string, Record<string, string>>>({});
  const [dirty, setDirty] = useState<Set<string>>(new Set());
  const [search, setSearch] = useState("");
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [backfilling, setBackfilling] = useState(false);
  const [report, setReport] = useState<BackfillReport | null>(null);

  useEffect(() => { load(); }, []);

  const load = async () => {
    setLoading(true);
    const [t, c, e] = await Promise.all([
      supabase.from("teams").select("team_id, team_name, team_leader, marks, result_grade").order("team_id"),
      supabase.from("evaluation_criteria" as any).select("*").eq("active", true).order("display_order"),
      supabase.from("team_evaluations" as any).select("team_id, criterion_id, marks"),
    ]);
    const grid: Record<string, Record<string, string>> = {};
    ((e.data as any[]) || []).forEach((row) => {
      grid[row.team_id] = grid[row.team_id] || {};
      grid[row.team_id][row.criterion_id] = String(row.marks ?? "");
    });
    setTeams((t.data as any[]) || []);
    setCriteria((c.data as any[]) || []);
    setMarks(grid);
    setDirty(new Set());
    setLoading(false);
  };

  const maxTotal = criteria.reduce((s, c) => s + (Number(c.max_marks) || 0), 0);

  const setCell = (teamId: string, critId: string, value: string) => {
    setMarks((prev) => ({ ...prev, [teamId]: { ...(prev[teamId] || {}), [critId]: value } }));
    setDirty((prev) => new Set(prev).add(`${teamId}|${critId}`));
  };

  const totalOf = (teamId: string) =>
    criteria.reduce((s, c) => s + (Number(marks[teamId]?.[c.id]) || 0), 0);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return teams;
    return teams.filter(
      (t) =>
        t.team_id?.toLowerCase().includes(q) ||
        t.team_name?.toLowerCase().includes(q) ||
        t.team_leader?.toLowerCase().includes(q),
    );
  }, [teams, search]);

  const saveChanges = async () => {
    if (!dirty.size) { toast.info("Nothing to save"); return; }
    setSaving(true);
    const { data: { user } } = await supabase.auth.getUser();
    const rows = [...dirty].map((key) => {
      const [team_id, criterion_id] = key.split("|");
      return {
        team_id,
        criterion_id,
        marks: Number(marks[team_id]?.[criterion_id]) || 0,
        evaluated_by: user?.email || "coordinator",
      };
    });
    const invalid = rows.find((r) => {
      const c = criteria.find((x) => x.id === r.criterion_id);
      return r.marks < 0 || (c && r.marks > Number(c.max_marks));
    });
    if (invalid) {
      setSaving(false);
      toast.error(`Marks for ${invalid.team_id} exceed the criterion maximum`);
      return;
    }
    const { error } = await supabase
      .from("team_evaluations" as any)
      .upsert(rows as any, { onConflict: "team_id,criterion_id" });
    setSaving(false);
    if (error) { toast.error(error.message); return; }
    toast.success(`Saved ${rows.length} mark${rows.length > 1 ? "s" : ""}`);
    await load();
  };

  const runBackfill = async () => {
    setBackfilling(true);
    const { data, error } = await supabase.rpc("backfill_result_totals_and_grades" as any);
    setBackfilling(false);
    if (error) { toast.error(error.message); return; }
    const res = data as any;
    if (!res?.success) { toast.error(res?.error || "Backfill refused"); return; }
    setReport(res);
    toast.success(`Re-sync complete — ${res.updated_count} updated, ${res.skipped_count} skipped`);
    load();
  };

  const exportPdf = () =>
    exportMarksheetPdf({
      subtitle: `${filtered.length} teams • max ${maxTotal} marks`,
      criteria: criteria.map((c) => ({ id: c.id, name: c.name, max_marks: c.max_marks })),
      rows: filtered.map((t) => ({
        team_id: t.team_id,
        team_name: t.team_name,
        team_leader: t.team_leader,
        marks: Object.fromEntries(criteria.map((c) => [c.id, Number(marks[t.team_id]?.[c.id]) || 0])),
      })),
    });

  return (
    <Card className="coordinator-card p-6">
      <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
        <div className="flex items-center gap-3">
          <Table2 className="h-6 w-6 text-primary" />
          <div>
            <h2 className="text-xl font-bold">Marksheet</h2>
            <p className="text-xs text-muted-foreground">
              Edit any cell and save — totals and grades stay in sync automatically.
            </p>
          </div>
        </div>
        <div className="flex flex-wrap gap-2">
          <Button variant="outline" onClick={load} disabled={loading}>
            <RefreshCw className="mr-2 h-4 w-4" /> Refresh
          </Button>
          <Button variant="outline" onClick={exportPdf} disabled={!criteria.length}>
            <FileDown className="mr-2 h-4 w-4" /> Export PDF
          </Button>
          <Button variant="outline" onClick={runBackfill} disabled={backfilling}>
            {backfilling ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <RefreshCw className="mr-2 h-4 w-4" />}
            Re-sync totals & grades
          </Button>
          <Button onClick={saveChanges} disabled={saving || !dirty.size}>
            <Save className="mr-2 h-4 w-4" /> {saving ? "Saving…" : `Save${dirty.size ? ` (${dirty.size})` : ""}`}
          </Button>
        </div>
      </div>

      <Input
        placeholder="Search teams…"
        value={search}
        onChange={(e) => setSearch(e.target.value)}
        className="mb-4 max-w-md"
      />

      {loading ? (
        <p className="text-sm text-muted-foreground py-8 text-center">Loading marksheet…</p>
      ) : !criteria.length ? (
        <p className="text-sm text-muted-foreground py-8 text-center">
          Add evaluation criteria first from the Evaluation section.
        </p>
      ) : (
        <div className="overflow-x-auto rounded-xl border">
          <table className="w-full text-sm">
            <thead className="bg-primary/10">
              <tr>
                <th className="text-left p-3 font-semibold sticky left-0 bg-primary/10 min-w-[190px]">Team</th>
                {criteria.map((c) => (
                  <th key={c.id} className="p-3 font-semibold text-center whitespace-nowrap">
                    {c.name}
                    <span className="block text-[10px] font-normal text-muted-foreground">max {c.max_marks}</span>
                  </th>
                ))}
                <th className="p-3 font-semibold text-center">Total<span className="block text-[10px] font-normal text-muted-foreground">of {maxTotal}</span></th>
                <th className="p-3 font-semibold text-center">Grade</th>
              </tr>
            </thead>
            <tbody>
              {filtered.map((t) => (
                <tr key={t.team_id} className="border-t hover:bg-primary/5">
                  <td className="p-3 sticky left-0 bg-card">
                    <p className="font-mono text-xs text-primary">{t.team_id}</p>
                    <p className="font-medium truncate max-w-[220px]">{t.team_name}</p>
                  </td>
                  {criteria.map((c) => {
                    const key = `${t.team_id}|${c.id}`;
                    return (
                      <td key={c.id} className="p-2 text-center">
                        <Input
                          type="number"
                          min={0}
                          max={c.max_marks}
                          value={marks[t.team_id]?.[c.id] ?? ""}
                          onChange={(e) => setCell(t.team_id, c.id, e.target.value)}
                          className={`h-9 w-20 mx-auto text-center ${dirty.has(key) ? "border-primary ring-1 ring-primary/40" : ""}`}
                        />
                      </td>
                    );
                  })}
                  <td className="p-3 text-center font-bold text-primary">{totalOf(t.team_id)}</td>
                  <td className="p-3 text-center">{t.result_grade || "—"}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {report && (
        <div className="mt-5 grid gap-4 md:grid-cols-2">
          <div className="p-4 rounded-xl border border-primary/25 bg-primary/5">
            <p className="font-semibold mb-2">Updated ({report.updated_count})</p>
            <div className="space-y-1 max-h-52 overflow-y-auto text-xs text-muted-foreground">
              {report.updated.map((u) => (
                <p key={u.team_id}>
                  <span className="font-mono text-primary">{u.team_id}</span> {u.team_name} — total{" "}
                  {u.old_total ?? "—"} → {u.new_total ?? "—"}, grade {u.old_grade ?? "—"} → {u.new_grade ?? "—"}
                </p>
              ))}
              {!report.updated.length && <p>No teams needed changes.</p>}
            </div>
          </div>
          <div className="p-4 rounded-xl border bg-muted/20">
            <p className="font-semibold mb-2">Skipped ({report.skipped_count})</p>
            <div className="space-y-1 max-h-52 overflow-y-auto text-xs text-muted-foreground">
              {report.skipped.map((s) => (
                <p key={s.team_id}>
                  <span className="font-mono">{s.team_id}</span> {s.team_name} — {s.reason}
                </p>
              ))}
              {!report.skipped.length && <p>Nothing skipped.</p>}
            </div>
          </div>
        </div>
      )}
    </Card>
  );
};

export default MarksheetTable;
