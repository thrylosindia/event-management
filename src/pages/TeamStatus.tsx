import { useEffect, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { QRCodeSVG } from "qrcode.react";
import { supabase } from "@/integrations/supabase/client";
import Navbar from "@/components/Navbar";
import Footer from "@/components/Footer";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { toast } from "sonner";
import { fileViewUrl } from "@/lib/file-link";
import {
  Loader2, CheckCircle2, Clock, XCircle, Receipt, DoorOpen, Trophy, FileUp, Users, Bell, User, RefreshCw,
  CalendarPlus, QrCode, LogOut, ShieldCheck, Copy, Award, IdCard, Download, KeyRound,
} from "lucide-react";

type Status = {
  found: boolean; team_id: string; team_name: string; team_leader: string; team_logo_url: string | null;
  me: { member_id: string; name: string; photo_url: string | null; card_url: string | null; certificate_url: string | null; is_leader: boolean };
  members: any[]; registered_at: string; payment_status: string; payment_amount: number;
  payment_transaction_id: string | null; payment_reviewed_at: string | null; payment_note: string | null;
  receipt_token: string | null; receipt_no: string | null; is_finalist: boolean; room_number: string | null; room_slot: string | null;
  result_token: string | null;
  submission: { status: string; file_name: string | null; uploaded_at: string; version: number } | null;
  change_requests: { status: string; created_at: string; reviewed_at: string | null; review_note: string | null; member_count: number; amount_due: number }[];
};

const EVENT_DAY = "2026-11-20";
const LAST_ID = "ts-last-member-id";
const SESSION = "ts-session";
const fmt = (d?: string | null) => (d ? new Date(d).toLocaleString("en-IN", { dateStyle: "medium", timeStyle: "short" }) : "—");

const payMeta: Record<string, { label: string; icon: any; cls: string; text: string }> = {
  approved: { label: "Verified", icon: CheckCircle2, cls: "border-primary/50 bg-primary/10 text-primary", text: "Your payment is verified and your registration is confirmed." },
  rejected: { label: "Not confirmed", icon: XCircle, cls: "border-destructive/50 bg-destructive/10 text-destructive", text: "Your payment could not be confirmed. Please complete the payment to finish your registration." },
  pending: { label: "Under verification", icon: Clock, cls: "border-accent/50 bg-accent/10 text-accent", text: "We received your registration. A coordinator will verify your payment shortly." },
};

/** Parse "10:00–12:00" style slot into [start,end] HH:MM. */
export function parseSlot(slot?: string | null): [string, string] | null {
  const m = (slot || "").match(/(\d{1,2})[:.](\d{2})\s*(am|pm)?\s*[-–to]+\s*(\d{1,2})[:.](\d{2})\s*(am|pm)?/i);
  if (!m) return null;
  const h = (hh: string, ap?: string) => { let n = +hh % 12; if (!ap || ap.toLowerCase() === "pm") n += ap ? 12 : +hh === 12 ? 12 : 0; if (!ap) n = +hh; return String(n).padStart(2, "0"); };
  return [`${h(m[1], m[3] || m[6])}:${m[2]}`, `${h(m[4], m[6])}:${m[5]}`];
}

const call = async (type: string, data: any) => {
  const { data: r, error } = await supabase.functions.invoke("send-email", { body: { type, data } });
  if (error || (r as any)?.error) {
    let msg = (r as any)?.error;
    try { msg = msg || (await (error as any)?.context?.json())?.error; } catch { /* ignore */ }
    throw new Error(msg || "Something went wrong — try again");
  }
  return r as any;
};

const TeamStatus = () => {
  const [params] = useSearchParams();
  const [memberId, setMemberId] = useState(params.get("id") || localStorage.getItem(LAST_ID) || "");
  const [pass, setPass] = useState("");
  const [busy, setBusy] = useState(false);
  const [data, setData] = useState<Status | null>(null);

  useEffect(() => {
    document.title = "Team Status — AARAMBHATHON";
    const s = sessionStorage.getItem(SESSION);
    if (s) { try { const { id, p } = JSON.parse(s); if (id && p) lookup(id, p); } catch { sessionStorage.removeItem(SESSION); } }
  }, []);

  const lookup = async (raw: string, rawPass: string) => {
    const id = raw.trim().toUpperCase();
    const p = rawPass.trim();
    if (!id) return toast.error("Enter your personal AARAMBHATHON ID");
    if (!p) return toast.error("Enter your team passcode");
    setBusy(true);
    try {
      const r = await call("member_status_lookup", { member_id: id, passcode: p });
      if (!r.status?.found) throw new Error("No team found for this ID");
      localStorage.setItem(LAST_ID, id);
      sessionStorage.setItem(SESSION, JSON.stringify({ id, p }));
      setData(r.status);
    } catch (err: any) { toast.error(err.message); sessionStorage.removeItem(SESSION); }
    finally { setBusy(false); }
  };
  const open = (e?: React.FormEvent) => { e?.preventDefault(); lookup(memberId, pass); };

  const signOut = () => { sessionStorage.removeItem(SESSION); setData(null); };
  const reload = () => { const s = sessionStorage.getItem(SESSION); if (s) { const { id, p } = JSON.parse(s); lookup(id, p); } };

  const slot = parseSlot(data?.room_slot);
  const addToCalendar = () => {
    if (!data) return;
    const [s, e] = slot || ["09:00", "18:00"];
    const d = EVENT_DAY.replace(/-/g, "");
    const t = (x: string) => `${d}T${x.replace(":", "")}00`;
    const ics = [
      "BEGIN:VCALENDAR", "VERSION:2.0", "PRODID:-//AARAMBHATHON//Team Status//EN", "BEGIN:VEVENT",
      `UID:${data.me.member_id}-${d}@aarambhathon.in`, `DTSTAMP:${new Date().toISOString().replace(/[-:]/g, "").split(".")[0]}Z`,
      `DTSTART;TZID=Asia/Kolkata:${t(s)}`, `DTEND;TZID=Asia/Kolkata:${t(e)}`,
      `SUMMARY:AARAMBHATHON — ${data.team_name}${data.room_number ? ` (Room ${data.room_number})` : ""}`,
      `LOCATION:${data.room_number ? `Room ${data.room_number}, ` : ""}K.R. Mangalam University`,
      `DESCRIPTION:Team ${data.team_id} · Your ID ${data.me.member_id}. Carry your QR pass for check-in.`,
      "BEGIN:VALARM", "TRIGGER:-PT30M", "ACTION:DISPLAY", "DESCRIPTION:AARAMBHATHON starts in 30 minutes", "END:VALARM",
      "END:VEVENT", "END:VCALENDAR",
    ].join("\r\n");
    const a = document.createElement("a");
    a.href = URL.createObjectURL(new Blob([ics], { type: "text/calendar" }));
    a.download = `aarambhathon-${data.team_id}.ics`; a.click();
  };

  const downloadPass = () => {
    const svg = document.getElementById("pass-qr");
    if (!svg || !data) return;
    const xml = new XMLSerializer().serializeToString(svg);
    const img = new Image();
    img.onload = () => {
      const c = document.createElement("canvas"); c.width = 600; c.height = 760;
      const g = c.getContext("2d")!;
      g.fillStyle = "#0a0f1a"; g.fillRect(0, 0, 600, 760);
      g.fillStyle = "#00c2ff"; g.font = "bold 34px sans-serif"; g.textAlign = "center"; g.fillText("AARAMBHATHON", 300, 64);
      g.fillStyle = "#ffffff"; g.fillRect(100, 100, 400, 400); g.drawImage(img, 120, 120, 360, 360);
      g.fillStyle = "#ffffff"; g.font = "bold 30px monospace"; g.fillText(data.me.member_id, 300, 560);
      g.font = "24px sans-serif"; g.fillText(data.me.name, 300, 605);
      g.fillStyle = "#9aa4b2"; g.font = "20px sans-serif"; g.fillText(`${data.team_name} · ${data.team_id}`, 300, 645);
      if (data.room_number) { g.fillStyle = "#00c2ff"; g.fillText(`Room ${data.room_number}${data.room_slot ? ` · ${data.room_slot}` : ""}`, 300, 685); }
      const a = document.createElement("a"); a.href = c.toDataURL("image/png"); a.download = `aarambhathon-pass-${data.me.member_id}.png`; a.click();
    };
    img.src = "data:image/svg+xml;base64," + btoa(unescape(encodeURIComponent(xml)));
  };

  const pay = payMeta[data?.payment_status || "pending"] || payMeta.pending;
  const PayIcon = pay.icon;

  const steps = data ? [
    { label: "Registered", done: true },
    { label: "Payment verified", done: data.payment_status === "approved" },
    { label: "PPT submitted", done: !!data.submission },
    { label: "Finalist", done: data.is_finalist },
    { label: "Room allotted", done: !!data.room_number },
  ] : [];

  const updates = data ? [
    { at: data.registered_at, title: "Registration received", body: `Team ${data.team_name} registered with ID ${data.team_id}.` },
    data.payment_reviewed_at && { at: data.payment_reviewed_at, title: data.payment_status === "approved" ? "Payment verified" : "Payment not confirmed", body: data.payment_note || pay.text },
    data.submission && { at: data.submission.uploaded_at, title: "Presentation submitted", body: `Version ${data.submission.version}` },
    ...data.change_requests.map((c) => ({ at: c.reviewed_at || c.created_at, title: `Member change ${c.status}`, body: c.review_note || `${c.member_count} replacement(s) · ₹${c.amount_due}` })),
    data.is_finalist && { at: null, title: "Selected as finalist", body: data.room_number ? `Your room: ${data.room_number}${data.room_slot ? ` · ${data.room_slot}` : ""}` : "Room will be announced soon." },
  ].filter(Boolean).sort((a: any, b: any) => (b.at ? +new Date(b.at) : Infinity) - (a.at ? +new Date(a.at) : Infinity)) as { at: string | null; title: string; body: string }[] : [];

  return (
    <div className="min-h-screen">
      <Navbar />
      <main className="container mx-auto max-w-4xl px-3 pb-16 pt-24 sm:px-4 sm:pt-28">
        <div className="text-center">
          <p className="text-xs uppercase tracking-[.3em] text-primary">Participant Portal</p>
          <h1 className="mt-2 text-3xl font-black sm:text-4xl md:text-5xl glow-text-primary">Team Status</h1>
          <p className="mt-3 text-muted-foreground">Enter your personal AARAMBHATHON ID and your team passcode (the one used for PPT submission).</p>
        </div>

        {!data && (
          <form onSubmit={open} className="mx-auto mt-8 max-w-md space-y-3 rounded-2xl border border-primary/25 bg-card/60 p-5 backdrop-blur">
            <label className="text-xs uppercase tracking-widest text-muted-foreground">Personal AARAMBHATHON ID</label>
            <Input placeholder="e.g. AAR-ABC123" value={memberId} disabled={busy} onChange={(e) => setMemberId(e.target.value)} className="font-mono uppercase" autoComplete="off" />
            <label className="text-xs uppercase tracking-widest text-muted-foreground">Team passcode</label>
            <Input type="password" placeholder="Same passcode used for PPT submission" value={pass} disabled={busy} onChange={(e) => setPass(e.target.value)} autoComplete="current-password" />
            <Button type="submit" disabled={busy || !memberId.trim() || !pass.trim()} className="w-full">
              {busy ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <KeyRound className="mr-2 h-4 w-4" />}
              Check status
            </Button>
            <p className="text-[11px] text-muted-foreground">Your personal ID is in your registration confirmation email. Any team member can sign in with their own ID.</p>
          </form>
        )}

        {data && (
          <div className="mt-8 space-y-5 animate-fade-in">
            <section className="flex flex-wrap items-center gap-3 rounded-2xl border border-primary/25 bg-card/60 p-4 backdrop-blur sm:gap-4 sm:p-5">
              <div className="flex h-16 w-16 items-center justify-center overflow-hidden rounded-xl border border-primary/30 bg-primary/10">
                {data.team_logo_url ? <img src={data.team_logo_url} alt="" className="h-full w-full object-cover" /> : <Users className="h-7 w-7 text-primary" />}
              </div>
              <div className="min-w-0 flex-1">
                <h2 className="truncate text-xl font-bold sm:text-2xl">{data.team_name}</h2>
                <p className="break-all font-mono text-xs text-muted-foreground sm:text-sm">{data.team_id} · Signed in as {data.me.name}</p>
              </div>
              <div className="grid w-full grid-cols-2 gap-2 sm:flex sm:w-auto">
                <Button variant="outline" size="sm" onClick={reload} disabled={busy}><RefreshCw className={`mr-2 h-4 w-4 ${busy ? "animate-spin" : ""}`} />Refresh</Button>
                <Button variant="ghost" size="sm" onClick={signOut}><LogOut className="mr-2 h-4 w-4" />Sign out</Button>
              </div>
            </section>

            <section className="rounded-2xl border border-primary/25 bg-card/60 p-4 sm:p-5">
              <ol className="grid grid-cols-5 gap-1">
                {steps.map((s, i) => (
                  <li key={s.label} className="flex flex-col items-center text-center">
                    <span className={`flex h-8 w-8 items-center justify-center rounded-full border text-xs font-bold ${s.done ? "border-primary bg-primary text-primary-foreground" : "border-border text-muted-foreground"}`}>{s.done ? <CheckCircle2 className="h-4 w-4" /> : i + 1}</span>
                    <span className="mt-1.5 text-[10px] leading-tight text-muted-foreground sm:text-xs">{s.label}</span>
                  </li>
                ))}
              </ol>
            </section>

            <div className="grid gap-5 md:grid-cols-[260px_1fr]">
              <section className="rounded-2xl border border-primary/40 bg-card/70 p-5 text-center">
                <p className="flex items-center justify-center gap-1.5 text-xs uppercase tracking-widest text-primary"><QrCode className="h-3.5 w-3.5" />My check-in pass</p>
                <div className="mx-auto mt-3 w-fit rounded-xl bg-foreground p-3">
                  <QRCodeSVG id="pass-qr" value={data.me.member_id} size={170} level="M" />
                </div>
                <button className="mt-3 inline-flex items-center gap-1.5 font-mono text-lg font-bold" onClick={() => { navigator.clipboard.writeText(data.me.member_id); toast.success("ID copied"); }}>
                  {data.me.member_id}<Copy className="h-3.5 w-3.5 text-muted-foreground" />
                </button>
                <p className="text-sm">{data.me.name}{data.me.is_leader && <Badge variant="secondary" className="ml-2">Leader</Badge>}</p>
                <p className="mt-1 text-[11px] text-muted-foreground">Show this at the desk — staff scan it to mark you present.</p>
                <Button size="sm" variant="outline" className="mt-3 w-full" onClick={downloadPass}><Download className="mr-2 h-4 w-4" />Save pass</Button>
              </section>

              <div className="space-y-5">
                <div className="grid gap-4 sm:grid-cols-2">
                  <div className={`rounded-2xl border p-5 ${pay.cls}`}>
                    <p className="text-xs uppercase tracking-widest opacity-80">Payment · ₹{data.payment_amount}</p>
                    <p className="mt-2 flex items-center gap-2 text-lg font-bold"><PayIcon className="h-5 w-5" />{pay.label}</p>
                    <p className="mt-1 text-xs opacity-90">{pay.text}</p>
                  </div>
                  <div className="rounded-2xl border border-primary/25 bg-card/60 p-5">
                    <p className="text-xs uppercase tracking-widest text-muted-foreground">Finals</p>
                    <p className="mt-2 flex items-center gap-2 text-lg font-bold">
                      {data.is_finalist ? <><Trophy className="h-5 w-5 text-primary" />Finalist</> : <><Clock className="h-5 w-5 text-muted-foreground" />Not announced</>}
                    </p>
                    {data.room_number && <p className="mt-1 flex items-center gap-1 text-sm text-primary"><DoorOpen className="h-4 w-4" />Room {data.room_number}{data.room_slot ? ` · ${data.room_slot}` : ""}</p>}
                  </div>
                </div>

                <section className="rounded-2xl border border-primary/25 bg-card/60 p-5">
                  <p className="mb-3 text-xs uppercase tracking-widest text-muted-foreground">Quick actions</p>
                  <div className="grid gap-2 sm:grid-cols-2">
                    <Button variant="outline" onClick={addToCalendar}><CalendarPlus className="mr-2 h-4 w-4" />Add to calendar</Button>
                    {data.receipt_token && <Button asChild variant="outline"><Link to={`/receipt/${data.receipt_token}`}><Receipt className="mr-2 h-4 w-4" />Receipt {data.receipt_no ? `#${data.receipt_no}` : ""}</Link></Button>}
                    {data.payment_status === "rejected" && <Button asChild><Link to="/register">Complete payment</Link></Button>}
                    <Button asChild variant="outline"><Link to="/submit-ppt"><FileUp className="mr-2 h-4 w-4" />{data.submission ? "View submission" : "Submit presentation"}</Link></Button>
                    {data.me.card_url && <Button asChild variant="outline"><a href={fileViewUrl(data.me.card_url)} target="_blank" rel="noreferrer"><IdCard className="mr-2 h-4 w-4" />My ID card</a></Button>}
                    {data.me.certificate_url && <Button asChild variant="outline"><a href={fileViewUrl(data.me.certificate_url)} target="_blank" rel="noreferrer"><Award className="mr-2 h-4 w-4" />My certificate</a></Button>}
                    {data.result_token && <Button asChild variant="outline"><Link to={`/results/${data.result_token}`}><Trophy className="mr-2 h-4 w-4" />Team result</Link></Button>}
                    {data.me.is_leader && <Button asChild variant="ghost"><Link to="/team-update">Request member change</Link></Button>}
                  </div>
                </section>
              </div>
            </div>

            <div className="grid gap-5 md:grid-cols-2">
              <section className="rounded-2xl border border-primary/25 bg-card/60 p-5">
                <h3 className="flex items-center gap-2 font-bold"><Users className="h-4 w-4 text-primary" />Members</h3>
                <ul className="mt-3 space-y-2">
                  {(data.members || []).map((m: any, i: number) => (
                    <li key={i} className="flex items-center gap-3 rounded-lg border border-border/50 bg-background/30 p-2">
                      <span className="flex h-9 w-9 items-center justify-center overflow-hidden rounded-full bg-primary/10">
                        {m?.photo_url ? <img src={m.photo_url} alt="" className="h-full w-full object-cover" /> : <User className="h-4 w-4 text-primary" />}
                      </span>
                      <span className="min-w-0 flex-1 text-sm font-medium break-words">{m?.name || String(m)}
                        {m?.university_name && <span className="block text-xs text-muted-foreground">{m.university_name}</span>}
                        {(m?.course || m?.roll) && <span className="block text-xs text-muted-foreground">{[m.course, m.roll].filter(Boolean).join(" · ")}</span>}
                      </span>
                      {i === 0 && <Badge variant="secondary">Leader</Badge>}
                    </li>
                  ))}
                  {!data.members?.length && <p className="text-sm text-muted-foreground">No member details yet.</p>}
                </ul>
              </section>
              <section className="rounded-2xl border border-primary/25 bg-card/60 p-5">
                <h3 className="flex items-center gap-2 font-bold"><Bell className="h-4 w-4 text-primary" />Team updates</h3>
                <ol className="mt-3 space-y-3 border-l border-primary/30 pl-4">
                  {updates.map((u, i) => (
                    <li key={i} className="relative">
                      <span className="absolute -left-[21px] top-1.5 h-2.5 w-2.5 rounded-full bg-primary" />
                      <p className="text-sm font-semibold">{u.title}</p>
                      <p className="text-xs text-muted-foreground">{u.body}</p>
                      {u.at && <p className="mt-0.5 text-[11px] text-muted-foreground/80">{fmt(u.at)}</p>}
                    </li>
                  ))}
                </ol>
              </section>
            </div>
          </div>
        )}
      </main>
      <Footer />
    </div>
  );
};

export default TeamStatus;
