export type Entry = { member_id: string | null; is_present: boolean; scanned_by: string | null; marked_at: string; room?: string | null };
export function scannedEntry(entries: Entry[], memberId: string): Entry | undefined {
  return entries.filter(e => e.member_id === memberId).sort((a, b) => b.marked_at.localeCompare(a.marked_at))[0];
}
export function foodEligible(entry?: Entry): boolean {
  return !!entry?.is_present && !!entry.scanned_by;
}
export type Delivery = { status: string; at: string; error?: string | null };
export function deliveryState(events: Delivery[], fallback?: string | null): Delivery {
  const last = [...events].sort((a, b) => b.at.localeCompare(a.at))[0];
  if (last && (!fallback || last.at >= fallback)) return { ...last, status: ['sent', 'delivered'].includes(last.status) ? 'sent' : ['pending', 'sending'].includes(last.status) ? 'queued' : ['suppressed', 'skipped'].includes(last.status) ? 'blocked' : 'failed' };
  return fallback ? { status: 'sent', at: fallback } : { status: 'pending', at: '' };
}
export function certificateMailDate(member: { credentials_emailed_at?: string | null; certificate_issued_at?: string | null }): string | null {
  const sent = member.credentials_emailed_at;
  return sent && (!member.certificate_issued_at || sent >= member.certificate_issued_at) ? sent : null;
}