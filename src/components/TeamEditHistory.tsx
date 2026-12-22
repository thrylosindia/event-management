import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { History, Loader2 } from "lucide-react";

type Row = { id: string; actor_email: string | null; table_name: string; operation: string; old_data: Record<string, unknown> | null; new_data: Record<string, unknown> | null; created_at: string };

const IGNORE = new Set(["updated_at", "created_at", "public_member_details", "team_members", "id"]);
const LABELS: Record<string, string> = {
  team_name: "Team name", team_leader: "Leader", leader_email: "Leader email", leader_phone: "Leader phone", leader_roll: "Leader roll",
  member_details: "Members", team_logo_url: "Team logo", winner_photo_url: "Winner photo", is_finalist: "Finalist", is_winner: "Winner",
  winner_rank: "Winner rank", result_grade: "Grade", room_number: "Room", payment_status: "Payment status", payment_amount: "Payment amount",
  payment_transaction_id: "Transaction ID", payment_note: "Payment note", marks: "Marks", member_name: "Member name", member_email: "Member email",
  member_roll: "Member roll", member_photo_url: "Member photo", member_index: "Member position",
};

const show = (v: unknown) => {
  if (v === null || v === undefined || v === "") return "—";
  if (typeof v === "object") return Array.isArray(v) ? `${v.length} item(s)` : "updated";
  const s = String(v);
  return s.length > 60 ? s.slice(0, 57) + "…" : s;
};

export function diffRow(r: Pick<Row, "old_data" | "new_data">) {
  const o = r.old_data || {}, n = r.new_data || {};
  const keys = new Set([...Object.keys(o), ...Object.keys(n)]);
  const out: { field: string; from: string; to: string }[] = [];
  keys.forEach((k) => {
    if (IGNORE.has(k)) return;
    if (JSON.stringify(o[k] ?? null) === JSON.stringify(n[k] ?? null)) return;
    out.push({ field: LABELS[k] || k.replace(/_/g, " "), from: show(o[k]), to: show(n[k]) });
  });
  return out;
}

export default function TeamEditHistory({ teamId }: { teamId: string }) {
  const { data, isLoading } = useQuery({
    queryKey: ["team-history", teamId],
    queryFn: async () => {
      const { data, error } = await supabase.from("admin_activity_log" as never).select("*")
        .in("table_name", ["teams", "member_credentials"]).eq("row_key", teamId)
        .order("created_at", { ascending: false }).limit(100);
      if (error) throw error;
      return (data || []) as unknown as Row[];
    },
  });

  const entries = (data || []).map((r) => ({ r, changes: diffRow(r) })).filter((e) => e.r.operation !== "UPDATE" || e.changes.length);

  return (
    <div className="mt-3 rounded-lg border border-border bg-card/40 p-3">
      <p className="mb-2 flex items-center gap-2 text-sm font-semibold text-foreground"><History className="h-4 w-4 text-primary" />Edit history</p>
      {isLoading ? <Loader2 className="h-4 w-4 animate-spin text-muted-foreground" /> : entries.length === 0 ? (
        <p className="text-xs text-muted-foreground">No coordinator changes recorded for this team yet.</p>
      ) : (
        <ul className="max-h-72 space-y-2 overflow-y-auto">
          {entries.map(({ r, changes }) => (
            <li key={r.id} className="rounded-md border border-border/60 p-2 text-xs">
              <div className="flex flex-wrap justify-between gap-2 text-muted-foreground">
                <span className="font-medium text-foreground">{r.actor_email || "System"}</span>
                <span>{new Date(r.created_at).toLocaleString()}</span>
              </div>
              {r.operation !== "UPDATE" ? (
                <p className="mt-1 text-muted-foreground">{r.operation === "INSERT" ? "Added" : "Removed"} {r.table_name === "member_credentials" ? `member ${show((r.new_data || r.old_data)?.member_name)}` : "team"}</p>
              ) : (
                <ul className="mt-1 space-y-0.5">
                  {changes.map((c, i) => <li key={i}><span className="text-foreground">{c.field}:</span> <span className="text-muted-foreground line-through">{c.from}</span> → <span className="text-primary">{c.to}</span></li>)}
                </ul>
              )}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
