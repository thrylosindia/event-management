// Deadline-critical PPT/PDF submission pipeline.
//
// Flow (all server-side, nothing trusted from the client):
//   1. Validate credentials-independent basics: size (<=5MB), type, magic bytes
//   2. begin_team_submission  -> credential check + server-side deadline + idempotent claim
//   3. sendDocument to Telegram with retry/backoff that honours 429 retry_after
//   4. Verify Telegram returned valid file/message identifiers (and size match)
//   5. finalize_team_submission -> stores Telegram identifiers + marks submitted atomically
//
// Recovery rules:
//   - Telegram fails            -> row marked 'failed', team may retry cleanly
//   - Telegram ok, DB finalize fails transiently -> row stays 'uploading'; a retry with the
//     same idempotency key resumes and finalizes. If the whole isolate died, a retry
//     re-uploads (harmless duplicate channel message) and finalize atomically repoints the
//     single team row at the new file — the team<->file mapping can never split.
//   - Success is only ever returned AFTER Telegram confirmed AND the DB row is 'submitted'.
import { corsHeaders } from 'npm:@supabase/supabase-js@2/cors';
import { createClient } from 'npm:@supabase/supabase-js@2';

const BOT = Deno.env.get('TELEGRAM_BOT_TOKEN')!;
const CHAT = Deno.env.get('TELEGRAM_CHAT_ID')!;
const SUPABASE_URL = Deno.env.get('SUPABASE_URL')!;
const SERVICE_KEY = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!;

const MAX_BYTES = 5 * 1024 * 1024; // 5 MB hard limit
// multipart overhead slack so we can reject early on Content-Length
const MAX_CONTENT_LENGTH = MAX_BYTES + 256 * 1024;

const EXT_MIME: Record<string, string> = {
  pdf: 'application/pdf',
  ppt: 'application/vnd.ms-powerpoint',
  pptx: 'application/vnd.openxmlformats-officedocument.presentationml.presentation',
};

function json(status: number, body: Record<string, unknown>) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...corsHeaders, 'Content-Type': 'application/json' },
  });
}

function extOf(name: string): string {
  return (name.split('.').pop() || '').toLowerCase();
}

/** Magic-byte sniffing so renamed executables can't slip through. */
function sniffType(bytes: Uint8Array, ext: string): boolean {
  if (bytes.length < 8) return false;
  if (ext === 'pdf') {
    return bytes[0] === 0x25 && bytes[1] === 0x50 && bytes[2] === 0x44 && bytes[3] === 0x46; // %PDF
  }
  if (ext === 'pptx') {
    return bytes[0] === 0x50 && bytes[1] === 0x4b; // PK zip container
  }
  if (ext === 'ppt') {
    return bytes[0] === 0xd0 && bytes[1] === 0xcf && bytes[2] === 0x11 && bytes[3] === 0xe0; // OLE2
  }
  return false;
}

async function sha256Hex(bytes: Uint8Array): Promise<string> {
  const digest = await crypto.subtle.digest('SHA-256', bytes);
  return [...new Uint8Array(digest)].map((b) => b.toString(16).padStart(2, '0')).join('');
}

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

/**
 * Upload to Telegram with bounded retries.
 * - 429: honour retry_after exactly (Telegram rate limit)
 * - network/5xx: exponential backoff
 * - 4xx (other): permanent, no retry
 */
async function uploadToTelegram(
  bytes: Uint8Array,
  fileName: string,
  mime: string,
  caption: string,
): Promise<{ chatId: string; messageId: number; fileId: string; fileUniqueId: string; fileSize: number | null }> {
  const maxAttempts = 5;
  let lastErr = 'Telegram upload failed';
  for (let attempt = 1; attempt <= maxAttempts; attempt++) {
    try {
      const tgForm = new FormData();
      tgForm.append('chat_id', CHAT);
      tgForm.append('document', new Blob([bytes], { type: mime }), fileName);
      tgForm.append('caption', caption);
      tgForm.append('disable_notification', 'true');

      const res = await fetch(`https://api.telegram.org/bot${BOT}/sendDocument`, {
        method: 'POST',
        body: tgForm,
        signal: AbortSignal.timeout(90_000),
      });

      if (res.status === 429) {
        const body = await res.json().catch(() => null);
        const retryAfter = Number(body?.parameters?.retry_after ?? Math.min(2 ** attempt, 30));
        lastErr = `Telegram rate limit (retry after ${retryAfter}s)`;
        if (attempt < maxAttempts) await sleep(Math.min(retryAfter, 60) * 1000);
        continue;
      }

      const tgJson = await res.json().catch(() => null);
      if (!res.ok || !tgJson?.ok) {
        const desc = tgJson?.description || res.statusText;
        if (res.status >= 500 && attempt < maxAttempts) {
          lastErr = `Telegram error: ${desc}`;
          await sleep(1000 * 2 ** attempt);
          continue;
        }
        throw new Error(`Telegram rejected the file: ${desc}`);
      }

      const doc = tgJson.result?.document;
      const messageId: number | undefined = tgJson.result?.message_id;
      const chatId = String(tgJson.result?.chat?.id ?? CHAT);
      if (!doc?.file_id || !messageId) {
        // Malformed success — cannot build a verified mapping, treat as failure.
        throw new Error('Telegram response missing file identifiers');
      }
      return {
        chatId,
        messageId,
        fileId: doc.file_id,
        fileUniqueId: doc.file_unique_id || '',
        fileSize: typeof doc.file_size === 'number' ? doc.file_size : null,
      };
    } catch (err) {
      lastErr = (err as Error).message;
      const permanent = lastErr.startsWith('Telegram rejected') || lastErr.includes('missing file identifiers');
      if (permanent || attempt === maxAttempts) throw new Error(lastErr);
      await sleep(1000 * 2 ** attempt);
    }
  }
  throw new Error(lastErr);
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: corsHeaders });
  if (req.method !== 'POST') return json(405, { error: 'Method not allowed' });

  try {
    if (!BOT || !CHAT || !SUPABASE_URL || !SERVICE_KEY) {
      return json(500, { error: 'Submission service is not configured' });
    }

    // Note: the gateway requires the request body to be consumed before we may
    // respond, so size is enforced right after parsing (still before any work).
    const form = await req.formData();
    const teamId = String(form.get('team_id') || '').trim().toUpperCase();
    const passcode = String(form.get('passcode') || '').trim();
    const idempotencyKey = String(form.get('idempotency_key') || '').trim().slice(0, 128) || null;
    const clientSha = String(form.get('sha256') || '').trim().toLowerCase() || null;
    const file = form.get('file') as File | null;

    if (!teamId || !passcode) return json(400, { code: 'auth', error: 'Team ID and password are required' });
    if (!file || file.size === 0) return json(400, { code: 'file', error: 'A PPT/PDF file is required' });

    // --- Hard validation: size + type + magic bytes (server-authoritative) ---
    if (file.size > MAX_BYTES) {
      return json(413, { code: 'size', error: 'File must be 5 MB or smaller' });
    }
    const safeName = (file.name || 'submission').replace(/[\r\n/\\]/g, ' ').slice(0, 180);
    const ext = extOf(safeName);
    const mime = EXT_MIME[ext];
    if (!mime) {
      return json(415, { code: 'type', error: 'Only PDF, PPT or PPTX files are allowed' });
    }
    const bytes = new Uint8Array(await file.arrayBuffer());
    if (bytes.byteLength !== file.size || !sniffType(bytes, ext)) {
      return json(415, { code: 'type', error: 'The file contents do not match a valid PDF/PPT/PPTX' });
    }
    const sha = await sha256Hex(bytes);
    if (clientSha && clientSha !== sha) {
      return json(400, { code: 'integrity', error: 'File changed during upload — please retry' });
    }

    const supabase = createClient(SUPABASE_URL, SERVICE_KEY);

    // --- Claim the submission slot (credentials + deadline + idempotency) ---
    const { data: begin, error: beginErr } = await supabase.rpc('begin_team_submission', {
      p_team_id: teamId,
      p_passcode: passcode,
      p_file_name: safeName,
      p_file_size: bytes.byteLength,
      p_file_type: mime,
      p_sha256: sha,
      p_idempotency_key: idempotencyKey,
    });
    if (beginErr) return json(500, { error: 'Could not start the submission — please retry' });
    if (!begin?.success) {
      const status = begin?.code === 'auth' ? 401
        : begin?.code === 'size' ? 413
        : begin?.code === 'duplicate' ? 409
        : begin?.code === 'late' || begin?.code === 'closed' ? 403
        : begin?.code === 'in_progress' ? 409
        : 400;
      return json(status, begin);
    }
    if (begin.already_submitted) {
      // Idempotent replay of a completed attempt.
      return json(200, { success: true, already_submitted: true, team_name: begin.team_name, team_id: begin.team_id });
    }

    const submissionId: string = begin.submission_id;

    // --- Upload the untouched bytes to Telegram ---
    const caption = [
      `📁 submissions`,
      `🧑‍🤝‍🧑 ${begin.team_name || teamId} (${teamId})`,
      `📄 ${safeName}`,
      `🔢 ${bytes.byteLength} bytes`,
      `#️⃣ sha256:${sha}`,
      `🆔 sub:${submissionId}`,
      `🕒 ${new Date().toISOString()}`,
    ].join('\n').slice(0, 1024);

    let tg: Awaited<ReturnType<typeof uploadToTelegram>>;
    try {
      tg = await uploadToTelegram(bytes, safeName, mime, caption);
    } catch (err) {
      await supabase.rpc('fail_team_submission', {
        p_submission_id: submissionId,
        p_team_id: teamId,
        p_error: (err as Error).message,
      });
      const msg = (err as Error).message;
      const isRateLimit = msg.includes('rate limit');
      return json(isRateLimit ? 429 : 502, {
        code: 'telegram',
        error: isRateLimit
          ? 'Submission service is busy — please retry in a minute. Your file was NOT submitted.'
          : 'Secure file storage failed — nothing was submitted. Please retry.',
      });
    }

    // --- Finalize: only now does the submission become real ---
    // Register the file so every link shows aarambhathon.in/files/<id>, never the storage host.
    let proxyUrl = '';
    try {
      const { data: existing } = await supabase.from('file_assets').select('id').eq('provider_file_id', tg.fileId).limit(1).maybeSingle();
      const assetId = existing?.id ?? (await supabase.from('file_assets').insert({ provider_file_id: tg.fileId, name: safeName, private: false }).select('id').single()).data?.id;
      if (assetId) proxyUrl = `https://aarambhathon.in/files/${assetId}`;
    } catch (e) { console.error('file registry failed', e); }
    if (!proxyUrl) return json(503, { retryable: true, error: 'File transferred, but its download link could not be saved. Retry safely with the same file.' });
    const { data: fin, error: finErr } = await supabase.rpc('finalize_team_submission', {
      p_submission_id: submissionId,
      p_team_id: teamId,
      p_file_url: proxyUrl,
      p_chat_id: tg.chatId,
      p_message_id: tg.messageId,
      p_file_id: tg.fileId,
      p_file_unique_id: tg.fileUniqueId,
      p_telegram_file_size: tg.fileSize,
    });

    if (fin?.code === 'late') return json(403, { code: 'late', error: 'The submission deadline has passed.' });
    if (finErr || !fin?.success) {
      // Telegram HAS the file. Do not mark failed — leave 'uploading' so the same
      // idempotency key resumes and completes. Tell the client to retry safely.
      console.error('finalize failed', finErr || fin);
      return json(503, {
        code: 'finalize',
        retryable: true,
        error: 'Almost done — confirmation hiccup. Press Submit again with the same file; you will NOT be double-submitted.',
      });
    }
    if (fin.code === 'late') {
      return json(403, { code: 'late', error: 'The submission deadline has passed.' });
    }

    return json(200, {
      success: true,
      team_id: fin.team_id,
      team_name: fin.team_name,
      team_leader: fin.team_leader,
      leader_email: fin.leader_email,
      file_name: fin.file_name,
      submitted_at: fin.uploaded_at,
    });
  } catch (err) {
    console.error('submit-presentation error', err);
    return json(500, { error: 'Unexpected error — nothing was submitted. Please retry.' });
  }
});
