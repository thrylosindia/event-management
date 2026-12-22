import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { toast } from "sonner";
import { confirmDialog } from "@/lib/dialogs";
import { Archive, ArchiveRestore, Pencil, Pin, Trash2 } from "lucide-react";

type A = { id: string; title: string; description: string; date: string | null; highlight: boolean | null; display_order: number | null; archived: boolean; link_url: string | null; link_label: string | null };
const blank = { title: "", description: "", date: "", highlight: false, link_url: "", link_label: "" };

export default function AnnouncementsManager() {
  const [rows, setRows] = useState<A[]>([]);
  const [form, setForm] = useState(blank);
  const [editId, setEditId] = useState<string | null>(null);
  const [view, setView] = useState<"live" | "archived">("live");
  const load = async () => { const { data } = await supabase.from("announcements").select("*").order("created_at", { ascending: false }); setRows((data || []) as A[]); };
  useEffect(() => { load(); }, []);

  const save = async () => {
    if (form.title.trim().length < 2 || form.description.trim().length < 2) return toast.error("Add a title and message");
    if (form.link_url && !/^https:\/\//i.test(form.link_url)) return toast.error("Link must start with https://");
    const rec = { title: form.title.trim().slice(0, 150), description: form.description.trim().slice(0, 2000), date: form.date || null, highlight: form.highlight, link_url: form.link_url || null, link_label: form.link_label || null };
    const { error } = editId ? await supabase.from("announcements").update(rec).eq("id", editId) : await supabase.from("announcements").insert({ ...rec, archived: false });
    if (error) return toast.error(error.message);
    toast.success(editId ? "Announcement updated" : "Announcement published");
    setForm(blank); setEditId(null); load();
  };
  const setArchived = async (a: A, archived: boolean) => { const { error } = await supabase.from("announcements").update({ archived }).eq("id", a.id); error ? toast.error(error.message) : (toast.success(archived ? "Archived" : "Restored"), load()); };
  const remove = async (a: A) => { if (!(await confirmDialog(`Delete "${a.title}" permanently?`))) return; const { error } = await supabase.from("announcements").delete().eq("id", a.id); error ? toast.error(error.message) : load(); };
  const shown = rows.filter((r) => (view === "archived") === !!r.archived);

  return (
    <Card className="p-5 sm:p-6 space-y-4">
      <h2 className="text-2xl font-bold">Event-day announcements</h2>
      <div className="grid gap-3 sm:grid-cols-2">
        <Input placeholder="Title" value={form.title} maxLength={150} onChange={(e) => setForm({ ...form, title: e.target.value })} />
        <Input placeholder="Time / date label (e.g. 10:30 AM)" value={form.date} maxLength={60} onChange={(e) => setForm({ ...form, date: e.target.value })} />
        <Input placeholder="Optional link (https://…)" value={form.link_url} onChange={(e) => setForm({ ...form, link_url: e.target.value })} />
        <Input placeholder="Link button text" value={form.link_label} maxLength={40} onChange={(e) => setForm({ ...form, link_label: e.target.value })} />
      </div>
      <Textarea rows={3} placeholder="Message participants will read" maxLength={2000} value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} />
      <label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={form.highlight} onChange={(e) => setForm({ ...form, highlight: e.target.checked })} />Pin as important</label>
      <div className="flex gap-2"><Button onClick={save}>{editId ? "Save changes" : "Publish"}</Button>{editId && <Button variant="outline" onClick={() => { setEditId(null); setForm(blank); }}>Cancel</Button>}</div>
      <div className="flex gap-2 border-t border-border pt-4">
        <Button size="sm" variant={view === "live" ? "default" : "outline"} onClick={() => setView("live")}>Live ({rows.filter((r) => !r.archived).length})</Button>
        <Button size="sm" variant={view === "archived" ? "default" : "outline"} onClick={() => setView("archived")}>Archived ({rows.filter((r) => r.archived).length})</Button>
      </div>
      <div className="divide-y divide-border">
        {shown.length === 0 && <p className="py-3 text-sm text-muted-foreground">Nothing here.</p>}
        {shown.map((a) => (
          <div key={a.id} className="flex flex-col gap-2 py-3 sm:flex-row sm:items-start">
            <div className="min-w-0 flex-1"><p className="font-semibold break-words">{a.highlight && <Pin className="mr-1 inline h-4 w-4 text-primary" />}{a.title} {a.date && <span className="text-xs text-muted-foreground">· {a.date}</span>}</p><p className="text-sm text-muted-foreground break-words">{a.description}</p></div>
            <div className="flex gap-1">
              <Button size="icon" variant="ghost" aria-label="Edit" onClick={() => { setEditId(a.id); setForm({ title: a.title, description: a.description, date: a.date || "", highlight: !!a.highlight, link_url: a.link_url || "", link_label: a.link_label || "" }); }}><Pencil className="h-4 w-4" /></Button>
              <Button size="icon" variant="ghost" aria-label={a.archived ? "Restore" : "Archive"} onClick={() => setArchived(a, !a.archived)}>{a.archived ? <ArchiveRestore className="h-4 w-4" /> : <Archive className="h-4 w-4" />}</Button>
              <Button size="icon" variant="ghost" aria-label="Delete" onClick={() => remove(a)}><Trash2 className="h-4 w-4 text-destructive" /></Button>
            </div>
          </div>
        ))}
      </div>
    </Card>
  );
}
