import { confirmDialog, promptDialog } from "@/lib/dialogs";
import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Card } from "@/components/ui/card";
import { Switch } from "@/components/ui/switch";
import { useToast } from "@/hooks/use-toast";
import { uploadToStorage } from "@/lib/telegram-upload";
import { fileViewUrl } from "@/lib/file-link";
import { FileText, Trash2, UploadCloud, ExternalLink, Plus } from "lucide-react";
import { useQueryClient } from "@tanstack/react-query";

interface Resource {
  id: string;
  title: string;
  description: string;
  button_label: string;
  file_url: string | null;
  file_name: string | null;
  active: boolean;
  display_order: number;
}

/**
 * Coordinator control for the homepage download cards (Rules & Guidelines,
 * PPT template, …): heading, description, button label and the PDF itself.
 */
const ResourceCardsManager = () => {
  const { toast } = useToast();
  const [rows, setRows] = useState<Resource[]>([]);
  const [saving, setSaving] = useState(false);
  const [form, setForm] = useState({ title: "", description: "", button_label: "Download", display_order: 0 });
  const [file, setFile] = useState<File | null>(null);
  const [search, setSearch] = useState("");
  const [visibility, setVisibility] = useState("all");
  const queryClient = useQueryClient();
  const filteredRows = rows.filter((r) => `${r.title} ${r.description} ${r.file_name || ""}`.toLowerCase().includes(search.toLowerCase()) && (visibility === "all" || r.active === (visibility === "visible")));

  const fetchRows = async () => {
    const { data } = await supabase.from("site_resources" as any).select("*").order("display_order");
    setRows((data as any[]) || []);
    queryClient.invalidateQueries({ queryKey: ["participant-resources"] });
  };

  useEffect(() => { fetchRows(); }, []);

  const addResource = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.title.trim()) return;
    setSaving(true);
    try {
      let file_url: string | null = null;
      let file_name: string | null = null;
      if (file) {
        file_url = await uploadToStorage(file, "resources");
        file_name = file.name;
      }
      const { error } = await supabase.from("site_resources" as any).insert({
        title: form.title.trim(),
        description: form.description.trim(),
        button_label: form.button_label.trim() || "Download",
        display_order: Number(form.display_order) || 0,
        file_url, file_name,
      });
      if (error) throw error;
      toast({ title: "Section added", description: "It is now live on the homepage." });
      setForm({ title: "", description: "", button_label: "Download", display_order: 0 });
      setFile(null);
      fetchRows();
    } catch (err: any) {
      toast({ title: "Error", description: err.message, variant: "destructive" });
    } finally { setSaving(false); }
  };

  const update = async (id: string, patch: Partial<Resource>) => {
    const { error } = await supabase.from("site_resources" as any).update(patch).eq("id", id);
    if (error) { toast({ title: "Error", description: error.message, variant: "destructive" }); return; }
    fetchRows();
  };

  const replaceFile = async (id: string, f: File) => {
    try {
      const url = await uploadToStorage(f, "resources");
      await update(id, { file_url: url, file_name: f.name });
      toast({ title: "File replaced", description: f.name });
    } catch (err: any) {
      toast({ title: "Upload failed", description: err.message, variant: "destructive" });
    }
  };

  const remove = async (id: string) => {
    if (!await confirmDialog("Delete this section from the homepage?")) return;
    const { error } = await supabase.from("site_resources" as any).delete().eq("id", id);
    if (error) { toast({ title: "Error", description: error.message, variant: "destructive" }); return; }
    fetchRows();
  };

  return (
    <div className="space-y-6">
      <Card className="p-6">
        <div className="flex items-center gap-3 mb-4">
          <FileText className="w-6 h-6 text-primary" />
          <h2 className="text-2xl font-bold">Homepage Download Sections</h2>
        </div>
        <p className="text-sm text-muted-foreground mb-5">
          Each entry renders on the homepage exactly like the “Rules &amp; Guidelines” card — heading, description and a glowing button that opens the uploaded PDF on our own domain.
        </p>
        <form onSubmit={addResource} className="space-y-4">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <Input placeholder="Heading (e.g. PPT Template)" value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} required />
            <Input placeholder="Button label (e.g. Download Template)" value={form.button_label} onChange={(e) => setForm({ ...form, button_label: e.target.value })} />
          </div>
          <Textarea placeholder="Description" value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} />
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <Input type="number" placeholder="Display order" value={form.display_order} onChange={(e) => setForm({ ...form, display_order: Number(e.target.value) })} />
            <label className="flex items-center gap-3 px-4 py-2 rounded-xl border-2 border-dashed border-primary/30 bg-primary/5 hover:border-primary/60 cursor-pointer">
              <UploadCloud className="w-5 h-5 text-primary/70" />
              <span className="text-sm text-muted-foreground truncate">{file ? file.name : "Choose PDF / file…"}</span>
              <input type="file" className="hidden" accept=".pdf,.ppt,.pptx,.doc,.docx" onChange={(e) => setFile(e.target.files?.[0] || null)} />
            </label>
          </div>
          <Button type="submit" variant="hero" disabled={saving}>
            <Plus className="mr-2 h-4 w-4" /> {saving ? "Saving…" : "Add Section"}
          </Button>
        </form>
      </Card>

      <Card className="p-6 space-y-3">
        <h3 className="text-lg font-bold">Live Sections ({rows.length})</h3>
        <div className="flex flex-wrap gap-2">
          <Input aria-label="Search homepage resources" placeholder="Search title or filename…" value={search} onChange={(e) => setSearch(e.target.value)} className="min-w-0 flex-1" />
          <div className="flex gap-1" role="group" aria-label="Resource visibility filter">{["all", "visible", "hidden"].map((mode) => <Button key={mode} size="sm" variant={visibility === mode ? "default" : "outline"} aria-pressed={visibility === mode} onClick={() => setVisibility(mode)}>{mode.charAt(0).toUpperCase() + mode.slice(1)}</Button>)}</div>
          <Button asChild size="sm" variant="outline"><a href="/#participant-toolkit" target="_blank" rel="noreferrer"><ExternalLink className="mr-2 h-4 w-4" />Homepage preview</a></Button>
        </div>
        {rows.length === 0 && <p className="text-sm text-muted-foreground py-4 text-center">Nothing published yet.</p>}
        {rows.length > 0 && filteredRows.length === 0 && <p className="text-sm text-muted-foreground">No matching resources.</p>}
        {filteredRows.map((r) => (
          <div key={r.id} className="rounded-xl border p-4 space-y-3">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              <Input defaultValue={r.title} onBlur={(e) => e.target.value !== r.title && update(r.id, { title: e.target.value })} />
              <Input defaultValue={r.button_label} onBlur={(e) => e.target.value !== r.button_label && update(r.id, { button_label: e.target.value })} />
            </div>
            <Textarea defaultValue={r.description} onBlur={(e) => e.target.value !== r.description && update(r.id, { description: e.target.value })} />
            <div className="flex flex-wrap items-center gap-3">
              <div className="flex items-center gap-2 text-sm">
                <Switch checked={r.active} onCheckedChange={(v) => update(r.id, { active: v })} />
                <span className="text-muted-foreground">{r.active ? "Visible" : "Hidden"}</span>
              </div>
              <Input
                type="number"
                className="w-24"
                defaultValue={r.display_order}
                onBlur={(e) => Number(e.target.value) !== r.display_order && update(r.id, { display_order: Number(e.target.value) })}
              />
              {r.file_url && (
                <a href={r.file_url.startsWith("/") ? r.file_url : fileViewUrl(r.file_url, r.file_name || undefined)} target="_blank" rel="noreferrer">
                  <Button size="sm" variant="outline"><ExternalLink className="h-4 w-4 mr-1" /> {r.file_name || "View file"}</Button>
                </a>
              )}
              <label className="text-sm text-primary underline cursor-pointer">
                Replace file
                <input type="file" className="hidden" accept=".pdf,.ppt,.pptx,.doc,.docx" onChange={(e) => e.target.files?.[0] && replaceFile(r.id, e.target.files[0])} />
              </label>
              <Button size="sm" variant="ghost" className="ml-auto" onClick={() => remove(r.id)}>
                <Trash2 className="h-4 w-4 text-destructive" />
              </Button>
            </div>
          </div>
        ))}
      </Card>
    </div>
  );
};

export default ResourceCardsManager;
