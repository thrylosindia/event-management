// Resolves a Telegram file_id to its actual bytes and streams them back
// with the correct Content-Type so the rest of the app can use the URL like
// a normal public asset. Telegram's getFile path expires after ~1 hour so we
// resolve on every request and let the client/CDN cache.
//
// Important: Telegram "GIFs" are actually H.264 MP4s even when the stored
// filename ends in .gif, so we sniff the real bytes instead of trusting the
// extension — a <video> tag refuses media served as image/gif.
import { corsHeaders } from 'npm:@supabase/supabase-js@2/cors';
import { createClient } from 'npm:@supabase/supabase-js@2';

const known = new Map<string, number>();
async function isKnownFile(id: string): Promise<boolean> {
  const hit = known.get(id);
  if (hit && hit > Date.now()) return true;
  const base = Deno.env.get('SUPABASE_URL');
  const key = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY');
  if (!base || !key) return false;
  const sb = createClient(base, key);
  const { data } = await sb.rpc('telegram_file_known', { _id: id });
  if (data === true) { known.set(id, Date.now() + 10 * 60 * 1000); return true; }
  return false;
}

const BOT = Deno.env.get('TELEGRAM_BOT_TOKEN');

const MIME_BY_EXT: Record<string, string> = {
  png: 'image/png', jpg: 'image/jpeg', jpeg: 'image/jpeg', gif: 'image/gif',
  webp: 'image/webp', pdf: 'application/pdf',
  mp4: 'video/mp4', mp3: 'audio/mpeg', json: 'application/json',
  ppt: 'application/vnd.ms-powerpoint',
  pptx: 'application/vnd.openxmlformats-officedocument.presentationml.presentation',
};

function ascii(bytes: Uint8Array, from: number, to: number): string {
  let s = '';
  for (let i = from; i < to && i < bytes.length; i++) s += String.fromCharCode(bytes[i]);
  return s;
}

/** Magic-byte sniffing — returns undefined when the bytes are unknown. */
function sniffMime(b: Uint8Array): string | undefined {
  if (b.length < 4) return undefined;
  // MP4 / MOV / M4V — ISO Base Media ("....ftyp....")
  if (b.length >= 8 && ascii(b, 4, 8) === 'ftyp') return 'video/mp4';
  // GIF87a / GIF89a
  if (ascii(b, 0, 4) === 'GIF8') return 'image/gif';
  // PNG
  if (b[0] === 0x89 && b[1] === 0x50 && b[2] === 0x4e && b[3] === 0x47) return 'image/png';
  // JPEG
  if (b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff) return 'image/jpeg';
  // WebP ("RIFF....WEBP")
  if (ascii(b, 0, 4) === 'RIFF' && ascii(b, 8, 12) === 'WEBP') return 'image/webp';
  // PDF ("%PDF")
  if (ascii(b, 0, 4) === '%PDF') return 'application/pdf';
  return undefined;
}

/** ASCII-only, quote-free filename safe for an HTTP header value. */
function asciiName(name: string): string {
  return name.replace(/[^\x20-\x7E]/g, '_').replace(/["\\]/g, '').trim() || 'file';
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: corsHeaders });
  try {
    if (!BOT) throw new Error('TELEGRAM_BOT_TOKEN missing');
    const url = new URL(req.url);
    let fileId = url.searchParams.get('id');
    let overrideName = url.searchParams.get('n') || '';
    let privateFile = false;
    const assetId = url.searchParams.get('asset');
    if (assetId) {
      if (!/^[0-9a-f-]{36}$/i.test(assetId)) return new Response('Not found', { status: 404, headers: corsHeaders });
      const base = Deno.env.get('SUPABASE_URL');
      const key = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY');
      if (!base || !key) throw new Error('File service unavailable');
      const sb = createClient(base, key);
      const { data: asset } = await sb.from('file_assets').select('*').eq('id', assetId).maybeSingle();
      if (!asset) return new Response('Not found', { status: 404, headers: corsHeaders });
      privateFile = asset.private;
      if (privateFile) {
        const token = (req.headers.get('Authorization') || '').replace(/^Bearer /i, '');
        const { data: auth } = await sb.auth.getUser(token);
        if (!auth.user) return new Response('Sign in required', { status: 401, headers: corsHeaders });
        const { data: admin } = await sb.rpc('has_role', { _user_id: auth.user.id, _role: 'admin' });
        if (!admin) return new Response('Not found', { status: 404, headers: corsHeaders });
      }
      fileId = asset.provider_file_id;
      overrideName = asset.name;
      if (asset.source_url && !fileId) {
        const result = await fetch(asset.source_url);
        if (!result.ok) return new Response('File unavailable', { status: 502, headers: corsHeaders });
        return new Response(result.body, { headers: { ...corsHeaders, 'Content-Type': result.headers.get('content-type') || 'application/octet-stream', 'Cache-Control': privateFile ? 'private, no-store' : 'public, max-age=31536000, immutable', 'X-Content-Type-Options': 'nosniff' } });
      }
    }
    if (!fileId) {
      return new Response('id required', { status: 400, headers: corsHeaders });
    }
    if (!/^[A-Za-z0-9_-]{10,200}$/.test(fileId) || (!assetId && !(await isKnownFile(fileId)))) {
      return new Response('Not found', { status: 404, headers: corsHeaders });
    }

    const metaRes = await fetch(`https://api.telegram.org/bot${BOT}/getFile?file_id=${encodeURIComponent(fileId)}`);
    const meta = await metaRes.json();
    if (!metaRes.ok || !meta.ok) {
      return new Response(`File unavailable (${metaRes.status})`, { status: 502, headers: corsHeaders });
    }
    const path = meta.result.file_path as string;
    const fileRes = await fetch(`https://api.telegram.org/file/bot${BOT}/${path}`);
    if (!fileRes.ok) {
      return new Response(`File unavailable (${fileRes.status})`, { status: 502, headers: corsHeaders });
    }

    const ext = (overrideName.split('.').pop() || path.split('.').pop() || '').toLowerCase();
    const extMime = MIME_BY_EXT[ext] || fileRes.headers.get('content-type') || 'application/octet-stream';

    const disposition = overrideName
      ? `inline; filename="${asciiName(overrideName)}"; filename*=UTF-8''${encodeURIComponent(overrideName)}`
      : 'inline';
    // Documents (PPT/PDF submissions) are streamed straight through: no buffering,
    // lower memory/CPU per download, and the browser/CDN caches them for a year.
    if (['pdf', 'ppt', 'pptx', 'doc', 'docx', 'zip'].includes(ext)) {
      const len = fileRes.headers.get('content-length');
      return new Response(fileRes.body, {
        headers: {
          'X-Content-Type-Options': 'nosniff', ...corsHeaders, 'Content-Type': extMime,
          ...(len ? { 'Content-Length': len } : {}),
          'Cache-Control': privateFile ? 'private, no-store' : 'public, max-age=31536000, s-maxage=31536000, immutable',
          'Content-Disposition': disposition,
        },
      });
    }

    // Buffer so we can sniff the real bytes (these files are small: theme
    // media, certificates, and submissions capped at 5 MB).
    const bytes = new Uint8Array(await fileRes.arrayBuffer());
    const sniffed = sniffMime(bytes);

    // Trust the bytes over the extension whenever they disagree on the media
    // family (e.g. name says .gif but the payload is an MP4).
    const family = (m: string) => m.split('/')[0];
    const mime = sniffed && family(sniffed) !== family(extMime) ? sniffed
      : sniffed && !MIME_BY_EXT[ext] ? sniffed
      : extMime;

    return new Response(bytes, {
      headers: {
        'X-Content-Type-Options': 'nosniff',
        ...corsHeaders,
        'Content-Type': mime,
        'Content-Length': String(bytes.length),
        'Cache-Control': privateFile ? 'private, no-store' : 'public, max-age=31536000, s-maxage=31536000, immutable',
        // Header values must be ASCII — filenames often contain non-breaking
        // spaces or unicode, which would make the Response constructor throw.
        'Content-Disposition': overrideName
          ? `inline; filename="${asciiName(overrideName)}"; filename*=UTF-8''${encodeURIComponent(overrideName)}`
          : 'inline',
      },
    });
  } catch (err) {
    console.error('file retrieval failed');
    return new Response('File unavailable', { status: 500, headers: corsHeaders });
  }
});
