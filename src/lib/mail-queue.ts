/**
 * Manual mail queue: bulk app emails (attendance QR, certificates, results…)
 * are queued here and sent one batch at a time when a coordinator presses
 * "Send next batch". Private mail jobs survive refresh in this tab only;
 * they are not part of the persistent public page cache.
 */
export type MailJob = {
  id: string;
  label: string;
  email: string;
  body: Record<string, unknown>;
  status: "pending" | "sent" | "failed";
  error?: string;
  mark?: { table: string; column: string; keyColumn: string; key: string };
};
export type MailQueue = { name: string; title: string; jobs: MailJob[]; created_at: string };

const KEY = "aarambhathon-mail-queues";
const listeners = new Set<() => void>();

export function loadQueues(): MailQueue[] {
  try {
    localStorage.removeItem(KEY);
    const queues = JSON.parse(sessionStorage.getItem(KEY) || "[]");
    return Array.isArray(queues) ? queues : [];
  } catch { return []; }
}
export function saveQueues(q: MailQueue[]) {
  sessionStorage.setItem(KEY, JSON.stringify(q));
  listeners.forEach((l) => l());
}
export function subscribeQueues(fn: () => void) { listeners.add(fn); return () => { listeners.delete(fn); }; }

/** Adds jobs to a named queue, skipping emails already pending or sent there. */
export function enqueueMail(name: string, title: string, jobs: Omit<MailJob, "status">[]): number {
  const all = loadQueues();
  let q = all.find((x) => x.name === name);
  if (!q) { q = { name, title, jobs: [], created_at: new Date().toISOString() }; all.unshift(q); }
  const known = new Set(q.jobs.filter((j) => j.status !== "failed").map((j) => j.id));
  const fresh = jobs.filter((j) => {
    if (!j.email || known.has(j.id)) return false;
    known.add(j.id);
    return true;
  });
  q.jobs = [...q.jobs.filter((j) => !fresh.some((f) => f.id === j.id)), ...fresh.map((j) => ({ ...j, status: "pending" as const }))];
  saveQueues(all);
  return fresh.length;
}

export function nextBatch(q: MailQueue, size: number): MailJob[] {
  return q.jobs.filter((j) => j.status === "pending").slice(0, Math.max(1, Math.min(100, Math.floor(size) || 1)));
}

export function queueCounts(q: MailQueue) {
  return {
    pending: q.jobs.filter((j) => j.status === "pending").length,
    sent: q.jobs.filter((j) => j.status === "sent").length,
    failed: q.jobs.filter((j) => j.status === "failed").length,
  };
}
