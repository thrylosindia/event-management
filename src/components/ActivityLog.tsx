import { useEffect, useMemo, useState } from "react";
import { csvCell } from "@/lib/csv-safe";
import { supabase } from "@/integrations/supabase/client";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { History, RefreshCw, Download, Loader2 } from "lucide-react";

type Row = { id: string; actor_email: string | null; table_name: string; operation: string; row_key: string | null; old_data: any; new_data: any; created_at: string };

const OP_STYLE: Record<string, string> = {
  INSERT: "bg-primary/15 text-primary",
  UPDATE: "bg-secondary/20 text-secondary",
  DELETE: "bg-destructive/15 text-destructive",
  APPROVE: "bg-primary/15 text-primary",
  REJECT: "bg-destructive/15 text-destructive",
  SEND: "bg-accent/15 text-accent",
  OVERRIDE: "bg-destructive/15 text-destructive",
};

const PRESETS: { id: string; label: string; test: (r: Row) => boolean }[] = [
  { id: "people", label: "Team & member edits", test: (r) => ["teams", "member_credentials", "team_member_change_requests"].includes(r.table_name) },
  { id: "leader", label: "Leadership changes", test: (r) => r.table_name === "teams" && r.operation === "UPDATE" && !!r.old_data && !!r.new_data &&
      (r.old_data.team_leader !== r.new_data.team_leader || r.old_data.leader_email !== r.new_data.leader_email || r.old_data.leader_roll !== r.new_data.leader_roll) },
  { id: "emails", label: "Emails sent", test: (r) => r.table_name === "emails" },
  { id: "override", label: "Overrides", test: (r) => r.operation === "OVERRIDE" },
];

/** Field-level diff for UPDATE rows; skips noisy timestamp columns. */
const diff = (o: any, n: any) => {
  if (!o || !n) return [];
  return Object.keys({ ...o, ...n })
    .filter((k) => !["updated_at", "created_at"].includes(k) && JSON.stringify(o[k]) !== JSON.stringify(n[k]))
    .map((k) => ({ k, from: o[k], to: n[k] }));
};
const show = (v: any) => (v === null || v === undefined ? "—" : typeof v === "object" ? JSON.stringify(v).slice(0, 120) : String(v).slice(0, 120));

const ActivityLog = () => {
  const [rows, setRows] = useState<Row[]>([]);
  const [loading, setLoading] = useState(false);
  const [q, setQ] = useState("");
  const [actor, setActor] = useState("all");
  const [table, setTable] = useState("all");
  const [op, setOp] = useState("all");
  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");
  const [open, setOpen] = useState<string | null>(null);
  const [preset, setPreset] = useState<string | null>(null);
  const [admins, setAdmins] = useState<{ email: string; roles: string[]; actions: number; last_at: string | null }[]>([]);
  useEffect(() => { supabase.rpc("admin_activity_summary" as any).then(({ data }) => setAdmins(((data as any[]) || []))); }, []);

  const load = async () => {
    setLoading(true);
    let query = supabase.from("admin_activity_log" as any).select("*").order("created_at", { ascending: false }).limit(1000);
    if (from) query = query.gte("created_at", new Date(from).toISOString());
    if (to) query = query.lte("created_at", new Date(to + "T23:59:59").toISOString());
    let mails = supabase.from("email_audit" as any).select("id,template,recipient,subject,status,error,metadata,created_at").order("created_at", { ascending: false }).limit(1000);
    if (from) mails = mails.gte("created_at", new Date(from).toISOString());
    if (to) mails = mails.lte("created_at", new Date(to + "T23:59:59").toISOString());
    const [{ data }, { data: mailRows }] = await Promise.all([query, mails]);
    const mailLog: Row[] = ((mailRows as any[]) || []).map((m) => ({
      id: `mail-${m.id}`, actor_email: m.metadata?.by || m.metadata?.sent_by || "system", table_name: "emails",
      operation: "SEND", row_key: `${m.template} → ${m.recipient}`, old_data: null,
      new_data: { template: m.template, to: m.recipient, subject: m.subject, status: m.status, error: m.error, ...m.metadata }, created_at: m.created_at,
    }));
    setRows([...(((data as any[]) || []) as Row[]), ...mailLog].sort((a, b) => b.created_at.localeCompare(a.created_at)));
    setLoading(false);
  };
  useEffect(() => { load(); /* eslint-disable-next-line react-hooks/exhaustive-deps */ }, [from, to]);

  const actors = useMemo(() => [...new Set([...rows.map((r) => r.actor_email || "unknown"), ...admins.map((a) => a.email)])].sort(), [rows, admins]);
  const tables = useMemo(() => [...new Set(rows.map((r) => r.table_name))].sort(), [rows]);
  const presetTest = PRESETS.find((p) => p.id === preset)?.test;
  const filtered = rows.filter((r) =>
    (!presetTest || presetTest(r)) &&
    (actor === "all" || (r.actor_email || "unknown").toLowerCase() === actor.toLowerCase()) &&
    (table === "all" || r.table_name === table) &&
    (op === "all" || r.operation === op) &&
    (!q || `${r.row_key} ${r.actor_email} ${r.table_name} ${JSON.stringify(r.new_data || r.old_data)}`.toLowerCase().includes(q.toLowerCase())));

  const exportCsv = () => {
    const esc = csvCell;
    const lines = [["When", "Who", "Section", "Action", "Record", "Changes"].join(",")].concat(
      filtered.map((r) => [new Date(r.created_at).toLocaleString(), r.actor_email, r.table_name, r.operation, r.row_key,
        diff(r.old_data, r.new_data).map((d) => `${d.k}: ${show(d.from)} -> ${show(d.to)}`).join("; ")].map(esc).join(",")));
    const a = document.createElement("a");
    a.href = URL.createObjectURL(new Blob([lines.join("\n")], { type: "text/csv" }));
    a.download = `activity-log-${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
  };

  const sel = "h-10 rounded-md border border-input bg-background px-3 text-sm";

  return (
    <Card className="p-6 space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="flex items-center gap-2 text-2xl font-bold"><History className="h-6 w-6 text-primary" />Activity Log</h2>
          <p className="text-sm text-muted-foreground">Every change made from staff dashboards — who, when, what changed.</p>
        </div>
        <div className="flex gap-2">
          <Button variant="outline" onClick={exportCsv} disabled={!filtered.length}><Download className="mr-2 h-4 w-4" />CSV</Button>
          <Button variant="outline" onClick={load} disabled={loading}>{loading ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <RefreshCw className="mr-2 h-4 w-4" />}Refresh</Button>
        </div>
      </div>
      {admins.length > 0 && (
        <div className="space-y-2">
          <h3 className="font-semibold">Admins & staff ({admins.length})</h3>
          <div className="grid max-h-72 gap-2 overflow-y-auto sm:grid-cols-2 lg:grid-cols-3">
            {admins.map((a) => (
              <button key={a.email} onClick={() => setActor(actor === a.email ? "all" : a.email)} className={`rounded-lg border p-3 text-left text-sm transition ${actor === a.email ? "border-primary bg-primary/10" : "border-border/50 bg-background/30 hover:border-primary/40"}`}>
                <p className="truncate font-semibold">{a.email}</p>
                <p className="mt-1 flex flex-wrap gap-1">{(a.roles || []).map((r) => <span key={r} className="rounded bg-primary/15 px-1.5 py-0.5 text-[10px] uppercase text-primary">{r}</span>)}</p>
                <p className="mt-1 text-xs text-muted-foreground">{a.actions} action(s){a.last_at ? ` · last ${new Date(a.last_at).toLocaleString()}` : ""}</p>
              </button>
            ))}
          </div>
        </div>
      )}
      <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-6">
        <Input className="lg:col-span-2" placeholder="Search record, email, value…" value={q} onChange={(e) => setQ(e.target.value)} />
        <select className={sel} value={actor} onChange={(e) => setActor(e.target.value)}><option value="all">All staff</option>{actors.map((a) => <option key={a}>{a}</option>)}</select>
        <select className={sel} value={table} onChange={(e) => setTable(e.target.value)}><option value="all">All sections</option>{tables.map((t) => <option key={t}>{t}</option>)}</select>
        <select className={sel} value={op} onChange={(e) => setOp(e.target.value)}><option value="all">All actions</option><option>INSERT</option><option>UPDATE</option><option>DELETE</option><option>APPROVE</option><option>REJECT</option><option>SEND</option><option>OVERRIDE</option><option>AUTO_ALLOT</option></select>
        <div className="flex gap-1"><Input type="date" value={from} onChange={(e) => setFrom(e.target.value)} aria-label="From" /><Input type="date" value={to} onChange={(e) => setTo(e.target.value)} aria-label="To" /></div>
      </div>
      <div className="flex flex-wrap gap-2">
        {PRESETS.map((p) => (
          <Button key={p.id} size="sm" variant={preset === p.id ? "default" : "outline"} onClick={() => setPreset(preset === p.id ? null : p.id)}>{p.label}</Button>
        ))}
      </div>
      <p className="text-xs text-muted-foreground">{filtered.length} of {rows.length} entries (latest 1000 changes + 1000 emails)</p>
      <div className="max-h-[600px] space-y-2 overflow-y-auto">
        {filtered.map((r) => {
          const d = diff(r.old_data, r.new_data);
          return (
            <button key={r.id} onClick={() => setOpen(open === r.id ? null : r.id)} className="w-full rounded-lg border border-border/50 bg-background/30 p-3 text-left hover:border-primary/40">
              <div className="flex flex-wrap items-center gap-2 text-sm">
                <span className={`rounded px-2 py-0.5 text-xs font-bold ${OP_STYLE[r.operation] || ""}`}>{r.operation}</span>
                <span className="font-semibold">{r.table_name}</span>
                <span className="font-mono text-xs text-muted-foreground">{r.row_key}</span>
                <span className="ml-auto text-xs text-muted-foreground">{r.actor_email || "unknown"} · {new Date(r.created_at).toLocaleString()}</span>
              </div>
              {open === r.id && (
                <div className="mt-2 space-y-1 border-t border-border/40 pt-2 text-xs">
                  {r.operation === "UPDATE"
                    ? (d.length ? d.map((x) => <p key={x.k}><span className="font-semibold">{x.k}</span>: <span className="text-destructive">{show(x.from)}</span> → <span className="text-primary">{show(x.to)}</span></p>) : <p className="text-muted-foreground">No field changes.</p>)
                    : <pre className="whitespace-pre-wrap break-all text-muted-foreground">{JSON.stringify(r.new_data || r.old_data, null, 1).slice(0, 1500)}</pre>}
                </div>
              )}
            </button>
          );
        })}
        {!loading && !filtered.length && <p className="py-8 text-center text-sm text-muted-foreground">No activity matches these filters.</p>}
      </div>
    </Card>
  );
};

export default ActivityLog;
