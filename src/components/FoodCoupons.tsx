import { useEffect, useMemo, useRef, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { toast } from "sonner";
import { confirmDialog } from "@/lib/dialogs";
import { csvCell } from "@/lib/csv-safe";
import { sendParticipantNotice } from '@/lib/participant-notice';
import { inviteVolunteer } from '@/lib/volunteer-invite';
import { foodEligible, type Entry } from '../../supabase/functions/_shared/participant-mail-rules';
import { Utensils, Send, Loader2, RefreshCw, Trash2, UserPlus, Download, ScanLine } from "lucide-react";

type Member = { member_id: string; member_name: string; member_email: string | null; team_id: string };
type Coupon = { id: string; meal: string; member_id: string; member_name: string; team_id: string; emailed_at: string | null; redeemed_at: string | null; redeemed_by: string | null };
type Vol = { id: string; email: string; label: string | null };

const FoodCoupons = () => {
  const [members, setMembers] = useState<Member[]>([]);
  const [entries, setEntries] = useState<Entry[]>([]);
  const [paid, setPaid] = useState<Set<string>>(new Set());
  const [coupons, setCoupons] = useState<Coupon[]>([]);
  const [vols, setVols] = useState<Vol[]>([]);
  const [meal, setMeal] = useState("Lunch");
  const [q, setQ] = useState("");
  const [onlyPaid, setOnlyPaid] = useState(false);
  const [busy, setBusy] = useState(false);
  const [queue, setQueue] = useState<{ total: number; done: number; sent: number; failed: { id: string; name: string; error: string }[]; running: boolean } | null>(null);
  const stopRef = useRef(false);
  const [vEmail, setVEmail] = useState("");
  const [vLabel, setVLabel] = useState("");

  const load = async () => {
    const [m, t, c, v, a] = await Promise.all([
      supabase.from("member_credentials").select("member_id, member_name, member_email, team_id").order("team_id").order("member_index"),
      supabase.from("teams").select("team_id, payment_status"),
      supabase.from("food_coupons" as any).select("id, meal, member_id, member_name, team_id, emailed_at, redeemed_at, redeemed_by").order("created_at", { ascending: false }).limit(5000),
      supabase.from("attendance_staff" as any).select("id, email, label").eq("portal", "food").order("created_at"),
      supabase.from('attendance_records').select('member_id,is_present,scanned_by,marked_at,room').eq('is_present', true).not('scanned_by', 'is', null).limit(5000),
    ]);
    const error = [m, t, c, v, a].find(r => r.error)?.error;
    if (error) { setMembers([]); setEntries([]); toast.error(error.message); return; }
    setEntries((a.data || []) as Entry[]);
    setMembers((m.data as any) || []);
    setPaid(new Set(((t.data as any[]) || []).filter((x) => x.payment_status === "approved").map((x) => x.team_id)));
    setCoupons((c.data as any) || []);
    setVols((v.data as any) || []);
  };
  useEffect(() => { load(); }, []);

  const meals = useMemo(() => [...new Set(coupons.map((c) => c.meal))], [coupons]);
  const has = useMemo(() => new Map(coupons.filter((c) => c.meal === meal).map((c) => [c.member_id, c])), [coupons, meal]);
  const byEntry = new Map(entries.filter(foodEligible).map(e => [e.member_id, e]));
  const list = members.filter((m) => byEntry.has(m.member_id) && (!onlyPaid || paid.has(m.team_id)) && (!q || `${m.member_id} ${m.member_name} ${m.team_id}`.toLowerCase().includes(q.toLowerCase())));

  const send = async (ids: string[], resend = false) => {
    if (!meal.trim()) return toast.error("Enter a meal name");
    if (!ids.length) return toast.error("Select members first");
    if (!(await confirmDialog(`Email ${meal} coupons to ${ids.length} member(s)?${resend ? "\nAlready-mailed coupons will be sent again (same QR)." : ""}`, { title: "Send food coupons?", confirmLabel: "Send" }))) return;
    setBusy(true);
    try {
      if (ids.length !== 1) throw new Error('Send each participant their coupon using the button beside their name.');
      await sendParticipantNotice('food', ids[0], { meal: meal.trim(), resend });
      toast.success('Food coupon email accepted');
      await load();
    } catch (e: any) { toast.error(e.message); await load(); } finally { setBusy(false); }
  };

  const pendingAll = list.filter((m) => m.member_email && !has.get(m.member_id)?.emailed_at && !has.get(m.member_id)?.redeemed_at);
  const sendAllQueue = async (targets = pendingAll) => {
    if (!meal.trim()) return toast.error("Enter a meal name");
    if (!targets.length) return toast.info(`Everyone present already has a ${meal} coupon mailed.`);
    if (!(await confirmDialog(`Send ${meal} coupon QR to ${targets.length} present participant(s) who haven't received it yet?\nEmails go out one by one right now. Keep this page open until it finishes.`, { title: "Send to all present?", confirmLabel: "Start sending" }))) return;
    stopRef.current = false;
    const state = { total: targets.length, done: 0, sent: 0, failed: [] as { id: string; name: string; error: string }[], running: true };
    setQueue({ ...state }); setBusy(true);
    let idx = 0;
    const worker = async () => {
      while (!stopRef.current && idx < targets.length) {
        const m = targets[idx++];
        let err = '';
        for (let attempt = 0; attempt < 3; attempt++) {
          try { await sendParticipantNotice('food', m.member_id, { meal: meal.trim() }); err = ''; break; }
          catch (e: any) {
            err = e?.message || 'Failed';
            if (/already|not present|not scanned|suppress|no email|just attempted|Wait one minute/i.test(err)) break;
            await new Promise((r) => setTimeout(r, 1500 * (attempt + 1)));
          }
        }
        if (err && /already/i.test(err)) err = '';
        if (err) state.failed.push({ id: m.member_id, name: m.member_name, error: err }); else state.sent++;
        state.done++;
        setQueue({ ...state, failed: [...state.failed] });
      }
    };
    await Promise.all([worker(), worker(), worker()]);
    state.running = false; setQueue({ ...state, failed: [...state.failed] }); setBusy(false);
    toast[state.failed.length ? 'warning' : 'success'](`${meal}: ${state.sent} sent${state.failed.length ? `, ${state.failed.length} failed` : ''}${stopRef.current ? ' (stopped)' : ''}`);
    load();
  };

  const addVol = async () => {
    const email = vEmail.trim().toLowerCase();
    if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) return toast.error("Enter a valid email");
    const { data, error } = await supabase.from("attendance_staff" as any).insert({ email, label: vLabel.trim() || null, portal: "food", sections: [] }).select('id').single();
    if (error) return toast.error(error.message);
    setVEmail(""); setVLabel(""); load();
    try {
      const volunteer = data as unknown as { id: string } | null;
      if (!volunteer?.id) throw new Error('Saved volunteer could not be found.');
      await inviteVolunteer(volunteer.id);
      toast.success("Volunteer added and invitation accepted for sending");
    } catch (e: any) { toast.error(`Volunteer access saved, but invitation was not sent: ${e.message}`); }
  };
  const removeVol = async (v: Vol) => {
    if (!(await confirmDialog(`Remove ${v.email} from food distribution?`, { title: "Remove volunteer?", confirmLabel: "Remove", destructive: true }))) return;
    await supabase.from("attendance_staff" as any).delete().eq("id", v.id); load();
  };

  const mealRows = coupons.filter((c) => c.meal === meal);
  const served = mealRows.filter((c) => c.redeemed_at).length;
  const exportCsv = () => {
    const lines = [["Meal", "Member ID", "Name", "Team", "Emailed", "Eaten at", "Scanned by"].join(",")].concat(
      mealRows.map((c) => [c.meal, c.member_id, c.member_name, c.team_id, c.emailed_at || "", c.redeemed_at || "", c.redeemed_by || ""].map(csvCell).join(",")));
    const a = document.createElement("a"); a.href = URL.createObjectURL(new Blob([lines.join("\n")], { type: "text/csv" })); a.download = `food-${meal}.csv`; a.click();
  };

  return (
    <div className="space-y-5">
      <Card className="p-6 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="flex items-center gap-2 text-2xl font-bold"><Utensils className="h-6 w-6 text-primary" />Scanned-in participants · Food Coupons</h2>
            <p className="text-sm text-muted-foreground">{list.length} participants present · {meal}</p>
          </div>
          <div className="flex gap-2">
            <Button variant="outline" asChild><a href="/food-distribution-volunteer" target="_blank" rel="noreferrer"><ScanLine className="mr-2 h-4 w-4" />Open scanner</a></Button>
            <Button variant="outline" onClick={load}><RefreshCw className="h-4 w-4" /></Button>
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Input className="max-w-[200px]" placeholder="Meal (e.g. Lunch)" value={meal} onChange={(e) => setMeal(e.target.value)} list="meal-list" />
          <datalist id="meal-list">{["Breakfast", "Lunch", "Snacks", "Dinner", ...meals].map((m) => <option key={m} value={m} />)}</datalist>
          {meals.map((m) => <Button key={m} size="sm" variant={m === meal ? "default" : "outline"} onClick={() => setMeal(m)}>{m}</Button>)}
        </div>
        <div className="grid grid-cols-3 gap-2 text-center">
          {[["Coupons", mealRows.length], ["Eaten", served], ["Remaining", mealRows.length - served]].map(([l, v]) => (
            <div key={l as string} className="rounded-lg border border-border/50 p-3"><p className="text-xl font-bold">{v}</p><p className="text-xs text-muted-foreground">{l}</p></div>
          ))}
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Input className="max-w-xs" placeholder="Search name / ID / team" value={q} onChange={(e) => setQ(e.target.value)} />
          <label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={onlyPaid} onChange={(e) => setOnlyPaid(e.target.checked)} />Payment-verified teams only</label>
          <div className="ml-auto flex gap-2">
            <Button size="sm" disabled={busy || !pendingAll.length} onClick={() => sendAllQueue()}>{queue?.running ? <Loader2 className="mr-1 h-4 w-4 animate-spin" /> : <Send className="mr-1 h-4 w-4" />}Send to all present ({pendingAll.length})</Button>
            <Button variant="outline" size="sm" disabled={!mealRows.length} onClick={exportCsv}><Download className="mr-1 h-4 w-4" />CSV</Button>
          </div>
        </div>
        {queue && (
          <div className="space-y-2 rounded-lg border border-primary/40 p-3 text-sm">
            <div className="flex items-center justify-between gap-2">
              <span>{queue.running ? 'Sending' : 'Finished'} {meal}: {queue.done}/{queue.total} · {queue.sent} sent{queue.failed.length ? ` · ${queue.failed.length} failed` : ''}</span>
              <div className="flex gap-2">
                {queue.running && <Button size="sm" variant="outline" onClick={() => { stopRef.current = true; }}>Stop</Button>}
                {!queue.running && queue.failed.length > 0 && <Button size="sm" variant="outline" onClick={() => sendAllQueue(list.filter((m) => queue.failed.some((f) => f.id === m.member_id)))}>Retry failed</Button>}
                {!queue.running && <Button size="sm" variant="ghost" onClick={() => setQueue(null)}>Close</Button>}
              </div>
            </div>
            <div className="h-2 overflow-hidden rounded bg-muted"><div className="h-full bg-primary transition-all" style={{ width: `${queue.total ? (queue.done / queue.total) * 100 : 0}%` }} /></div>
            {queue.failed.length > 0 && <ul className="max-h-24 overflow-y-auto text-xs text-destructive">{queue.failed.map((f) => <li key={f.id}>{f.id} {f.name}: {f.error}</li>)}</ul>}
          </div>
        )}
        <div className="max-h-[480px] overflow-y-auto rounded-lg border border-border/50">
          <table className="w-full text-sm">
            <thead className="sticky top-0 bg-card text-left text-xs text-muted-foreground"><tr><th className="p-2">Entry / room</th><th className="p-2">Member</th><th className="p-2">Team</th><th className="p-2">{meal || "Meal"}</th><th className="p-2">Email</th></tr></thead>
            <tbody>
              {list.map((m) => {
                const c = has.get(m.member_id);
                return (
                  <tr key={m.member_id} className="border-t border-border/40">
                    <td className="p-2 text-xs">{new Date(byEntry.get(m.member_id)?.marked_at || '').toLocaleString('en-IN')}<p>{byEntry.get(m.member_id)?.room || '—'}</p></td>
                    <td className="p-2"><p className="font-medium">{m.member_name}</p><p className="font-mono text-xs text-muted-foreground">{m.member_id}{!m.member_email && " · no email"}</p></td>
                    <td className="p-2 font-mono text-xs">{m.team_id}</td>
                    <td className="p-2 text-xs">{!c ? <span className="text-muted-foreground">—</span> : c.redeemed_at ? <span className="font-semibold text-primary">Eaten {new Date(c.redeemed_at).toLocaleTimeString("en-IN", { timeStyle: "short" })}</span> : c.emailed_at ? <span>Mailed</span> : <span className="text-accent">Issued</span>}</td>
                    <td className="p-2 text-right"><Button size="sm" variant="outline" disabled={busy || !m.member_email || !!c?.redeemed_at} onClick={() => send([m.member_id], !!c?.emailed_at)}><Send className="mr-1 h-3 w-3" />{c?.emailed_at ? 'Resend' : 'Send coupon'}</Button></td>
                  </tr>
                );
              })}
              {!list.length && <tr><td colSpan={5} className="p-6 text-center text-muted-foreground">No members match.</td></tr>}
            </tbody>
          </table>
        </div>
      </Card>

      <Card className="p-6 space-y-3">
        <h3 className="flex items-center gap-2 text-lg font-bold"><UserPlus className="h-5 w-5 text-primary" />Food distribution volunteers</h3>
        <p className="text-sm text-muted-foreground">Volunteers sign in at /food-volunteer-login with their email + code. They can only scan food coupons.</p>
        <div className="flex flex-wrap gap-2">
          <Input className="max-w-xs" type="email" placeholder="volunteer@email.com" value={vEmail} onChange={(e) => setVEmail(e.target.value)} />
          <Input className="max-w-[180px]" placeholder="Name / counter (optional)" value={vLabel} onChange={(e) => setVLabel(e.target.value)} />
          <Button onClick={addVol}>Add</Button>
        </div>
        <div className="space-y-1">
          {vols.map((v) => (
            <div key={v.id} className="flex items-center justify-between rounded-lg border border-border/50 p-2 text-sm">
              <span>{v.email}{v.label && <span className="text-muted-foreground"> · {v.label}</span>}</span>
              <Button size="icon" variant="ghost" onClick={() => removeVol(v)}><Trash2 className="h-4 w-4 text-destructive" /></Button>
            </div>
          ))}
          {!vols.length && <p className="text-sm text-muted-foreground">No volunteers yet.</p>}
        </div>
      </Card>
    </div>
  );
};

export default FoodCoupons;
