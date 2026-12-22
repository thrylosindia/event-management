import { useEffect, useMemo, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Switch } from "@/components/ui/switch";
import { toast } from "sonner";
import { confirmDialog } from "@/lib/dialogs";
import { Clock, FileSpreadsheet, FileText, LayoutGrid, Loader2, Plus, RefreshCw, Trash2 } from "lucide-react";
import { openSlot, paginate, slotRows, teamCards, istTime, krmuSheets, defaultExitTime, KRMU_EVENT, KRMU_COORDINATORS, type ScanSlot, type SlotScan, type RosterMember, type RosterTeam, type SlotRow } from "@/lib/attendance-slots";

const toLocalInput = (iso: string) => { const d = new Date(iso); const p = (n: number) => String(n).padStart(2, "0"); return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}T${p(d.getHours())}:${p(d.getMinutes())}`; };
const safe = (s: string) => s.replace(/[^a-z0-9]+/gi, "-").replace(/^-|-$/g, "").toLowerCase() || "slot";

async function exportPdf(slot: ScanSlot, rows: SlotRow[]) {
  const { jsPDF } = await import("jspdf");
  const doc = new jsPDF({ unit: "pt", format: "a4" });
  const W = doc.internal.pageSize.getWidth(), H = doc.internal.pageSize.getHeight();
  const cols = [["#", 30], ["Team", 70], ["Member", 140], ["Personal ID", 110], ["Roll", 80], ["Status", 50], ["Time", 70]] as const;
  let y = 0;
  const header = () => {
    doc.setFont("helvetica", "bold"); doc.setFontSize(14); doc.text(`AARAMBHATHON · ${slot.label}`, 30, 36);
    doc.setFont("helvetica", "normal"); doc.setFontSize(9);
    const present = rows.filter((r) => r.present).length;
    doc.text(`${istTime(slot.starts_at)} – ${istTime(slot.ends_at)} IST   ·   Present ${present} / ${rows.length}   ·   Absent ${rows.length - present}`, 30, 52);
    y = 72; let x = 30; doc.setFont("helvetica", "bold");
    cols.forEach(([h, w]) => { doc.text(h, x, y); x += w; });
    doc.line(30, y + 4, W - 30, y + 4); y += 18; doc.setFont("helvetica", "normal");
  };
  header();
  rows.forEach((r, i) => {
    if (y > H - 40) { doc.addPage(); header(); }
    const vals = [String(i + 1), r.team_id.replace(/^AARAMBH/, ""), r.member_name, r.member_id, r.roll, r.present ? "Present" : "Absent", r.present ? istTime(r.scanned_at).split(", ").pop() || "" : ""];
    let x = 30;
    vals.forEach((v, j) => { doc.setTextColor(j === 5 && !r.present ? 200 : 0, 0, 0); doc.text(doc.splitTextToSize(v, cols[j][1] - 4)[0] || "", x, y); x += cols[j][1]; });
    doc.setTextColor(0, 0, 0); y += 15;
  });
  doc.save(`attendance-${safe(slot.label)}.pdf`);
}

async function exportExcel(slot: ScanSlot, rows: SlotRow[]) {
  const { default: writeXlsxFile } = await import("write-excel-file/browser");
  const head = ["Team ID", "Team name", "Member", "Personal ID", "Roll", "Status", "Scanned at (IST)", "Scanned by", "Room"].map((value) => ({ value, fontWeight: "bold" as const }));
  const data = [head, ...rows.map((r) => [r.team_id, r.team_name, r.member_name, r.member_id, r.roll, r.present ? "Present" : "Absent", istTime(r.scanned_at), r.scanned_by || "", r.room || ""].map((value) => ({ value })))];
  await writeXlsxFile(data as any, { sheet: slot.label.slice(0, 30) || "Attendance", columns: [14, 24, 24, 20, 14, 10, 20, 26, 10].map((width) => ({ width })) } as any).toFile(`attendance-${safe(slot.label)}.xlsx`);
}

async function exportKrmu(slot: ScanSlot, rows: SlotRow[], exitTime: string) {
  const { default: writeXlsxFile } = await import("write-excel-file/browser");
  const sheets = krmuSheets(rows, exitTime);
  if (!sheets.length) throw new Error("No one has been scanned in this window yet");
  const f = { fontFamily: "Arial", fontSize: 10 } as const;
  const head = ["S.No.", "Roll Number", "Event Date", "Start Time\n(Student In)", "End Time\n(Student Out)", "Category of Event\n(ELC / CLUBS / PAN UNIVERSITY / OTHER EVENTS)"]
    .map((value) => ({ ...f, value, fontWeight: "bold" as const, color: "#FFFFFF", backgroundColor: "#1F3864", align: "center" as const, alignVertical: "center" as const, wrap: true, borderStyle: "thin" as const }));
  const cell = (value: any) => ({ ...f, value, align: "center" as const, borderStyle: "thin" as const });
  const data = sheets.map((sh) => [
    [{ value: "K.R. MANGALAM UNIVERSITY, GURUGRAM", fontFamily: "Arial", fontSize: 18, fontWeight: "bold" as const, align: "center" as const, columnSpan: 6 }, null, null, null, null, null],
    [{ ...f, value: `Event Name: ${KRMU_EVENT}    Venue: ${sh.venue}    Faculty Event Coordinator: ${KRMU_COORDINATORS}`, columnSpan: 6, wrap: true }, null, null, null, null, null],
    [null, null, null, null, null, null],
    head,
    ...sh.rows.map((r, i) => [cell(i + 1), cell(r.roll), cell(r.date), cell(r.inTime), cell(r.outTime), cell(r.category)]),
  ]);
  const columns = [7, 15, 13, 14, 14, 26].map((width) => ({ width }));
  await writeXlsxFile(data.map((d, i) => ({ data: d, sheet: sheets[i].venue.slice(0, 30), columns })) as any).toFile(`KRMU-attendance-${safe(slot.label)}.xlsx`);
}

async function exportCards(slot: ScanSlot, rows: SlotRow[]) {
  const { jsPDF } = await import("jspdf");
  const doc = new jsPDF({ unit: "pt", format: "a4" });
  const W = doc.internal.pageSize.getWidth(), H = doc.internal.pageSize.getHeight();
  const m = 24, gap = 14, cw = (W - m * 2 - gap) / 2, ch = (H - m * 2 - gap - 20) / 2;
  paginate(teamCards(rows), 4).forEach((page, pi) => {
    if (pi) doc.addPage();
    doc.setFont("helvetica", "normal"); doc.setFontSize(8); doc.setTextColor(110);
    doc.text(`${slot.label} · ${istTime(slot.starts_at)} – ${istTime(slot.ends_at)} IST · page ${pi + 1}`, m, m + 6);
    page.forEach((card, i) => {
      const x = m + (i % 2) * (cw + gap), y = m + 18 + Math.floor(i / 2) * (ch + gap);
      const present = card.members.filter((r) => r.present).length;
      doc.setDrawColor(0, 150, 200); doc.setLineWidth(1.2); doc.roundedRect(x, y, cw, ch, 8, 8);
      doc.setFillColor(0, 150, 200); doc.roundedRect(x, y, cw, 46, 8, 8, "F"); doc.rect(x, y + 30, cw, 16, "F");
      doc.setTextColor(255); doc.setFont("helvetica", "bold"); doc.setFontSize(13); doc.text(card.team_id, x + 12, y + 20);
      doc.setFontSize(9); doc.setFont("helvetica", "normal"); doc.text(doc.splitTextToSize(card.team_name, cw - 24)[0], x + 12, y + 36);
      doc.setTextColor(0); doc.setFontSize(9); doc.text(`Present ${present} / ${card.members.length}`, x + 12, y + 62);
      let yy = y + 82;
      card.members.forEach((r) => {
        if (yy > y + ch - 12) return;
        doc.setFont("helvetica", "bold"); doc.setTextColor(0); doc.text(doc.splitTextToSize(r.member_name, cw - 90)[0], x + 12, yy);
        doc.setFont("helvetica", "normal"); doc.setFontSize(7); doc.setTextColor(110); doc.text(r.member_id, x + 12, yy + 10); doc.setFontSize(9);
        doc.setFont("helvetica", "bold"); r.present ? doc.setTextColor(0, 140, 70) : doc.setTextColor(200, 30, 30);
        doc.text(r.present ? "PRESENT" : "ABSENT", x + cw - 12, yy, { align: "right" });
        yy += 26;
      });
    });
  });
  doc.save(`team-cards-${safe(slot.label)}.pdf`);
}

/** Coordinator-defined scan windows: each window allows one scan per member, with exports. */
export default function AttendanceSlots() {
  const [slots, setSlots] = useState<ScanSlot[]>([]);
  const [scans, setScans] = useState<SlotScan[]>([]);
  const [members, setMembers] = useState<RosterMember[]>([]);
  const [teams, setTeams] = useState<RosterTeam[]>([]);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState<string | null>(null);
  const [form, setForm] = useState({ label: "", start: "", end: "" });
  const [exits, setExits] = useState<Record<string, string>>(() => { try { return JSON.parse(localStorage.getItem("krmu-exit-times") || "{}"); } catch { return {}; } });
  const setExit = (id: string, v: string) => setExits((p) => { const n = { ...p, [id]: v }; localStorage.setItem("krmu-exit-times", JSON.stringify(n)); return n; });

  const load = async () => {
    setLoading(true);
    const [s, sc, m, t] = await Promise.all([
      supabase.from("attendance_scan_slots").select("*").order("starts_at"),
      supabase.from("attendance_slot_scans").select("slot_id, member_id, scanned_at, scanned_by, room").limit(20000),
      supabase.from("member_credentials").select("member_id, member_name, member_roll, team_id, member_index").limit(5000),
      supabase.from("teams").select("team_id, team_name").limit(3000),
    ]);
    if (s.error) toast.error(s.error.message);
    setSlots((s.data as any) || []); setScans((sc.data as any) || []); setMembers((m.data as any) || []); setTeams((t.data as any) || []);
    setLoading(false);
  };
  useEffect(() => { load(); }, []);

  const open = useMemo(() => openSlot(slots), [slots]);
  const count = (id: string) => scans.filter((s) => s.slot_id === id).length;

  const add = async () => {
    if (!form.label.trim() || !form.start || !form.end) return toast.error("Enter a name, start and end");
    const starts = new Date(form.start), ends = new Date(form.end);
    if (!(ends > starts)) return toast.error("End must be after start (for 11 pm – 12 am, set the end on the next date)");
    const { error } = await supabase.from("attendance_scan_slots").insert({ label: form.label.trim(), starts_at: starts.toISOString(), ends_at: ends.toISOString(), display_order: slots.length + 1 });
    if (error) return toast.error(error.message);
    setForm({ label: `Scan ${slots.length + 2}`, start: "", end: "" }); toast.success("Scan window added"); load();
  };
  const patch = async (id: string, v: Partial<ScanSlot>) => {
    const { error } = await supabase.from("attendance_scan_slots").update(v).eq("id", id);
    error ? toast.error(error.message) : load();
  };
  const remove = async (s: ScanSlot) => {
    if (!(await confirmDialog(`Delete "${s.label}" and its ${count(s.id)} scans?`, { title: "Delete scan window?", confirmLabel: "Delete", destructive: true }))) return;
    await supabase.from("attendance_scan_slots").delete().eq("id", s.id); load();
  };
  const run = async (key: string, fn: () => Promise<void>) => { setBusy(key); try { await fn(); } catch (e: any) { toast.error(e?.message || "Export failed"); } finally { setBusy(null); } };

  return (
    <Card className="coordinator-card space-y-4 p-4 sm:p-6">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h3 className="flex items-center gap-2 text-lg font-bold"><Clock className="h-5 w-5 text-primary" /> Scan windows</h3>
          <p className="text-sm text-muted-foreground">Each member can be scanned once per window. Scans outside every window are refused. With no active windows, scanning works anytime as before.</p>
        </div>
        <div className="flex items-center gap-2">
          {open ? <Badge className="bg-secondary/15 text-secondary">Open now: {open.label}</Badge> : <Badge variant="outline">No window open</Badge>}
          <Button size="sm" variant="outline" onClick={load}><RefreshCw className="h-4 w-4" /></Button>
        </div>
      </div>

      <div className="grid gap-2 sm:grid-cols-[1fr_1fr_1fr_auto]">
        <Input placeholder={`Name (e.g. Scan ${slots.length + 1})`} value={form.label} onChange={(e) => setForm({ ...form, label: e.target.value })} />
        <label className="text-xs text-muted-foreground">Start (date & time)<Input type="datetime-local" value={form.start} onChange={(e) => setForm({ ...form, start: e.target.value })} /></label>
        <label className="text-xs text-muted-foreground">End (date & time)<Input type="datetime-local" value={form.end} onChange={(e) => setForm({ ...form, end: e.target.value })} /></label>
        <Button className="self-end" onClick={add}><Plus className="mr-1 h-4 w-4" /> Add</Button>
      </div>

      {loading ? <div className="py-6 text-center"><Loader2 className="mx-auto h-5 w-5 animate-spin" /></div> : slots.length === 0 ? (
        <p className="py-4 text-center text-sm text-muted-foreground">No scan windows yet.</p>
      ) : (
        <div className="space-y-3">
          {slots.map((s, idx) => {
            const exit = exits[s.id] || defaultExitTime(idx + 1);
            const rows = () => slotRows(s.id, members, teams, scans);
            return (
              <div key={s.id} className="rounded-xl border border-border/50 p-3">
                <div className="flex flex-wrap items-center gap-2">
                  <Input className="h-8 w-40" defaultValue={s.label} onBlur={(e) => e.target.value.trim() && e.target.value !== s.label && patch(s.id, { label: e.target.value.trim() })} />
                  <Input type="datetime-local" className="h-8 w-auto" defaultValue={toLocalInput(s.starts_at)} onBlur={(e) => e.target.value && patch(s.id, { starts_at: new Date(e.target.value).toISOString() })} />
                  <span className="text-xs text-muted-foreground">to</span>
                  <Input type="datetime-local" className="h-8 w-auto" defaultValue={toLocalInput(s.ends_at)} onBlur={(e) => e.target.value && patch(s.id, { ends_at: new Date(e.target.value).toISOString() })} />
                  <label className="flex items-center gap-1 text-xs"><Switch checked={s.active} onCheckedChange={(v) => patch(s.id, { active: v })} /> Active</label>
                  {open?.id === s.id && <Badge className="bg-secondary/15 text-secondary">LIVE</Badge>}
                  <Badge variant="outline">{count(s.id)} / {members.length} present</Badge>
                  <Button size="icon" variant="ghost" className="ml-auto h-8 w-8" onClick={() => remove(s)}><Trash2 className="h-4 w-4" /></Button>
                </div>
                <div className="mt-2 flex flex-wrap gap-2">
                  <Button size="sm" variant="outline" disabled={!!busy} onClick={() => run(`p${s.id}`, () => exportPdf(s, rows()))}>{busy === `p${s.id}` ? <Loader2 className="mr-1 h-4 w-4 animate-spin" /> : <FileText className="mr-1 h-4 w-4" />} PDF list</Button>
                  <Button size="sm" variant="outline" disabled={!!busy} onClick={() => run(`x${s.id}`, () => exportExcel(s, rows()))}>{busy === `x${s.id}` ? <Loader2 className="mr-1 h-4 w-4 animate-spin" /> : <FileSpreadsheet className="mr-1 h-4 w-4" />} Excel</Button>
                  <span className="flex items-center gap-1 rounded-md border border-primary/30 px-2">
                    <Button size="sm" variant="ghost" className="px-1" disabled={!!busy} onClick={() => run(`k${s.id}`, () => exportKrmu(s, rows(), exit))}>{busy === `k${s.id}` ? <Loader2 className="mr-1 h-4 w-4 animate-spin" /> : <FileSpreadsheet className="mr-1 h-4 w-4 text-primary" />} University sheet (KRMU)</Button>
                    <span className="text-xs text-muted-foreground">exit</span>
                    <Input className="h-7 w-24 text-xs" value={exit} onChange={(e) => setExit(s.id, e.target.value)} />
                  </span>
                  <Button size="sm" variant="outline" disabled={!!busy} onClick={() => run(`c${s.id}`, () => exportCards(s, rows()))}>{busy === `c${s.id}` ? <Loader2 className="mr-1 h-4 w-4 animate-spin" /> : <LayoutGrid className="mr-1 h-4 w-4" />} Team cards PDF (4 per page)</Button>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </Card>
  );
}
