import { useEffect, useMemo, useState } from 'react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Checkbox } from '@/components/ui/checkbox';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Badge } from '@/components/ui/badge';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { functionCall } from '@/lib/function-call';
import { campaignCall } from '@/lib/email-campaign';
import { confirmDialog } from '@/lib/dialogs';
import { toast } from 'sonner';
import { Eye, Mail, RefreshCw, Save, Send } from 'lucide-react';
import EmailCampaigns from './EmailCampaigns';
import { CERTIFICATE_KIND, type RoundResult } from '../../supabase/functions/_shared/certificate-results-rules';
type Team = { team_id: string; team_name: string; rounds: RoundResult[] };
type Member = { member_id: string; member_name: string; member_email: string | null; team_id: string };
export default function CertificateResultsMailer() {
  const [teams, setTeams] = useState<Team[]>([]), [members, setMembers] = useState<Member[]>([]);
  const [finalists, setFinalists] = useState<string[]>([]), [winners, setWinners] = useState<string[]>(['', '', '']);
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [search, setSearch] = useState(''), [teamSearch, setTeamSearch] = useState(''), [scope, setScope] = useState('all');
  const [rate, setRate] = useState(100), [busy, setBusy] = useState(false), [error, setError] = useState('');
  const [preview, setPreview] = useState('');
  const call = (action: string, extra: Record<string, unknown> = {}) => functionCall('certificate-notice', { action, finalists, winners, ...extra }, ['catalog', 'preview'].includes(action));
  const load = async () => {
    setBusy(true); setError('');
    try { const r = await functionCall('certificate-notice', { action: 'catalog' }, true); setTeams(r.teams); setMembers(r.members); setFinalists(r.finalists); setWinners([r.winners[0] || '', r.winners[1] || '', r.winners[2] || '']); }
    catch (e) { setError((e as Error).message); } finally { setBusy(false); }
  };
  useEffect(() => { void load(); }, []);
  const valid = finalists.length === 10 && winners.every(w => finalists.includes(w)) && new Set(winners).size === 3;
  const visible = useMemo(() => members.filter(m => (scope === 'all' || (scope === 'finalists' ? finalists.includes(m.team_id) : scope === 'winners' ? winners.includes(m.team_id) : !finalists.includes(m.team_id))) && `${m.member_id} ${m.member_name} ${m.member_email || ''} ${m.team_id}`.toLowerCase().includes(search.toLowerCase())), [members, finalists, winners, scope, search]);
  const action = async (fn: () => Promise<void>) => { setBusy(true); setError(''); try { await fn(); } catch (e) { setError((e as Error).message); toast.error((e as Error).message); } finally { setBusy(false); } };
  const queue = async (ids: string[]) => {
    if (!ids.length || !await confirmDialog(`Queue certificate and round-result notices for ${ids.length} participants at ${rate} emails/hour through Primary email? Already queued or sent versions will be skipped.`, { title: 'Confirm certificate emails', confirmLabel: 'Queue & start' })) return;
    await action(async () => {
      await call('save');
      const r = await call('queue', { member_ids: ids, rate_per_hour: rate });
      window.dispatchEvent(new Event('email-campaign-created')); setSelected(new Set());
      toast.success(`${r.queued} emails queued${r.skipped ? ` · ${r.skipped} already queued or sent` : ''}`);
      if (r.campaign_id) { await campaignCall('run', { campaign_id: r.campaign_id }); window.dispatchEvent(new Event('email-campaign-created')); }
    });
  };
  return <section className="space-y-6">
    <div className="flex flex-wrap justify-between items-center gap-3"><h2 className="text-xl font-semibold">Participant certificates & round results</h2><Button variant="outline" size="icon" aria-label="Refresh certificate participants" onClick={load} disabled={busy}><RefreshCw className="h-4 w-4" /></Button></div>
    {error && <p role="alert" className="text-sm text-destructive">{error}</p>}
    <div className="space-y-3 border-b border-border pb-5">
      <div className="flex flex-wrap items-center gap-3"><h3 className="font-semibold">Top 10 finalists</h3><Badge variant="outline">{finalists.length}/10 selected</Badge><Input aria-label="Search finalist teams" placeholder="Search team name or ID" value={teamSearch} onChange={e => setTeamSearch(e.target.value)} className="max-w-sm" /></div>
      <div className="max-h-60 overflow-auto grid gap-x-6 sm:grid-cols-2">
        {teams.filter(t => `${t.team_id} ${t.team_name}`.toLowerCase().includes(teamSearch.toLowerCase())).map(t => <label key={t.team_id} className="flex items-center gap-3 border-b border-border py-3 text-sm min-w-0"><Checkbox aria-label={`Finalist ${t.team_id}`} checked={finalists.includes(t.team_id)} disabled={busy || (!finalists.includes(t.team_id) && finalists.length >= 10)} onCheckedChange={checked => { setFinalists(old => checked ? [...old, t.team_id] : old.filter(id => id !== t.team_id)); if (!checked) setWinners(old => old.map(id => id === t.team_id ? '' : id)); }} /><span className="min-w-0 break-words">{t.team_name}<span className="block text-xs text-muted-foreground">{t.team_id}</span></span></label>)}
      </div>
      <h3 className="font-semibold pt-2">Top 3 winners</h3><div className="grid gap-3 sm:grid-cols-3">{[0, 1, 2].map(i => <div key={i}><Label>{['1st place', '2nd place', '3rd place'][i]}</Label><Select value={winners[i] || 'none'} onValueChange={v => setWinners(old => old.map((w, n) => n === i ? (v === 'none' ? '' : v) : w))}><SelectTrigger aria-label={['First place winner', 'Second place winner', 'Third place winner'][i]}><SelectValue /></SelectTrigger><SelectContent><SelectItem value="none">Select winner</SelectItem>{teams.filter(t => finalists.includes(t.team_id)).map(t => <SelectItem key={t.team_id} value={t.team_id} disabled={winners.includes(t.team_id) && winners[i] !== t.team_id}>{t.team_name} · {t.team_id}</SelectItem>)}</SelectContent></Select></div>)}</div>
      <Button variant="outline" disabled={busy || !valid} onClick={() => action(async () => { await call('save'); toast.success('Finalists and winners saved for certificate emails'); })}><Save className="mr-2 h-4 w-4" />Save selection</Button>
    </div>
    <div className="flex flex-wrap gap-3 items-center"><Select value={scope} onValueChange={setScope}><SelectTrigger aria-label="Certificate participant group" className="w-48"><SelectValue /></SelectTrigger><SelectContent><SelectItem value="all">All participants</SelectItem><SelectItem value="finalists">Top 10 teams</SelectItem><SelectItem value="winners">Top 3 winners</SelectItem><SelectItem value="others">Other participants</SelectItem></SelectContent></Select><Input className="max-w-xs" aria-label="Search certificate participants" placeholder="Search member or team ID" value={search} onChange={e => setSearch(e.target.value)} /><Label className="flex items-center gap-2">Emails/hour<Input aria-label="Certificate hourly rate" type="number" min={1} max={100} value={rate} onChange={e => setRate(Number(e.target.value))} className="w-20" /></Label></div>
    <div className="flex flex-wrap items-center gap-2"><Badge variant="outline">{visible.length} participants</Badge><Badge>Primary email only</Badge><Button variant="outline" disabled={busy || !valid || !visible.length} onClick={() => action(async () => { const r = await call('preview', { member_ids: [visible[0].member_id] }); setPreview(r.html); })}><Eye className="mr-2 h-4 w-4" />Preview email</Button><Button variant="outline" disabled={busy} onClick={() => setSelected(new Set(visible.filter(m => m.member_email).map(m => m.member_id)))}>Select listed</Button><Button disabled={busy || !valid || !selected.size || rate < 1 || rate > 100} onClick={() => queue([...selected])}><Send className="mr-2 h-4 w-4" />Queue selected ({selected.size})</Button><Button variant="secondary" disabled={busy || !valid || !visible.length || rate < 1 || rate > 100} onClick={() => queue(visible.filter(m => m.member_email).map(m => m.member_id))}><Mail className="mr-2 h-4 w-4" />Queue all listed</Button></div>
    <div className="max-h-96 overflow-auto"><table className="w-full text-sm"><thead className="bg-card sticky top-0"><tr className="text-left"><th className="p-2"></th><th className="p-2">Participant</th><th className="p-2">Team / outcome</th><th className="p-2">Round 1</th><th className="p-2">Round 2</th><th className="p-2">Round 3</th></tr></thead><tbody>{visible.map(m => { const t = teams.find(t => t.team_id === m.team_id); return <tr key={m.member_id} className="border-b border-border"><td className="p-2"><Checkbox aria-label={`Certificate for ${m.member_id}`} disabled={!m.member_email || busy} checked={selected.has(m.member_id)} onCheckedChange={checked => setSelected(old => { const next = new Set(old); checked ? next.add(m.member_id) : next.delete(m.member_id); return next; })} /></td><td className="p-2"><span className="block">{m.member_name}</span><span className="text-xs text-muted-foreground break-all">{m.member_id} · {m.member_email || 'No email'}</span></td><td className="p-2">{m.team_id}<span className="block text-xs text-primary">{winners.includes(m.team_id) ? `Winner · #${winners.indexOf(m.team_id) + 1}` : finalists.includes(m.team_id) ? 'Top 10 finalist' : 'Participant'}</span></td>{[1, 2, 3].map(rd => { const result = t?.rounds.find(r => r.round === rd); return <td key={rd} className="p-2 whitespace-nowrap">{rd === 3 && !finalists.includes(m.team_id) ? 'Not qualified' : result?.marks == null ? 'Not evaluated yet' : `${result.marks} / ${result.maximum}`}</td>; })}</tr>; })}</tbody></table>{!visible.length && <p className="py-6 text-muted-foreground">{busy ? 'Loading participants…' : 'No matching participants'}</p>}</div>
    <EmailCampaigns onlyKind={CERTIFICATE_KIND} />
    <Dialog open={!!preview} onOpenChange={open => { if (!open) setPreview(''); }}><DialogContent className="max-w-3xl"><DialogHeader><DialogTitle>Certificate email preview</DialogTitle></DialogHeader><iframe title="Certificate results email" sandbox="" srcDoc={preview} className="w-full h-[65vh] border border-border rounded-md" /></DialogContent></Dialog>
  </section>;
}