import { useMemo, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Search, X, Loader2 } from "lucide-react";
import { matchesTeamSearch } from "@/lib/team-search";

/** Coordinator quick lookup: type any part of a Team ID, team name, member name,
 * phone, roll or email. Team list is loaded once and filtered on the device. */
const TeamQuickSearch = () => {
  const [q, setQ] = useState("");
  const [picked, setPicked] = useState<any | null>(null);

  const { data: teams = [], isLoading } = useQuery({
    queryKey: ["coord-quick-search-teams"],
    staleTime: 2 * 60_000,
    queryFn: async () => {
      const { data } = await supabase.from("teams").select("id, team_id, team_name, team_leader, leader_email, leader_phone, leader_roll, team_members, member_details, payment_status, payment_reviewed_by, room_number, is_finalist, marks, receipt_token").order("team_id");
      return (data as any[]) || [];
    },
  });

  const { data: detail, isFetching } = useQuery({
    queryKey: ["coord-quick-search-detail", picked?.team_id],
    enabled: !!picked,
    staleTime: 60_000,
    queryFn: async () => {
      const [{ data: s }, { data: m }] = await Promise.all([
        supabase.from("team_submissions" as any).select("status, uploaded_at, version").eq("team_id", picked.team_id).order("uploaded_at", { ascending: false }).limit(1).maybeSingle(),
        supabase.from("member_credentials").select("member_id, member_name").eq("team_id", picked.team_id).order("member_index"),
      ]);
      return { submission: s as any, members: (m as any[]) || [] };
    },
  });

  const matches = useMemo(() => (q.trim() ? teams.filter((t) => matchesTeamSearch(t, q)).slice(0, 12) : []), [teams, q]);
  const res = picked;

  return (
    <div className="mb-5 rounded-2xl border border-primary/25 bg-card/60 p-4">
      <div className="flex gap-2">
        <div className="relative flex-1">
          <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
          <Input placeholder="Search any team: ID, name, member, phone, roll or email" value={q} onChange={(e) => { setQ(e.target.value); setPicked(null); }} className="pl-9" />
        </div>
        {isLoading && <Loader2 className="h-4 w-4 animate-spin self-center" />}
        {(q || res) && <Button type="button" variant="ghost" onClick={() => { setPicked(null); setQ(""); }}><X className="h-4 w-4" /></Button>}
      </div>
      {!res && q.trim() && (
        matches.length === 0 ? <p className="mt-2 text-sm text-muted-foreground">No matching team.</p> : (
          <div className="mt-2 grid gap-1">
            {matches.map((t) => (
              <button key={t.id} type="button" onClick={() => setPicked(t)} className="flex items-center justify-between rounded-lg border border-border/50 px-3 py-2 text-left text-sm hover:border-primary/50">
                <span><span className="font-mono text-primary">{t.team_id}</span> · <span className="font-semibold">{t.team_name}</span></span>
                <span className="truncate text-xs text-muted-foreground">{t.team_leader}</span>
              </button>
            ))}
          </div>
        )
      )}
      {res && (
        <div className="mt-3 grid gap-2 text-sm sm:grid-cols-2 lg:grid-cols-4">
          <div className="rounded-lg border border-border/50 p-3"><p className="text-xs text-muted-foreground">Team</p><p className="font-semibold">{res.team_name}</p><p className="font-mono text-xs">{res.team_id} · {res.team_leader}</p><p className="truncate text-xs text-muted-foreground">{res.leader_email} {res.leader_phone && `· ${res.leader_phone}`}</p></div>
          <div className="rounded-lg border border-border/50 p-3"><p className="text-xs text-muted-foreground">Payment</p><p className="font-semibold capitalize">{res.payment_status}</p>{res.payment_reviewed_by && <p className="text-xs text-muted-foreground">by {res.payment_reviewed_by}</p>}{res.receipt_token && <a className="text-xs text-primary underline" href={`/receipt/${res.receipt_token}`} target="_blank" rel="noreferrer">Receipt</a>}</div>
          <div className="rounded-lg border border-border/50 p-3"><p className="text-xs text-muted-foreground">Finals / Room / Marks</p><p className="font-semibold">{res.is_finalist ? "Finalist" : "Not finalist"} · {res.room_number || "No room"}</p><p className="text-xs">Marks: {res.marks ?? "—"}</p></div>
          <div className="rounded-lg border border-border/50 p-3"><p className="text-xs text-muted-foreground">Submission & members</p>
            {isFetching && !detail ? <Loader2 className="h-4 w-4 animate-spin" /> : <>
              <p className="font-semibold">{detail?.submission ? `${detail.submission.status} · v${detail.submission.version}` : "Not submitted"}</p>
              {detail?.members.map((m: any) => <p key={m.member_id} className="text-xs text-muted-foreground"><span className="font-mono">{m.member_id}</span> · {m.member_name}</p>)}
            </>}
          </div>
        </div>
      )}
    </div>
  );
};

export default TeamQuickSearch;
