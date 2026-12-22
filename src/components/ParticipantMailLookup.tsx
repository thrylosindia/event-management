import { useEffect, useMemo, useState } from 'react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Badge } from '@/components/ui/badge';
import { Mail, RefreshCw, Send } from 'lucide-react';
import { toast } from 'sonner';
import { supabase } from '@/integrations/supabase/client';
import { MAIL_TYPES, loadParticipantMailData, participantMailRows, type MailKind } from '@/lib/participant-mail-data';
import { sendParticipantNotice } from '@/lib/participant-notice';
import { confirmDialog } from '@/lib/dialogs';
import { functionCall } from '@/lib/function-call';
import { campaignCall } from '@/lib/email-campaign';
export default function ParticipantMailLookup() {
  const [data, setData] = useState<Awaited<ReturnType<typeof loadParticipantMailData>> | null>(null);
  const [kind, setKind] = useState<MailKind>('attendance');
  const [status, setStatus] = useState('all');
  const [team, setTeam] = useState('all');
  const [q, setQ] = useState('');
  const [meal, setMeal] = useState('Lunch');
  const [busy, setBusy] = useState(false);
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [page, setPage] = useState(0);
  const [auditType, setAuditType] = useState('all');
  const [auditStatus, setAuditStatus] = useState('all');
  const [brevoOn, setBrevoOn] = useState(false);
  useEffect(() => { supabase.functions.invoke('email-campaign', { body: { action: 'stats' } }).then(({ data }) => setBrevoOn(!!(data as any)?.brevo_activated && !!(data as any)?.brevo_connected)).catch(() => setBrevoOn(false)); }, []);
  const load = async () => { setBusy(true); try { setData(await loadParticipantMailData()); } catch (e: any) { toast.error(e.message); } finally { setBusy(false); } };
  useEffect(() => { load(); }, []);
  useEffect(() => { setSelected(new Set()); setPage(0); }, [kind, status, team, q, meal]);
  const rows = useMemo(() => data ? participantMailRows(data, kind, meal) : [], [data, kind, meal]);
  const filtered = rows.filter(r => (team === 'all' || r.team_id === team) && (status === 'all' || (status === 'unavailable' ? !!r.reason : !r.reason && r.status === status)) && q.toLowerCase().split(/\s+/).every(w => `${r.member_id} ${r.member_name} ${r.member_email} ${r.team_id} ${r.team_name} ${r.member_roll}`.toLowerCase().includes(w)));
  const sendOne = async (memberId: string) => {
    const m = data?.members.find(x => x.member_id === memberId) as any;
    const t = data?.teams.find(x => x.team_id === m?.team_id) as any;
    if (!m?.member_email) throw new Error('No email on file');
    let body: any;
    if (kind === 'attendance') body = { type: 'member_attendance_qr', to_email: m.member_email, to_name: m.member_name, data: { member_id: m.member_id, member_name: m.member_name, member_email: m.member_email, team_id: m.team_id, team_name: t?.team_name || m.team_id, qr_value: m.member_id, idempotency_key: `lookup-qr-${m.member_id}-${Date.now()}` } };
    else if (kind === 'ppt') { const { data: w } = await supabase.rpc('submission_window' as any); body = { type: 'submission_reminder', to_email: m.member_email, to_name: m.member_name, data: { team_id: m.team_id, team_name: t?.team_name || m.team_id, team_leader: m.member_name, deadline: (w as any)?.deadline || null } }; }
    else {
      if (String(t?.leader_email || '').trim().toLowerCase() !== m.member_email.trim().toLowerCase()) throw new Error('Result emails go to the team leader only.');
      const { data: fresh } = await supabase.from('teams').select('team_leader, result_token, result_grade, marks').eq('team_id', m.team_id).maybeSingle();
      const f = fresh as any;
      if (!f?.result_token) throw new Error('Result link not ready yet');
      body = { type: 'team_result', to_email: m.member_email, data: { team_id: m.team_id, team_name: t?.team_name, team_leader: f.team_leader, recipient_name: m.member_name, total: f.marks ?? 0, grade: f.result_grade, result_token: f.result_token, result_url: `https://aarambhathon.in/results/${f.result_token}`, idempotency_key: `lookup-result-${m.team_id}-${Date.now()}` } };
    }
    const { data: r, error } = await supabase.functions.invoke('send-email', { body });
    if (error || (r as any)?.error) throw new Error((r as any)?.error || error?.message);
  };
  const send = async (ids: string[], individual = false) => {
    if (!ids.length || !await confirmDialog(`Send ${MAIL_TYPES[kind]} to ${ids.length} participant(s)?`, { title: 'Confirm recipients', confirmLabel: 'Send' })) return;
    setBusy(true);
    try {
      if (individual && (kind === 'food' || kind === 'certificate')) {
        await sendParticipantNotice(kind, ids[0], { meal, resend: rows.find(r => r.member_id === ids[0])?.status === 'sent' });
        toast.success('Email accepted');
      } else if (individual) {
        await sendOne(ids[0]);
        toast.success('Email accepted');
      } else {
        if (kind === 'food') throw new Error('Food coupons are sent one participant at a time.');
        if (kind === 'certificate') {
          const result = await functionCall('certificate-notice', { action: 'queue', member_ids: ids, rate_per_hour: 100, resend: status === 'sent', event_id: crypto.randomUUID() });
          toast.success(`${result.queued} recipients queued${result.skipped ? ` · ${result.skipped} skipped` : ''}`);
          window.dispatchEvent(new Event('email-campaign-created'));
          if (result.campaign_id) await campaignCall('run', { campaign_id: result.campaign_id });
          setSelected(new Set()); await load(); return;
        }
        const { data: result, error } = await supabase.functions.invoke('participant-mail-campaign', { body: { kind, member_ids: ids, resend: status === 'sent', event_id: crypto.randomUUID() } });
        if (error || result?.error) throw new Error(result?.error || error?.message);
        toast.success(`${result.queued} recipients queued${result.skipped ? ` · ${result.skipped} skipped` : ''}`);
        window.dispatchEvent(new Event('email-campaign-created'));
      }
      setSelected(new Set()); await load();
    } catch (e: any) { toast.error(e.message); } finally { setBusy(false); }
  };
  return <section id="participant-mail-lookup" className="space-y-4 border-b border-border pb-6">
    <h2 className="flex items-center gap-2 text-2xl font-bold"><Mail className="h-6 w-6 text-primary" />Participant email lookup</h2>
    <div className="flex flex-wrap gap-2">
      <Select value={kind} onValueChange={v => setKind(v as MailKind)}><SelectTrigger className="w-48" aria-label="Email type"><SelectValue /></SelectTrigger><SelectContent>{Object.entries(MAIL_TYPES).map(([k, v]) => <SelectItem key={k} value={k}>{v}</SelectItem>)}</SelectContent></Select>
      <Select value={status} onValueChange={setStatus}><SelectTrigger className="w-44" aria-label="Email status"><SelectValue /></SelectTrigger><SelectContent>{['all', 'pending', 'sent', 'queued', 'failed', 'blocked', 'unavailable'].map(s => <SelectItem key={s} value={s}>{s === 'all' ? 'All statuses' : s === 'pending' ? 'Not sent / pending' : s[0].toUpperCase() + s.slice(1)}</SelectItem>)}</SelectContent></Select>
      <Select value={team} onValueChange={setTeam}><SelectTrigger className="w-60" aria-label="Team filter"><SelectValue /></SelectTrigger><SelectContent><SelectItem value="all">All teams</SelectItem>{data?.teams.map(t => <SelectItem key={t.team_id} value={t.team_id}>{t.team_id} · {t.team_name}</SelectItem>)}</SelectContent></Select>
      {kind === 'food' && <Input className="w-32" aria-label="Meal filter" value={meal} onChange={e => setMeal(e.target.value)} />}
      <Input className="max-w-xs" placeholder="Search participant / email / team" value={q} onChange={e => setQ(e.target.value)} />
      <Button variant="outline" size="icon" aria-label="Refresh email lookup" disabled={busy} onClick={load}><RefreshCw className="h-4 w-4" /></Button>
    </div>
    <div className="flex flex-wrap items-center gap-2 text-sm"><span>{filtered.length} participants</span><span className="text-xs text-muted-foreground">Each Send goes out right away through the site's own email.{kind === 'certificate' ? ' Certificate queues use Primary email only.' : brevoOn ? ' Group sends use Brevo (activated).' : ' Group sends go through Primary email, paced per hour.'}</span>{kind !== 'food' && <><Button size="sm" variant="outline" onClick={() => setSelected(new Set(filtered.filter(r => !r.reason && !['queued', 'blocked'].includes(r.status)).map(r => r.member_id)))}>Select listed</Button><Button size="sm" disabled={busy || !selected.size} onClick={() => send([...selected])}>Queue selected ({selected.size})</Button><Button size="sm" variant="secondary" disabled={busy || !filtered.some(r => !r.reason && r.status === 'pending')} onClick={() => send(filtered.filter(r => !r.reason && r.status === 'pending').map(r => r.member_id))}>Queue pending listed</Button></>}</div>
    <div className="overflow-x-auto"><table className="w-full text-sm"><thead className="text-left text-muted-foreground"><tr><th></th><th className="p-2">Participant</th><th className="p-2">Team</th><th className="p-2">Status / last attempt</th><th className="p-2">Action</th></tr></thead><tbody>{filtered.slice(page * 50, page * 50 + 50).map(r => <tr key={r.member_id} className="border-t border-border"><td>{kind !== 'food' && <input type="checkbox" aria-label={`Select ${r.member_name}`} disabled={!!r.reason || ['queued', 'blocked'].includes(r.status)} checked={selected.has(r.member_id)} onChange={e => setSelected(prev => { const next = new Set(prev); e.target.checked ? next.add(r.member_id) : next.delete(r.member_id); return next; })} />}</td><td className="p-2"><b>{r.member_name}</b><p className="text-xs text-muted-foreground">{r.member_id} · {r.member_email || 'No email'}</p></td><td className="p-2">{r.team_id}<p className="text-xs text-muted-foreground">{r.team_name}</p></td><td className="p-2"><Badge variant={r.status === 'failed' || r.status === 'blocked' ? 'destructive' : 'outline'}>{r.reason || r.status}</Badge>{r.at && <p className="text-xs text-muted-foreground">{new Date(r.at).toLocaleString('en-IN')}</p>}{r.error && <p className="max-w-xs text-xs text-destructive">{r.error}</p>}</td><td className="p-2"><Button size="sm" variant="outline" disabled={busy || !!r.reason || ['queued', 'blocked'].includes(r.status)} onClick={() => send([r.member_id], true)}><Send className="mr-1 h-3 w-3" />{r.status === 'sent' ? 'Resend' : 'Send'}</Button></td></tr>)}</tbody></table>{!filtered.length && <p className="py-6 text-center text-muted-foreground">{busy ? 'Loading participants…' : 'No matching participants'}</p>}</div>
    <div className="flex items-center justify-end gap-3"><Button size="sm" variant="outline" disabled={page === 0} onClick={() => setPage(page - 1)}>Previous</Button><span className="text-xs">{page + 1} / {Math.max(1, Math.ceil(filtered.length / 50))}</span><Button size="sm" variant="outline" disabled={(page + 1) * 50 >= filtered.length} onClick={() => setPage(page + 1)}>Next</Button></div>
    <details className="border-t border-border pt-3"><summary className="cursor-pointer font-semibold">All email types · delivery history</summary><div className="mt-3 flex flex-wrap gap-2"><Select value={auditType} onValueChange={setAuditType}><SelectTrigger className="w-60" aria-label="History email type"><SelectValue /></SelectTrigger><SelectContent><SelectItem value="all">All email types</SelectItem>{[...new Set<string>((data?.audit || []).map(a => a.template))].sort().map(t => <SelectItem key={t} value={t}>{t.replace(/[_-]/g, ' ')}</SelectItem>)}</SelectContent></Select><Select value={auditStatus} onValueChange={setAuditStatus}><SelectTrigger className="w-40" aria-label="History outcome"><SelectValue /></SelectTrigger><SelectContent>{['all', 'sent', 'failed', 'suppressed'].map(s => <SelectItem key={s} value={s}>{s}</SelectItem>)}</SelectContent></Select></div><ul className="mt-3 max-h-80 space-y-2 overflow-auto">{(data?.audit || []).filter(a => (auditType === 'all' || a.template === auditType) && (auditStatus === 'all' || a.status === auditStatus) && (team === 'all' || a.metadata?.team_id === team || data?.members.some(m => m.team_id === team && m.member_email?.toLowerCase() === a.recipient.toLowerCase())) && `${a.recipient} ${a.subject} ${a.template} ${a.metadata?.member_id || ''} ${a.metadata?.team_id || ''}`.toLowerCase().includes(q.toLowerCase())).sort((a, b) => b.created_at.localeCompare(a.created_at)).slice(0, 100).map(a => <li key={a.id} className="flex flex-wrap justify-between gap-2 border-b border-border py-2 text-xs"><span>{a.subject || a.template}<p className="text-muted-foreground">{a.recipient} · {a.metadata?.team_id || '—'}</p>{a.error && <p className="text-destructive">{a.error}</p>}</span><span>{a.status} · {new Date(a.created_at).toLocaleString('en-IN')}</span></li>)}</ul></details>
  </section>;
}