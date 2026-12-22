import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { useToast } from "@/hooks/use-toast";
import { UsersRound, Trash2, Pencil, ShieldCheck } from "lucide-react";

/** Sections a team manager can be granted — keys mirror coordinator dashboard tabs. */
export const TEAM_MANAGER_SECTIONS = [
  { key: "teams", label: "Teams" },
  { key: "attendance", label: "Attendance" },
  { key: "lookup", label: "Participant Lookup" },
  { key: "submissions", label: "PPT/PDF" },
  { key: "presentation", label: "Evaluation" },
  { key: "analytics", label: "Analytics" },
  { key: "feedback", label: "Feedback" },
  { key: "messages", label: "Messages" },
  { key: "refreshments", label: "Refreshments" },
] as const;

const SectionChips = ({ value, onChange }: { value: string[]; onChange: (v: string[]) => void }) => (
  <div className="flex flex-wrap gap-2">
    {TEAM_MANAGER_SECTIONS.map((s) => {
      const on = value.includes(s.key);
      return (
        <button
          key={s.key}
          type="button"
          onClick={() => onChange(on ? value.filter((k) => k !== s.key) : [...value, s.key])}
          className={`px-3 py-1.5 rounded-full text-xs font-medium border transition-all ${
            on
              ? "bg-primary text-primary-foreground border-primary shadow-[0_0_14px_-4px_hsl(var(--primary))]"
              : "bg-muted/30 text-muted-foreground border-border hover:border-primary/40"
          }`}
        >
          {s.label}
        </button>
      );
    })}
  </div>
);

/** Coordinator control: grant selected dashboard sections to team managers (/team-manager-admin). */
const TeamManagerAccess = () => {
  const { toast } = useToast();
  const [staff, setStaff] = useState<any[]>([]);
  const [email, setEmail] = useState("");
  const [label, setLabel] = useState("");
  const [sections, setSections] = useState<string[]>(["teams"]);
  const [editId, setEditId] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => { fetchStaff(); }, []);

  const fetchStaff = async () => {
    const { data } = await supabase
      .from("attendance_staff" as any).select("*").eq("portal", "team-manager").order("created_at", { ascending: true });
    setStaff((data as any[]) || []);
  };

  const reset = () => { setEditId(null); setEmail(""); setLabel(""); setSections(["teams"]); };

  const save = async () => {
    const mail = email.trim().toLowerCase();
    if (!mail || !sections.length) return toast({ title: "Enter an email and pick at least one section", variant: "destructive" });
    setBusy(true);
    const payload = { email: mail, label: label.trim() || null, portal: "team-manager", sections };
    const { error } = editId
      ? await supabase.from("attendance_staff" as any).update(payload).eq("id", editId)
      : await supabase.from("attendance_staff" as any).insert(payload);
    setBusy(false);
    if (error) return toast({ title: "Error", description: error.message, variant: "destructive" });
    toast({ title: editId ? "Access updated" : "Team manager added", description: `${mail} can log in at /team-manager-login` });
    reset();
    fetchStaff();
  };

  const remove = async (id: string) => {
    await supabase.from("attendance_staff" as any).delete().eq("id", id);
    fetchStaff();
  };

  return (
    <Card className="p-6">
      <div className="flex items-center gap-3 mb-2">
        <UsersRound className="w-6 h-6 text-primary" />
        <h2 className="text-2xl font-bold">Team Managers</h2>
      </div>
      <p className="text-sm text-muted-foreground mb-6">
        Team managers log in at <span className="font-mono text-primary">/team-manager-login</span> and see only the sections you tick below (read-only data, plus evaluation marks if granted).
      </p>

      <div className="space-y-2 mb-6">
        {staff.map((s) => (
          <div key={s.id} className="flex flex-col md:flex-row md:items-center justify-between gap-3 p-3 border rounded-lg">
            <div className="min-w-0">
              <p className="font-medium text-sm truncate">{s.label || "Manager"} — {s.email}</p>
              <div className="flex flex-wrap gap-1 mt-1.5">
                {((s.sections as string[]) || []).map((k) => (
                  <span key={k} className="text-[10px] px-2 py-0.5 rounded-full bg-primary/15 text-primary border border-primary/30">
                    {TEAM_MANAGER_SECTIONS.find((x) => x.key === k)?.label || k}
                  </span>
                ))}
                {!(s.sections as string[])?.length && <span className="text-[10px] text-muted-foreground">No sections assigned</span>}
              </div>
            </div>
            <div className="flex gap-2 shrink-0">
              <Button size="sm" variant="outline" onClick={() => { setEditId(s.id); setEmail(s.email); setLabel(s.label || ""); setSections((s.sections as string[]) || []); }}>
                <Pencil className="h-3.5 w-3.5 mr-1" /> Edit
              </Button>
              <Button size="sm" variant="ghost" onClick={() => remove(s.id)}>
                <Trash2 className="h-4 w-4 text-destructive" />
              </Button>
            </div>
          </div>
        ))}
        {staff.length === 0 && <p className="text-sm text-muted-foreground text-center py-3">No team managers yet</p>}
      </div>

      <div className="border-t pt-5 space-y-4">
        <p className="text-sm font-semibold flex items-center gap-2"><ShieldCheck className="h-4 w-4 text-primary" /> {editId ? "Edit team manager" : "Add team manager"}</p>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
          <Input placeholder="manager@email.com" value={email} onChange={(e) => setEmail(e.target.value)} />
          <Input placeholder="Name (optional)" value={label} onChange={(e) => setLabel(e.target.value)} />
        </div>
        <SectionChips value={sections} onChange={setSections} />
        <div className="flex gap-2">
          <Button onClick={save} disabled={busy}>{busy ? "Saving…" : editId ? "Save changes" : "Grant access"}</Button>
          {editId && <Button variant="ghost" onClick={reset}>Cancel</Button>}
        </div>
      </div>
    </Card>
  );
};

export default TeamManagerAccess;
