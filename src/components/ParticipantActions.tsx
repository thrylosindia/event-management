import { snapshotRows, snapshotCounts } from "@/lib/snapshot";
import { useEffect, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Bookmark, CheckCircle2, Download, FileCheck2, FileText, Search, Upload, XCircle } from "lucide-react";
import { downloadText, inspectPresentation } from "@/lib/participant-tools";
import { fileViewUrl } from "@/lib/file-link";

function useSaved<T>(key: string, initial: T) {
  const [value, setValue] = useState<T>(() => {
    try { return JSON.parse(localStorage.getItem(key) || "null") ?? initial; } catch { return initial; }
  });
  useEffect(() => { try { localStorage.setItem(key, JSON.stringify(value)); } catch { /* device storage unavailable */ } }, [key, value]);
  return [value, setValue] as const;
}

const Tool = ({ title, icon, children }: { title: string; icon: React.ReactNode; children: React.ReactNode }) => (
  <div className="min-w-0 rounded-lg border border-border bg-card/55 p-5 sm:p-6">
    <div className="mb-5 flex items-center gap-3 text-primary">{icon}<h3 className="text-xl font-bold text-foreground">{title}</h3></div>
    {children}
  </div>
);

export function PresentationPreflight() {
  const [result, setResult] = useState<{ valid: boolean; message: string } | null>(null);
  const [filename, setFilename] = useState("");
  const [busy, setBusy] = useState(false);
  const check = async (file?: File) => {
    if (!file) return;
    setBusy(true); setResult(null); setFilename(file.name);
    try { setResult(await inspectPresentation(file)); }
    catch { setResult({ valid: false, message: "This file could not be read. Choose it again." }); }
    finally { setBusy(false); }
  };
  return <Tool title="Check your presentation" icon={<FileCheck2 className="h-5 w-5" />}>
    <label className="flex cursor-pointer flex-col items-center gap-3 rounded-lg border border-dashed border-primary/40 bg-primary/5 p-6 text-center focus-within:ring-2 focus-within:ring-ring">
      <Upload className="h-6 w-6 text-primary" /><span className="text-sm font-medium">Choose PDF, PPT or PPTX</span><span className="text-xs text-muted-foreground">Up to 5 MB · checked on this device</span>
      <Input type="file" aria-label="Presentation file to check" accept=".pdf,.ppt,.pptx" className="sr-only" disabled={busy} onChange={(e) => { void check(e.target.files?.[0]); e.target.value = ""; }} />
    </label>
    {filename && <p className="mt-3 break-all text-sm text-muted-foreground">{filename}</p>}
    {busy && <p role="status" className="mt-3 text-sm">Checking file…</p>}
    {result && <div role="status" className={`mt-4 flex items-start gap-2 text-sm ${result.valid ? "text-primary" : "text-destructive"}`}>{result.valid ? <CheckCircle2 className="h-5 w-5 shrink-0" /> : <XCircle className="h-5 w-5 shrink-0" />}<p>{result.message}</p></div>}
    <Button asChild variant="outline" className="mt-5 w-full"><a href="/submit-ppt">Go to submission</a></Button>
  </Tool>;
}

const SCRIPT_PARTS = ["Problem", "Who needs it", "Our solution", "Demo walkthrough", "Impact & next steps"];
export function PitchScriptBuilder() {
  const [script, setScript] = useSaved<Record<string, string>>("aar.pitch-script.v1", {});
  const hasContent = SCRIPT_PARTS.some((part) => script[part]?.trim());
  return <Tool title="Build your pitch script" icon={<FileText className="h-5 w-5" />}>
    <div className="space-y-3">{SCRIPT_PARTS.map((part, i) => <div key={part}><label htmlFor={`pitch-script-${i}`} className="mb-1 block text-sm font-medium">{part}</label><Textarea id={`pitch-script-${i}`} rows={2} maxLength={2000} value={script[part] || ""} onChange={(e) => setScript({ ...script, [part]: e.target.value })} /></div>)}</div>
    <Button className="mt-5 w-full" disabled={!hasContent} onClick={() => downloadText(SCRIPT_PARTS.map((part) => `${part}\n${script[part] || ""}`).join("\n\n"), "aarambhathon-pitch.txt")}><Download className="mr-2 h-4 w-4" />Download script</Button>
  </Tool>;
}

type Resource = { id: string; title: string; description: string; button_label: string; file_url: string | null; file_name: string | null };
export function ParticipantResourceLibrary() {
  const [search, setSearch] = useState("");
  const [savedOnly, setSavedOnly] = useState(false);
  const [saved, setSaved] = useSaved<string[]>("aar.saved-resources.v1", []);
  const query = useQuery({ queryKey: ["participant-resources"], queryFn: () => snapshotRows<Resource>("site_resources", async () => {
    const { data, error } = await supabase.from("site_resources" as any).select("id,title,description,button_label,file_url,file_name").eq("active", true).order("display_order");
    if (error) throw error;
    return (data || []) as unknown as Resource[];
  }), staleTime: 5 * 60_000 });
  const rows = (query.data || []).filter((r) => r.file_url && (!savedOnly || saved.includes(r.id)) && `${r.title} ${r.description}`.toLowerCase().includes(search.toLowerCase()));
  return <Tool title="Resource library" icon={<Bookmark className="h-5 w-5" />}>
    <div className="mb-4 flex items-center gap-2"><div className="relative min-w-0 flex-1"><Search className="absolute left-3 top-3 h-4 w-4 text-muted-foreground" /><Input aria-label="Search resources" placeholder="Search resources" className="pl-9" value={search} onChange={(e) => setSearch(e.target.value)} /></div><Button size="icon" variant={savedOnly ? "default" : "outline"} aria-label="Show saved resources" title="Show saved resources" aria-pressed={savedOnly} onClick={() => setSavedOnly(!savedOnly)}><Bookmark className="h-4 w-4" /></Button></div>
    {query.isLoading ? <p role="status" className="text-sm text-muted-foreground">Loading resources…</p> : query.isError ? <Button variant="outline" onClick={() => query.refetch()}>Retry loading resources</Button> : rows.length === 0 ? <p className="text-sm text-muted-foreground">{search || savedOnly ? "No matching resources." : "No files published yet."}</p> : <div className="max-h-[32rem] divide-y divide-border overflow-y-auto">{rows.map((r) => <div key={r.id} className="py-4 first:pt-0"><h4 className="break-words font-semibold">{r.title}</h4><p className="mt-1 break-words text-sm text-muted-foreground">{r.description}</p><div className="mt-3 flex items-center gap-2"><Button asChild size="sm" variant="outline" className="h-auto min-h-9 whitespace-normal"><a href={fileViewUrl(r.file_url, r.file_name)} target="_blank" rel="noreferrer"><Download className="mr-2 h-4 w-4 shrink-0" />{r.button_label || "Open file"}</a></Button><Button size="icon" variant="ghost" aria-label={`${saved.includes(r.id) ? "Unsave" : "Save"} ${r.title}`} title="Save resource" aria-pressed={saved.includes(r.id)} onClick={() => setSaved(saved.includes(r.id) ? saved.filter((id) => id !== r.id) : [...saved, r.id])}><Bookmark className={`h-4 w-4 ${saved.includes(r.id) ? "fill-primary text-primary" : ""}`} /></Button></div></div>)}</div>}
  </Tool>;
}