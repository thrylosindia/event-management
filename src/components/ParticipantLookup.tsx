import { useMemo, useState } from "react";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Search, MapPin, Clock, FileCheck2, FileX2 } from "lucide-react";
import { fileViewUrl } from "@/lib/file-link";

interface Props {
  memberCreds: any[];
  attendanceRecords: any[];
  teams: any[];
  teamSubmissions: any[];
}

/** One place to answer: present or absent, which room, what time, submitted or not. */
const ParticipantLookup = ({ memberCreds, attendanceRecords, teams, teamSubmissions }: Props) => {
  const [q, setQ] = useState("");

  const results = useMemo(() => {
    const query = q.trim().toLowerCase();
    const list = memberCreds.filter((m) => {
      const team = teams.find((t) => t.team_id === m.team_id);
      return !query ||
        m.member_name?.toLowerCase().includes(query) ||
        m.member_id?.toLowerCase().includes(query) ||
        m.member_email?.toLowerCase().includes(query) ||
        m.team_id?.toLowerCase().includes(query) ||
        (team?.team_name || "").toLowerCase().includes(query);
    });
    return list.slice(0, 100);
  }, [q, memberCreds, teams]);

  return (
    <Card className="p-6">
      <div className="flex items-center gap-3 mb-2">
        <Search className="w-6 h-6 text-primary" />
        <h2 className="text-2xl font-bold">Participant Lookup</h2>
      </div>
      <p className="text-sm text-muted-foreground mb-4">
        Search any participant to see attendance, gate-pass room, scan time, team and submission status in one place.
      </p>
      <Input placeholder="Search name, participant ID, email or team…" value={q} onChange={(e) => setQ(e.target.value)} className="mb-4 max-w-lg" />

      <div className="space-y-3 max-h-[640px] overflow-y-auto">
        {results.map((m) => {
          const team = teams.find((t) => t.team_id === m.team_id);
          const rec = attendanceRecords.find((r) => r.member_id === m.member_id);
          const sub = teamSubmissions.find((s) => s.team_id === m.team_id);
          return (
            <div key={m.id} className="p-4 border rounded-xl bg-card/40">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="min-w-0">
                  <p className="font-bold">{m.member_name} <span className="font-mono text-xs text-primary">{m.member_id}</span></p>
                  <p className="text-xs text-muted-foreground truncate">
                    {team?.team_name || m.team_id} • {m.team_id}{m.member_email ? ` • ${m.member_email}` : ""}
                  </p>
                </div>
                <span className={`text-xs px-3 py-1 rounded-full ${rec ? (rec.is_present ? "bg-secondary/20 text-secondary" : "bg-destructive/20 text-destructive") : "bg-muted text-muted-foreground"}`}>
                  {rec ? (rec.is_present ? "Present" : "Absent") : "Not scanned"}
                </span>
              </div>
              <div className="grid grid-cols-1 md:grid-cols-3 gap-2 mt-3 text-xs text-muted-foreground">
                <span className="flex items-center gap-1"><MapPin className="h-3 w-3" /> Room: {rec?.room || "—"}</span>
                <span className="flex items-center gap-1"><Clock className="h-3 w-3" /> {rec?.marked_at ? new Date(rec.marked_at).toLocaleString() : "—"}{rec?.scanned_by ? ` • by ${rec.scanned_by}` : ""}</span>
                <span className="flex items-center gap-1">
                  {sub ? <FileCheck2 className="h-3 w-3 text-secondary" /> : <FileX2 className="h-3 w-3 text-destructive" />}
                  {sub ? `Submitted ${new Date(sub.uploaded_at).toLocaleDateString()}` : "No PPT/PDF submitted"}
                </span>
              </div>
              {sub && (
                <a className="text-xs text-primary underline mt-2 inline-block" href={fileViewUrl(sub.file_url, sub.file_name)} target="_blank" rel="noreferrer">
                  Open team submission
                </a>
              )}
            </div>
          );
        })}
        {results.length === 0 && <p className="text-center text-muted-foreground py-6">No participants match that search</p>}
      </div>
    </Card>
  );
};

export default ParticipantLookup;
