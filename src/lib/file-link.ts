import { v5 as uuidv5 } from "uuid";

export const FILE_ID_NAMESPACE = "4d276a86-0de9-4e38-9b92-b71c793949de";
export function brandedFileId(rawUrl?: string | null): string | null {
  if (!rawUrl) return null;
  try {
    const u = new URL(rawUrl, window.location.origin);
    const match = u.pathname.match(/^\/files\/([0-9a-f-]{36})$/i);
    if (match) return match[1];
    const asset = u.searchParams.get("asset");
    if (u.pathname.includes("telegram-file") && asset && /^[0-9a-f-]{36}$/i.test(asset)) return asset;
    const id = telegramFileId(rawUrl);
    return id ? uuidv5(id, FILE_ID_NAMESPACE) : null;
  } catch { return null; }
}

export function assetStreamUrl(id: string): string {
  return `https://${import.meta.env.VITE_SUPABASE_PROJECT_ID}.supabase.co/functions/v1/telegram-file?asset=${encodeURIComponent(id)}`;
}

/**
 * Submissions and certificates live on Telegram-backed storage and are streamed
 * by an edge function. The backend host is long, ugly and blocked on some
 * campus networks, so:
 *  - every link we render points at our own domain (`/file?...`)
 *  - the viewer streams the bytes through the same-origin `/api/file` proxy
 * The raw backend URL is only ever used as a last-resort fallback.
 */

/** Same-origin proxy path (see public/_redirects and vite.config.ts). */
export const FILE_PROXY_PATH = "/api/file";

/** Turns any stored file URL into an on-domain viewer link. */
export function fileViewUrl(rawUrl?: string | null, name?: string | null): string {
  if (!rawUrl) return "#";
  const asset = brandedFileId(rawUrl);
  if (asset) return `/files/${asset}`;
  try {
    const u = new URL(rawUrl, window.location.origin);
    if (u.pathname.includes("telegram-file") || u.pathname === FILE_PROXY_PATH) {
      const id = u.searchParams.get("id") || "";
      const n = name || u.searchParams.get("n") || "";
      return `/file?id=${encodeURIComponent(id)}${n ? `&n=${encodeURIComponent(n)}` : ""}`;
    }
    return `/file?u=${encodeURIComponent(u.toString())}${name ? `&n=${encodeURIComponent(name)}` : ""}`;
  } catch {
    return rawUrl;
  }
}

/**
 * <img>-safe resolver: Telegram-backed images are streamed through the
 * same-origin proxy so networks that block the backend host still render
 * avatars/photos. Non-Telegram URLs (e.g. storage) pass through unchanged.
 */
export function imageSrc(rawUrl?: string | null): string | null {
  if (!rawUrl) return null;
  const asset = brandedFileId(rawUrl);
  if (asset) return `/files/${asset}`;
  const id = telegramFileId(rawUrl);
  if (id) {
    // Preserve the filename param — the file function returns
    // application/octet-stream without it, which browsers refuse to render.
    let name: string | null = null;
    try {
      name = new URL(rawUrl, window.location.origin).searchParams.get("n");
    } catch {}
    return `${FILE_PROXY_PATH}?id=${encodeURIComponent(id)}${name ? `&n=${encodeURIComponent(name)}` : ""}`;
  }
  return rawUrl;
}

/**
 * <img>/<video> candidate list, best first: same-origin proxy, then the
 * direct backend URL. The published host doesn't honor the `_redirects`
 * proxy rule (it serves the SPA's HTML for /api/file), so callers should
 * walk this list on media errors instead of giving up on the first failure.
 */
export function imageSrcCandidates(rawUrl?: string | null): string[] {
  if (!rawUrl) return [];
  const asset = brandedFileId(rawUrl);
  if (asset) return [assetStreamUrl(asset)];
  const id = telegramFileId(rawUrl);
  if (!id) return [rawUrl];
  let name: string | null = null;
  try {
    name = new URL(rawUrl, window.location.origin).searchParams.get("n");
  } catch {}
  const suffix = name ? `&n=${encodeURIComponent(name)}` : "";
  return [
    `${FILE_PROXY_PATH}?id=${encodeURIComponent(id)}${suffix}`,
    backendFileUrl(id, name),
  ];
}

/** Extracts the Telegram file id from any stored URL, if present. */
export function telegramFileId(rawUrl?: string | null): string | null {
  if (!rawUrl) return null;
  try {
    const u = new URL(rawUrl, window.location.origin);
    if (u.pathname.includes("telegram-file") || u.pathname === FILE_PROXY_PATH) {
      return u.searchParams.get("id");
    }
  } catch {}
  return null;
}

/**
 * Candidate URLs the viewer should try, in order.
 * The same-origin proxy comes first so networks blocking the backend host
 * still work; the direct URL is the fallback for local/dev edge cases.
 */
export function resolveSourceUrls(params: URLSearchParams): string[] {
  const asset = params.get("asset");
  if (asset) return [assetStreamUrl(asset)];
  const direct = params.get("u");
  const n = params.get("n");
  const suffix = n ? `&n=${encodeURIComponent(n)}` : "";

  if (direct) {
    const id = telegramFileId(direct);
    if (id) {
      return [
        `${FILE_PROXY_PATH}?id=${encodeURIComponent(id)}${suffix}`,
        backendFileUrl(id, n),
      ];
    }
    return [direct];
  }

  const id = params.get("id");
  if (!id) return [];
  return [
    `${FILE_PROXY_PATH}?id=${encodeURIComponent(id)}${suffix}`,
    backendFileUrl(id, n),
  ];
}

function backendFileUrl(id: string, n?: string | null) {
  const projectId = import.meta.env.VITE_SUPABASE_PROJECT_ID;
  return `https://${projectId}.supabase.co/functions/v1/telegram-file?id=${encodeURIComponent(id)}${n ? `&n=${encodeURIComponent(n)}` : ""}`;
}

/** Back-compat single-URL resolver. */
export function resolveSourceUrl(params: URLSearchParams): string | null {
  return resolveSourceUrls(params)[0] || null;
}

/**
 * Streams a stored file through the same-origin proxy and saves it directly,
 * so downloads work even where the backend host is blocked.
 * Falls back to opening the on-domain viewer if streaming fails.
 */
export async function downloadFile(rawUrl?: string | null, name = "download") {
  if (!rawUrl) return;
  const asset = brandedFileId(rawUrl);
  const id = telegramFileId(rawUrl);
  const params = new URLSearchParams(asset ? { asset } : id ? { id, n: name } : { u: rawUrl, n: name });
  for (const src of resolveSourceUrls(params)) {
    try {
      const res = await fetch(src);
      if (!res.ok) continue;
      const blob = await res.blob();
      if (!isRealFile(blob)) continue;
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = name;
      document.body.appendChild(a);
      a.click();
      a.remove();
      setTimeout(() => URL.revokeObjectURL(url), 4000);
      return;
    } catch {}
  }
  window.open(fileViewUrl(rawUrl, name), "_blank");
}

/**
 * The SPA fallback (`/* -> /index.html`) answers 200 for proxy paths that the
 * host doesn't rewrite, which previously saved the website's HTML as the
 * "certificate". Anything HTML-shaped is therefore not a real document.
 */
export function isRealFile(blob: Blob): boolean {
  if (!blob.size) return false;
  const t = (blob.type || "").toLowerCase();
  if (t.startsWith("text/html") || t.includes("xhtml")) return false;
  return true;
}
