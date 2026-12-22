import { useState } from "react";
import { campaignCall } from "@/lib/email-campaign";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { toast } from "sonner";
import { confirmDialog, promptDialog } from "@/lib/dialogs";
import { Eye, FileUp, Image as ImageIcon, Link2, MousePointerClick, Send } from "lucide-react";

const SENDERS = ["welcome", "support", "updates", "team", "info", "registration", "results", "noreply"];
type R = { email: string; name: string };

export function parseRecipientsCsv(text: string): R[] {
  const lines = text.split(/\r?\n/).map((l) => l.trim()).filter(Boolean);
  if (!lines.length) return [];
  const split = (l: string) => l.split(/,|;|\t/).map((c) => c.replace(/^"|"$/g, "").trim());
  const head = split(lines[0]).map((h) => h.toLowerCase());
  let ei = head.findIndex((h) => h.includes("mail"));
  let ni = head.findIndex((h) => h.includes("name"));
  const hasHeader = ei >= 0;
  if (!hasHeader) { ei = split(lines[0]).findIndex((c) => c.includes("@")); ni = ei === 0 ? 1 : 0; }
  const seen = new Set<string>();
  const out: R[] = [];
  for (const l of lines.slice(hasHeader ? 1 : 0)) {
    const c = split(l);
    const email = (c[ei] || "").toLowerCase();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || seen.has(email)) continue;
    seen.add(email);
    out.push({ email, name: ni >= 0 ? (c[ni] || "") : "" });
  }
  return out;
}

export default function BulkCsvMailer() {
  const [list, setList] = useState<R[]>([]);
  const [sender, setSender] = useState("updates");
  const [senderName, setSenderName] = useState("");
  const [subject, setSubject] = useState("");
  const [heading, setHeading] = useState("");
  const [content, setContent] = useState("Hi {{name}},\n\nWrite your message here.");
  const [preview, setPreview] = useState("");
  const [busy, setBusy] = useState(false);
  const [progress, setProgress] = useState("");
  const [rate, setRate] = useState(50);

  const insert = (snippet: string) => setContent((c) => `${c.trimEnd()}\n\n${snippet}`);
  const payload = () => ({ sender, sender_name: senderName || undefined, subject, heading: heading || subject, content });

  const doPreview = async () => {
    try { const data = await campaignCall("preview", { ...payload(), preview_name: list[0]?.name || "Participant" }); setPreview(data.html); }
    catch (e) { toast.error(e instanceof Error ? e.message : "Preview failed"); }
  };

  const send = async () => {
    if (!list.length || !subject.trim() || !content.trim()) return toast.error("Add a CSV, subject and message");
    if (list.length > 5000) return toast.error("Maximum 5,000 recipients per campaign");
    if (!(await confirmDialog(`Queue this email from ${sender}@aarambhathon.in to ${list.length} people through Brevo at ${rate}/hour?`))) return;
    setBusy(true);
    try {
      await campaignCall("create", { ...payload(), recipients: list, kind: "csv", rate_per_hour: rate });
      setProgress(`${list.length} queued — see campaign history`);
      window.dispatchEvent(new Event("email-campaign-created"));
      toast.success("Campaign saved"); setList([]);
    } catch (e) { toast.error(e instanceof Error ? e.message : "Could not queue campaign"); }
    finally { setBusy(false); }
  };

  return (
    <Card className="p-5 sm:p-6 space-y-4">
      <div><h2 className="text-2xl font-bold">Bulk email from CSV</h2><p className="text-sm text-muted-foreground">Upload a CSV with an email column (name optional). Use {"{{name}}"} to personalise.</p></div>
      <label className="flex cursor-pointer items-center gap-3 rounded-xl border-2 border-dashed border-primary/30 bg-primary/5 p-4">
        <FileUp className="h-5 w-5 text-primary" /><span className="text-sm">{list.length ? `${list.length} recipients loaded` : "Choose CSV file"}</span>
        <input type="file" accept=".csv,text/csv,.txt" className="hidden" onChange={async (e) => { const f = e.target.files?.[0]; if (!f) return; const r = parseRecipientsCsv(await f.text()); setList(r); toast.success(`${r.length} valid unique emails`); e.target.value = ""; }} />
      </label>
      {list.length > 0 && <p className="text-xs text-muted-foreground break-all">{list.slice(0, 5).map((r) => r.email).join(", ")}{list.length > 5 ? ` +${list.length - 5} more` : ""}</p>}
      <div className="grid gap-3 sm:grid-cols-2">
        <div className="flex items-center gap-2"><select value={sender} onChange={(e) => setSender(e.target.value)} className="h-10 flex-1 rounded-md border border-input bg-background px-3 text-sm">{SENDERS.map((s) => <option key={s} value={s}>{s}@aarambhathon.in</option>)}</select></div>
        <Input placeholder="Sender name (e.g. AARAMBHATHON Team)" value={senderName} maxLength={60} onChange={(e) => setSenderName(e.target.value)} />
        <Input placeholder="Subject" value={subject} maxLength={200} onChange={(e) => setSubject(e.target.value)} />
        <Input placeholder="Heading in email (optional)" value={heading} maxLength={200} onChange={(e) => setHeading(e.target.value)} />
        <label className="text-sm">Emails per hour<Input type="number" aria-label="Emails per hour" min={1} max={100} value={rate} onChange={(e) => setRate(Math.max(1, Math.min(100, Number(e.target.value) || 1)))} /></label>
      </div>
      <div className="flex flex-wrap gap-2">
        <Button type="button" size="sm" variant="outline" onClick={async () => { const u = await promptDialog("Image URL (https://…)"); if (u) insert(`![image](${u.trim()})`); }}><ImageIcon className="mr-1 h-4 w-4" />Image</Button>
        <Button type="button" size="sm" variant="outline" onClick={async () => { const u = await promptDialog("Link URL (https://…)"); if (u) insert(`[Link text](${u.trim()})`); }}><Link2 className="mr-1 h-4 w-4" />Link</Button>
        <Button type="button" size="sm" variant="outline" onClick={async () => { const u = await promptDialog("Button URL (https://…)"); if (u) insert(`[[Open]](${u.trim()})`); }}><MousePointerClick className="mr-1 h-4 w-4" />Button</Button>
      </div>
      <Textarea rows={10} value={content} onChange={(e) => setContent(e.target.value)} />
      <p className="text-xs text-muted-foreground">Blank line = new paragraph · **bold** · [text](https://…) link · ![](https://…) image on its own line · [[Button]](https://…) button.</p>
      <div className="flex flex-wrap gap-2">
        <Button variant="outline" onClick={doPreview}><Eye className="mr-2 h-4 w-4" />Preview</Button>
        <Button onClick={send} disabled={busy || !list.length}><Send className="mr-2 h-4 w-4" />{busy ? "Queueing…" : `Queue ${list.length}`}</Button>
        {progress && <span role="status" className="self-center text-sm text-muted-foreground">{progress}</span>}
      </div>
      {preview && <iframe title="Email preview" sandbox="" srcDoc={preview} className="h-[640px] w-full rounded-xl border border-border bg-background" />}
    </Card>
  );
}
