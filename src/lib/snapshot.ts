// Copy of public site data. Coordinators refresh it with one click
// (publishSnapshot) which stores a JSON file in public file storage; visitors
// read that file (browser-cached for 5 min) instead of querying the database.
// public/snapshot.json shipped with the site is the fallback.
import { supabase } from "@/integrations/supabase/client";

type Snap = { generatedAt: string; tables: Record<string, any[] | null>; counts: any };
const BUCKET = "certificates";
const PATH = "site-copy/snapshot.json";
const liveUrl = () => supabase.storage.from(BUCKET).getPublicUrl(PATH).data.publicUrl;
let pending: Promise<Snap | null> | null = null;

const getJson = (url: string, init?: RequestInit) =>
  fetch(url, init).then((r) => (r.ok ? r.json() : null)).catch(() => null);

export function loadSnapshot(): Promise<Snap | null> {
  if (!pending) {
    pending = getJson(liveUrl()).then((s) => (s?.tables ? s : getJson("/snapshot.json", { cache: "force-cache" })));
  }
  return pending;
}

export async function snapshotRows<T = any>(table: string, live: () => PromiseLike<T[]>, filter?: (r: any) => boolean): Promise<T[]> {
  const snap = await loadSnapshot();
  const rows = snap?.tables?.[table];
  if (Array.isArray(rows)) return (filter ? rows.filter(filter) : rows) as T[];
  return live();
}

export async function snapshotCounts<T>(live: () => PromiseLike<T>): Promise<T> {
  const snap = await loadSnapshot();
  return snap?.counts ?? live();
}

const QUERIES: Record<string, (q: any) => any> = {
  public_teams: (q) => q.select("*").order("team_id"),
  hackathon_themes: (q) => q.select("*").order("display_order"),
  sponsors: (q) => q.select("*").order("display_order"),
  faqs: (q) => q.select("*").order("display_order"),
  judges: (q) => q.select("*").order("display_order"),
  mentors: (q) => q.select("*").order("display_order"),
  prizes: (q) => q.select("*").order("display_order"),
  highlights: (q) => q.select("*").order("display_order"),
  gallery_images: (q) => q.select("*").order("display_order"),
  event_coordinators: (q) => q.select("*").order("display_order"),
  courses: (q) => q.select("*").eq("active", true).order("display_order"),
  site_resources: (q) => q.select("id,title,description,button_label,file_url,file_name,display_order").eq("active", true).order("display_order"),
  announcements: (q) => q.select("id,title,description,date,highlight,link_url,link_label,created_at").eq("archived", false)
    .order("highlight", { ascending: false }).order("created_at", { ascending: false }).limit(12),
  feature_flags: (q) => q.select("key,enabled,label").order("key"),
  site_settings: (q) => q.select("key,value").eq("key", "winners"),
};

/** Admin only: rebuild the copy from live data and publish it for all visitors. */
export async function publishSnapshot(): Promise<{ generatedAt: string; counts: any; sizes: Record<string, number> }> {
  const tables: Record<string, any[] | null> = {};
  const sizes: Record<string, number> = {};
  // Public views only, read anonymously-equivalent columns so no private data leaks.
  await Promise.all(Object.entries(QUERIES).map(async ([t, build]) => {
    const { data, error } = await build((supabase as any).from(t));
    if (error) throw new Error(`${t}: ${error.message}`);
    tables[t] = data ?? [];
    sizes[t] = (data ?? []).length;
  }));
  const { data: counts, error: ce } = await supabase.rpc("public_event_counts" as any);
  if (ce) throw new Error(ce.message);
  const snap: Snap = { generatedAt: new Date().toISOString(), tables, counts };
  const blob = new Blob([JSON.stringify(snap)], { type: "application/json" });
  const { error } = await supabase.storage.from(BUCKET).upload(PATH, blob, { upsert: true, cacheControl: "300", contentType: "application/json" });
  if (error) throw new Error(error.message);
  pending = Promise.resolve(snap);
  return { generatedAt: snap.generatedAt, counts, sizes };
}
