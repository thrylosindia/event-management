import { useEffect, useMemo, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { toast } from "sonner";
import { DoorOpen, Loader2, Plus, Trash2, Wand2, Download, Eraser, Check, X } from "lucide-react";
import { confirmDialog } from "@/lib/dialogs";
import { csvCell } from "@/lib/csv-safe";

type T = { team_id: string; team_name: string; room_number: string | null; is_finalist: boolean | null };
type R = { id: string; name: string; capacity: number; slot_label: string | null; active: boolean; display_order: number };

const RoomAllocation = () => {
  const [teams, setTeams] = useState<T[]>([]);
  const [rooms, setRooms] = useState<R[]>([]);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [nr, setNr] = useState({ name: "", capacity: "8", slot: "" });
  const [preview, setPreview] = useState<{ plan: any[]; unplaced: any[] } | null>(null);

  const load = async () => {
    setLoading(true);
    const [t, r] = await Promise.all([
      supabase.from("teams").select("team_id, team_name, room_number, is_finalist").order("team_id"),
      supabase.from("attendance_rooms" as any).select("*").order("display_order").order("name"),
    ]);
    if (t.error) toast.error(t.error.message);
    setTeams((t.data || []) as T[]);
    setRooms(((r.data as any[]) || []) as R[]);
    setLoading(false);
  };
  useEffect(() => { load(); }, []);

  const finalists = teams.filter((t) => t.is_finalist);
  const strays = teams.filter((t) => !t.is_finalist && t.room_number);
  const used = useMemo(() => {
    const m: Record<string, number> = {};
    finalists.forEach((t) => { if (t.room_number) m[t.room_number] = (m[t.room_number] || 0) + 1; });
    return m;
  }, [teams]);
  const activeRooms = rooms.filter((r) => r.active);
  const totalSeats = activeRooms.reduce((s, r) => s + r.capacity, 0);

  const addRoom = async () => {
    const name = nr.name.trim();
    const cap = Math.max(1, Math.min(100, parseInt(nr.capacity) || 0));
    if (!name) return toast.error("Enter a room name");
    const { error } = await supabase.from("attendance_rooms" as any).insert({ name, capacity: cap, slot_label: nr.slot.trim() || null, active: true, display_order: rooms.length } as any);
    if (error) return toast.error(error.message);
    setNr({ name: "", capacity: "8", slot: "" });
    toast.success("Room added");
    load();
  };
  const patchRoom = async (id: string, patch: Partial<R>) => {
    const { error } = await supabase.from("attendance_rooms" as any).update(patch as any).eq("id", id);
    if (error) return toast.error(error.message);
    load();
  };
  const removeRoom = async (r: R) => {
    if (used[r.name] && !(await confirmDialog(`${used[r.name]} team(s) are in ${r.name}. Remove the room anyway? Their room will be cleared.`, { title: "Remove room?", confirmLabel: "Remove", destructive: true }))) return;
    if (used[r.name]) await supabase.from("teams").update({ room_number: null }).eq("room_number", r.name);
    const { error } = await supabase.from("attendance_rooms" as any).delete().eq("id", r.id);
    if (error) return toast.error(error.message);
    load();
  };

  const setTeamRoom = async (team_id: string, room: string) => {
    if (room && (used[room] || 0) >= (rooms.find((r) => r.name === room)?.capacity || 0)) return toast.error("That room is full");
    const { error } = await supabase.from("teams").update({ room_number: room || null }).eq("team_id", team_id);
    if (error) return toast.error(error.message);
    toast.success(room ? `${team_id} → ${room}` : `${team_id} room cleared`);
    load();
  };

  const runPreview = async () => {
    setBusy(true);
    const { data, error } = await supabase.rpc("auto_allocate_rooms" as any, { _dry_run: true });
    setBusy(false);
    const d = data as any;
    if (error || !d?.success) return toast.error(d?.error || error?.message || "Could not prepare allocation");
    setPreview({ plan: d.plan || [], unplaced: d.unplaced || [] });
  };
  const applyPlan = async () => {
    setBusy(true);
    const { data, error } = await supabase.rpc("auto_allocate_rooms" as any, { _dry_run: false });
    setBusy(false);
    const d = data as any;
    if (error || !d?.success) return toast.error(d?.error || error?.message || "Allocation failed");
    toast.success(`Allotted ${d.placed} finalist team(s)`);
    setPreview(null);
    load();
  };

  const clearAll = async () => {
    if (!(await confirmDialog("Clear the room of every team?", { title: "Clear all rooms?", confirmLabel: "Clear", destructive: true }))) return;
    const ids = teams.filter((t) => t.room_number).map((t) => t.team_id);
    if (!ids.length) return;
    const { error } = await supabase.from("teams").update({ room_number: null }).in("team_id", ids);
    if (error) return toast.error(error.message);
    toast.success("All rooms cleared");
    load();
  };

  const exportCsv = () => {
    const rows = [["Room", "Time slot", "Team ID", "Team name"], ...finalists.filter((t) => t.room_number).sort((a, b) => (a.room_number || "").localeCompare(b.room_number || "", undefined, { numeric: true })).map((t) => [t.room_number, rooms.find((r) => r.name === t.room_number)?.slot_label || "", t.team_id, t.team_name])];
    const a = document.createElement("a");
    a.href = URL.createObjectURL(new Blob([rows.map((r) => r.map(csvCell).join(",")).join("\n")], { type: "text/csv" }));
    a.download = "room-allocation.csv"; a.click();
  };

  return (
    <Card className="coordinator-card p-4 sm:p-6 space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-2xl font-bold flex items-center gap-2"><DoorOpen className="h-6 w-6 text-primary" />Rooms & Allocation</h2>
          <p className="text-sm text-muted-foreground">{finalists.length} finalists · {totalSeats} seats across {activeRooms.length} active room(s)</p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Button onClick={runPreview} disabled={busy || !activeRooms.length || !finalists.length}>{busy ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <Wand2 className="mr-2 h-4 w-4" />}Auto-allot finalists</Button>
          <Button variant="outline" onClick={exportCsv}><Download className="mr-2 h-4 w-4" />CSV</Button>
          <Button variant="outline" onClick={clearAll}><Eraser className="mr-2 h-4 w-4" />Clear all</Button>
          {strays.length > 0 && <Button variant="outline" onClick={() => supabase.from("teams").update({ room_number: null }).in("team_id", strays.map((t) => t.team_id)).then(load)}>Clear {strays.length} non-finalist</Button>}
        </div>
      </div>

      {preview && (
        <div className="rounded-xl border border-primary/40 bg-primary/5 p-4 space-y-3">
          <p className="font-semibold">Preview: {preview.plan.length} placed{preview.unplaced.length ? `, ${preview.unplaced.length} without a seat — add rooms or capacity` : ""}. Existing finalist rooms will be replaced.</p>
          <div className="grid max-h-64 gap-1 overflow-y-auto text-xs sm:grid-cols-2 lg:grid-cols-3">
            {preview.plan.map((p) => <span key={p.team_id} className="font-mono">{p.team_id} → <b className="text-primary">{p.room}</b></span>)}
            {preview.unplaced.map((p) => <span key={p.team_id} className="font-mono text-destructive">{p.team_id} → no seat</span>)}
          </div>
          <div className="flex gap-2"><Button onClick={applyPlan} disabled={busy}><Check className="mr-2 h-4 w-4" />Confirm</Button><Button variant="ghost" onClick={() => setPreview(null)}><X className="mr-2 h-4 w-4" />Cancel</Button></div>
        </div>
      )}

      <section className="space-y-3">
        <h3 className="font-semibold">Rooms</h3>
        <div className="grid gap-2 sm:grid-cols-[1fr_110px_1fr_auto]">
          <Input placeholder="Room name (e.g. LT-101)" value={nr.name} onChange={(e) => setNr({ ...nr, name: e.target.value })} />
          <Input type="number" min={1} max={100} placeholder="Capacity" value={nr.capacity} onChange={(e) => setNr({ ...nr, capacity: e.target.value })} />
          <Input placeholder="Time slot (e.g. 10:00–12:00)" value={nr.slot} onChange={(e) => setNr({ ...nr, slot: e.target.value })} />
          <Button onClick={addRoom}><Plus className="mr-2 h-4 w-4" />Add room</Button>
        </div>
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {rooms.map((r) => {
            const u = used[r.name] || 0;
            return (
              <div key={r.id} className={`rounded-xl border p-3 space-y-2 ${r.active ? "border-primary/30 bg-primary/5" : "border-border/40 opacity-60"}`}>
                <div className="flex items-center justify-between gap-2">
                  <p className="font-bold text-primary">{r.name}</p>
                  <span className={`text-xs font-semibold ${u >= r.capacity ? "text-destructive" : "text-muted-foreground"}`}>{u} / {r.capacity} filled</span>
                </div>
                <div className="h-1.5 overflow-hidden rounded bg-muted"><div className="h-full bg-primary" style={{ width: `${Math.min(100, (u / Math.max(1, r.capacity)) * 100)}%` }} /></div>
                <div className="flex gap-2">
                  <Input type="number" className="h-8 w-20" defaultValue={r.capacity} onBlur={(e) => { const v = parseInt(e.target.value); if (v > 0 && v !== r.capacity) patchRoom(r.id, { capacity: v }); }} aria-label="Capacity" />
                  <Input className="h-8" defaultValue={r.slot_label || ""} placeholder="Time slot" onBlur={(e) => { if ((e.target.value || null) !== r.slot_label) patchRoom(r.id, { slot_label: e.target.value.trim() || null }); }} />
                </div>
                <div className="flex justify-between">
                  <Button size="sm" variant="ghost" onClick={() => patchRoom(r.id, { active: !r.active })}>{r.active ? "Turn off" : "Turn on"}</Button>
                  <Button size="sm" variant="ghost" onClick={() => removeRoom(r)}><Trash2 className="h-4 w-4 text-destructive" /></Button>
                </div>
              </div>
            );
          })}
          {!loading && !rooms.length && <p className="text-sm text-muted-foreground">No rooms yet. Add one above.</p>}
        </div>
      </section>

      <section className="space-y-3">
        <h3 className="font-semibold">Finalist teams</h3>
        {loading ? <Loader2 className="h-5 w-5 animate-spin" /> : !finalists.length ? <p className="text-sm text-muted-foreground">No finalists yet. Mark teams as finalists first.</p> : (
          <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
            {finalists.map((t) => (
              <div key={t.team_id} className="flex items-center gap-2 rounded-lg border border-border/50 bg-background/30 p-2">
                <div className="min-w-0 flex-1"><p className="truncate text-sm font-semibold">{t.team_name}</p><p className="font-mono text-[11px] text-muted-foreground">{t.team_id}</p></div>
                <select className="h-9 max-w-[150px] rounded-md border border-input bg-background px-2 text-sm" value={t.room_number || ""} onChange={(e) => setTeamRoom(t.team_id, e.target.value)}>
                  <option value="">No room</option>
                  {t.room_number && !rooms.some((r) => r.name === t.room_number) && <option value={t.room_number}>{t.room_number}</option>}
                  {rooms.filter((r) => r.active).map((r) => {
                    const free = r.capacity - (used[r.name] || 0);
                    return <option key={r.id} value={r.name} disabled={free <= 0 && t.room_number !== r.name}>{r.name} ({free} free)</option>;
                  })}
                </select>
              </div>
            ))}
          </div>
        )}
      </section>
    </Card>
  );
};

export default RoomAllocation;
