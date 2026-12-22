import { isRealFile } from "./file-link";

const CACHE = "aarambhathon-public-files-v1";
const inflight = new Map<string, Promise<Blob>>();

export function isPublicImmutable(response: Response): boolean {
  const directives = (response.headers.get("cache-control") || "").toLowerCase().split(",").map(value => value.trim());
  return response.ok && directives.includes("public") && directives.includes("immutable") && !directives.includes("private") && !directives.includes("no-store") && !response.headers.has("set-cookie");
}

export async function fetchFileBlob(url: string, headers?: HeadersInit): Promise<Blob> {
  const privateRequest = new Headers(headers).has("Authorization");
  const load = async () => {
    let cache: Cache | undefined;
    if (!privateRequest && typeof caches !== "undefined") {
      try { cache = await caches.open(CACHE); } catch { /* storage unavailable */ }
    }
    const cached = await cache?.match(url);
    if (cached && isPublicImmutable(cached)) return cached.blob();
    if (cached) await cache?.delete(url);
    const response = await fetch(url, { headers });
    if (!response.ok) throw new Error(`Could not load file (${response.status})`);
    const blob = await response.clone().blob();
    if (!isRealFile(blob)) throw new Error("The document stream is unavailable right now.");
    // Only server-designated immutable PUBLIC bytes may persist. No private IDs or signed responses.
    if (cache && isPublicImmutable(response) && blob.size < 20_000_000) {
      try {
        const keys = await cache.keys();
        if (keys.length >= 80) await cache.delete(keys[0]);
        await cache.put(url, response);
      } catch { /* quota: render without persistence */ }
    }
    return blob;
  };
  if (privateRequest) return load();
  const existing = inflight.get(url);
  if (existing) return existing;
  const promise = load().finally(() => inflight.delete(url));
  inflight.set(url, promise);
  return promise;
}