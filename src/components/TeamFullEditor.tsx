import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { toast } from "sonner";
import { Plus, Trash2, Upload, X } from "lucide-react";
import { uploadToStorage } from "@/lib/telegram-upload";
import { EditableMember, normalizeMembers } from "@/lib/team-editor";
import UniversityPicker from "@/components/UniversityPicker";
import type { UniversityChoice } from "@/lib/registration-university";
import ResilientImage from "./ResilientImage";
import { useQueryClient } from "@tanstack/react-query";

type Member = EditableMember;
const FIELDS: [keyof Member, string][] = [["name", "Name"], ["email", "Email"], ["phone", "Phone"], ["roll", "Roll no."], ["course", "Course"], ["branch", "Branch"], ["year", "Year"]];

/** Coordinator editor for every team field, including each member's details. */
export default function TeamFullEditor({ team, onDone }: { team: any; onDone: () => void }) {
  const queryClient = useQueryClient();
  const initialMembers: Member[] = Array.isArray(team.member_details) && team.member_details.length
    ? team.member_details.map((m: Member) => ({ ...m, name: m.name || "", role: m.role || (team.member_details.indexOf(m) === 0 ? "leader" : "member") }))
    : (team.team_members || []).map((n: string, i: number) => ({ name: n, role: i === 0 ? "leader" : undefined }));
  const [f, setF] = useState({
    team_name: team.team_name || "", team_leader: team.team_leader || "", leader_email: team.leader_email || "",
    leader_phone: team.leader_phone || "", leader_roll: team.leader_roll || "", payment_transaction_id: team.payment_transaction_id || "",
    payment_status: team.payment_status || "pending", payment_amount: String(team.payment_amount ?? ""), winner_rank: String(team.winner_rank ?? ""), result_grade: team.result_grade || "", winner_photo_url: team.winner_photo_url || "", is_winner: !!team.is_winner,
    room_number: team.room_number || "", team_logo_url: team.team_logo_url || "", payment_note: team.payment_note || "",
    is_finalist: !!team.is_finalist,
  });
  const [members, setMembers] = useState<Member[]>(initialMembers);
  const [busy, setBusy] = useState(false);
  const [ready, setReady] = useState(false);
  useEffect(() => {
    let active = true;
    supabase.from("member_credentials").select("member_index,member_id").eq("team_id", team.team_id).then(({ data, error }) => {
      if (!active) return;
      if (error) { toast.error("Could not load participant identities. Reopen the editor."); return; }
      setMembers(ms => ms.map((m, i) => ({ ...m, member_id: m.member_id || data?.find(c => c.member_index === i + 1)?.member_id })));
      setReady(true);
    });
    return () => { active = false; };
  }, [team.team_id]);
  const set = (k: keyof typeof f, v: any) => setF((p) => ({ ...p, [k]: v }));
  const setM = (i: number, k: keyof Member, v: string) => setMembers((ms) => ms.map((m, j) => (j === i ? { ...m, [k]: v } : m)));

  const save = async () => {
    setBusy(true);
    try {
      const clean = normalizeMembers(members);
      const { data, error } = await supabase.rpc("coordinator_update_team", {
        _id: team.id, _expected_updated_at: team.updated_at,
        _details: f, _members: clean as any,
      });
      if (error) throw error;
      if (!(data as any)?.saved) throw new Error("Changes could not be saved");
      for (const key of ["Participants", "Finalists", "winners", "public-counts"]) void queryClient.invalidateQueries({ queryKey: [key] });
      toast.success("Team and participant details updated");
      onDone();
    } catch (error) { toast.error(error instanceof Error ? error.message : String((error as any)?.message || "Save failed")); }
    finally { setBusy(false); }
  };

  const image = (label: string, url: string, change: (url: string) => void) => (
    <div className="space-y-2">
      <p className="text-xs text-muted-foreground">{label}</p>
      {url && <ResilientImage src={url} alt={label} className="h-24 w-24 rounded-md border object-cover" />}
      <Input aria-label={`${label} link`} value={url} onChange={e => change(e.target.value)} />
      <div className="flex gap-2">
        <Button asChild size="sm" variant="outline" disabled={busy}><label className="cursor-pointer"><Upload className="mr-2 h-4 w-4" />Upload image
          <input type="file" aria-label={`Upload ${label}`} accept="image/jpeg,image/png,image/webp,image/gif,image/avif" className="sr-only" disabled={busy} onChange={async e => {
            const file = e.target.files?.[0]; if (!file) return;
            setBusy(true);
            try { change(await uploadToStorage(file, `teams/${team.team_id}`)); }
            catch (error) { toast.error(error instanceof Error ? error.message : "Upload failed"); }
            finally { setBusy(false); }
          }} />
        </label></Button>
        {url && <Button size="sm" variant="ghost" aria-label={`Remove ${label}`} onClick={() => change("")}><X className="h-4 w-4" /></Button>}
      </div>
    </div>
  );

  const inp = (k: keyof typeof f, label: string, type = "text") => (
    <label className="text-xs text-muted-foreground space-y-1">{label}<Input type={type} value={f[k] as string} onChange={(e) => set(k, e.target.value)} /></label>
  );

  return (
    <fieldset disabled={busy || !ready} className="space-y-4 min-w-0">
      <div className="grid gap-3 sm:grid-cols-2">
        {inp("team_name", "Team name")}{inp("payment_transaction_id", "Payment transaction ID")}
        <label className="text-xs text-muted-foreground space-y-1">Payment status
          <select value={f.payment_status} onChange={(e) => set("payment_status", e.target.value)} className="h-10 w-full rounded-md border border-input bg-background px-3 text-sm text-foreground">
            {["pending", "approved", "rejected"].map((s) => <option key={s} value={s}>{s}</option>)}
          </select>
        </label>
        {inp("payment_amount", "Amount paid (₹)", "number")}{inp("winner_rank", "Winner rank", "number")}{inp("result_grade", "Result grade")}
        {inp("room_number", "Room (finalists only)")}
        <label className="flex items-center gap-2 text-sm"><input type="checkbox" className="accent-primary" checked={f.is_finalist} onChange={(e) => set("is_finalist", e.target.checked)} />Finalist</label>
        <label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={f.is_winner} onChange={e => set("is_winner", e.target.checked)} />Winner</label>
      </div>
      <div className="grid gap-4 sm:grid-cols-2">{image("Team logo", f.team_logo_url, url => set("team_logo_url", url))}{image("Winner photo", f.winner_photo_url, url => set("winner_photo_url", url))}</div>
      <label className="text-xs text-muted-foreground space-y-1 block">Payment note<Textarea rows={2} value={f.payment_note} onChange={(e) => set("payment_note", e.target.value)} /></label>
      <div className="space-y-3">
        <p className="text-sm font-semibold">Members</p>
        {members.map((m, i) => (
          <fieldset key={i} disabled={busy} className="rounded-lg border p-3 space-y-2">
            <div className="flex items-center justify-between">
              <span className="text-xs text-muted-foreground">Member {i + 1}{m.role === "leader" ? " • leader" : ""}</span>
              <Button size="sm" variant="ghost" aria-label={`Remove member ${i + 1}`} onClick={() => setMembers((ms) => ms.filter((_, j) => j !== i))}><Trash2 className="h-4 w-4" /></Button>
            </div>
            <label className="flex items-center gap-2 text-sm"><input type="radio" name="team-leader" checked={m.role === "leader"} onChange={() => setMembers(ms => ms.map((member,j) => ({ ...member, role: j === i ? "leader" : "member" })))} />Team leader</label>
            <div className="grid gap-2 sm:grid-cols-3">
              {FIELDS.map(([k, label]) => <Input key={k as string} placeholder={label} aria-label={`${label} ${i + 1}`} value={(m[k] as string) || ""} onChange={(e) => setM(i, k, e.target.value)} />)}
            </div>
            <UniversityPicker label={`Member ${i + 1} university`} choice={(m.university_choice || "") as UniversityChoice} name={String(m.university_name || "")} onChoice={v => setM(i,"university_choice",v)} onName={v => setM(i,"university_name",v)} />
            {image(`Member ${i + 1} photo`, String(m.photo_url || ""), url => setM(i,"photo_url",url))}
          </fieldset>
        ))}
        <Button size="sm" variant="outline" onClick={() => setMembers((ms) => [...ms, { name: "" }])}><Plus className="mr-1 h-4 w-4" />Add member</Button>
      </div>
      <div className="flex gap-2">
        <Button size="sm" disabled={busy || !ready} onClick={save}>{busy ? "Saving…" : "Save all changes"}</Button>
        <Button size="sm" variant="outline" disabled={busy} onClick={onDone}>Cancel</Button>
      </div>
    </fieldset>
  );
}
