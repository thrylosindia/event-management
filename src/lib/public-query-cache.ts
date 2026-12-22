import { dehydrate, hydrate, type QueryClient } from "@tanstack/react-query";

export const PUBLIC_CACHE_KEY = "aarambhathon-public-cache-v1";
const PUBLIC_KEYS = new Set(["Participants", "Finalists", "feature_flags", "hackathon_themes", "sponsors", "faqs", "winners", "event_coordinators", "participant-resources", "live-announcements", "public-counts"]);
export const isPublicQuery = (key: readonly unknown[]) => key.length === 1 && PUBLIC_KEYS.has(String(key[0]));

/** Never persist sessions, dashboard queries, verification data or registration controls. */
export function restorePublicCache(client: QueryClient, storage: Storage) {
  try {
    const saved = JSON.parse(storage.getItem(PUBLIC_CACHE_KEY) || "null");
    if (!saved || saved.version !== 1 || Date.now() - saved.savedAt > 30 * 60_000) return;
    const queries = (saved.state?.queries || []).filter((q: { queryKey: readonly unknown[] }) => isPublicQuery(q.queryKey));
    hydrate(client, { mutations: [], queries });
  } catch { /* Storage may be blocked or full; network remains available. */ }
}

export function persistPublicCache(client: QueryClient, storage: Storage) {
  try {
    const state = dehydrate(client, { shouldDehydrateQuery: q => q.state.status === "success" && isPublicQuery(q.queryKey), shouldDehydrateMutation: () => false });
    const value = JSON.stringify({ version: 1, savedAt: Date.now(), state });
    if (value.length < 2_000_000) storage.setItem(PUBLIC_CACHE_KEY, value);
  } catch { /* Optional cache must never break the app. */ }
}