import ResilientImage from "@/components/ResilientImage";
import { confirmDialog, promptDialog } from "@/lib/dialogs";
import { useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { toast } from "sonner";
import { ArrowDown, ArrowUp, Loader2, Plus, Save, Trash2, User } from "lucide-react";
import { uploadToStorage } from "@/lib/telegram-upload";
import { useEventCoordinators, EventCoordinator } from "@/components/Coordinators";

type Draft = Partial<EventCoordinator> & { _file?: File | null };

const Row = ({ c, onSaved, onMove, first, last }: { c: EventCoordinator; onSaved: () => void; onMove: (d: -1 | 1) => void; first: boolean; last: boolean }) => {
  const [d, setD] = useState<Draft>(c);
  const [busy, setBusy] = useState(false);

  const save = async () => {
    if (!d.name?.trim()) return toast.error("Name is required");
    setBusy(true);
    try {
      let photo_url = d.photo_url || null;
      if (d._file) photo_url = await uploadToStorage(d._file, "coordinators");
      const { error } = await supabase.from("event_coordinators" as any).update({
        name: d.name.trim(), role: d.role || null, phone: d.phone || null, email: d.email || null, photo_url,
      }).eq("id", c.id);
      if (error) throw error;
      toast.success("Coordinator saved");
      onSaved();
    } catch (e: any) { toast.error(e.message || "Save failed"); } finally { setBusy(false); }
  };

  const remove = async () => {
    if (!await confirmDialog(`Remove ${c.name}?`)) return;
    const { error } = await supabase.from("event_coordinators" as any).delete().eq("id", c.id);
    if (error) return toast.error(error.message);
    toast.success("Removed");
    onSaved();
  };

  return (
    <div className="rounded-xl border border-border/50 bg-background/30 p-4 grid gap-3 md:grid-cols-[72px_1fr_auto] items-start">
      <label className="h-16 w-16 cursor-pointer overflow-hidden rounded-full border-2 border-primary/40 bg-primary/10 flex items-center justify-center" title="Change photo">
        {d._file ? <ResilientImage src={URL.createObjectURL(d._file)} className="h-full w-full object-cover" alt="" /> : d.photo_url ? <ResilientImage src={d.photo_url} className="h-full w-full object-cover" alt="" /> : <User className="h-6 w-6 text-primary" />}
        <input type="file" accept="image/*" className="hidden" onChange={(e) => setD({ ...d, _file: e.target.files?.[0] || null })} />
      </label>
      <div className="grid gap-2 sm:grid-cols-2">
        <Input value={d.name || ""} onChange={(e) => setD({ ...d, name: e.target.value })} placeholder="Name" />
        <Input value={d.role || ""} onChange={(e) => setD({ ...d, role: e.target.value })} placeholder="Role (e.g. Event Coordinator)" />
        <Input value={d.phone || ""} onChange={(e) => setD({ ...d, phone: e.target.value })} placeholder="Phone" />
        <Input type="email" value={d.email || ""} onChange={(e) => setD({ ...d, email: e.target.value })} placeholder="Email" />
      </div>
      <div className="flex md:flex-col gap-2">
        <Button size="icon" variant="outline" disabled={first} onClick={() => onMove(-1)} aria-label="Move up"><ArrowUp className="h-4 w-4" /></Button>
        <Button size="icon" variant="outline" disabled={last} onClick={() => onMove(1)} aria-label="Move down"><ArrowDown className="h-4 w-4" /></Button>
        <Button size="icon" onClick={save} disabled={busy} aria-label="Save">{busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4" />}</Button>
        <Button size="icon" variant="destructive" onClick={remove} aria-label="Delete"><Trash2 className="h-4 w-4" /></Button>
      </div>
    </div>
  );
};

const CoordinatorsManager = () => {
  const qc = useQueryClient();
  const { data: list = [], isLoading } = useEventCoordinators();
  const refresh = () => qc.invalidateQueries({ queryKey: ["event_coordinators"] });

  const add = async () => {
    const order = (list[list.length - 1]?.display_order ?? 0) + 1;
    const { error } = await supabase.from("event_coordinators" as any).insert({ name: "New Coordinator", role: "Coordinator", display_order: order });
    if (error) return toast.error(error.message);
    refresh();
  };

  const move = async (i: number, dir: -1 | 1) => {
    const a = list[i], b = list[i + dir];
    if (!a || !b) return;
    await supabase.from("event_coordinators" as any).update({ display_order: b.display_order === a.display_order ? a.display_order + dir : b.display_order }).eq("id", a.id);
    await supabase.from("event_coordinators" as any).update({ display_order: a.display_order }).eq("id", b.id);
    refresh();
  };

  return (
    <Card className="coordinator-card p-6 space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-2xl font-bold">Coordinators (homepage)</h2>
          <p className="text-sm text-muted-foreground">Photo, name, role, phone and email shown in the Coordinators section. Click the photo to change it.</p>
        </div>
        <Button onClick={add}><Plus className="mr-2 h-4 w-4" />Add coordinator</Button>
      </div>
      {isLoading ? <Loader2 className="h-5 w-5 animate-spin" /> : list.map((c, i) => (
        <Row key={c.id + c.display_order} c={c} onSaved={refresh} onMove={(d) => move(i, d)} first={i === 0} last={i === list.length - 1} />
      ))}
    </Card>
  );
};

export default CoordinatorsManager;
