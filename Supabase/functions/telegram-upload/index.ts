// Telegram-backed file storage.
// Accepts multipart/form-data with `file`, `folder`, optional `caption`, and
// optional `meta` (JSON string). Uploads to the configured Telegram chat as a
// document (preserves quality, supports any mime up to 50MB). Returns a stable
// proxy URL pointing at telegram-file?id=<file_id> so the rest of the app can
// reference it like any normal CDN URL.
import { createClient } from 'npm:@supabase/supabase-js@2';
import { corsHeaders } from 'npm:@supabase/supabase-js@2/cors';

const BOT = Deno.env.get('TELEGRAM_BOT_TOKEN');
const CHAT = Deno.env.get('TELEGRAM_CHAT_ID');
const SUPABASE_URL = Deno.env.get('SUPABASE_URL');

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: corsHeaders });
  try {
    if (!BOT || !CHAT || !SUPABASE_URL) throw new Error('TELEGRAM_BOT_TOKEN or TELEGRAM_CHAT_ID missing');

    const form = await req.formData();
    const file = form.get('file') as File | null;
    if (!file) throw new Error('file is required');
    const folder = String(form.get('folder') || 'uploads').replace(/[^a-zA-Z0-9/_-]/g, '').slice(0, 80) || 'uploads';
    if (folder.toLowerCase().startsWith('student-ids')) {
      return new Response(JSON.stringify({ error: 'Student ID uploads are not accepted' }), { status: 403, headers: { ...corsHeaders, 'Content-Type': 'application/json' } });
    }
    const userCaption = String(form.get('caption') || '').slice(0, 300);
    const meta = String(form.get('meta') || '').slice(0, 300);
    // File validation: size cap + allow-list of image/video/document types.
    if (file.size === 0 || file.size > 20 * 1024 * 1024) {
      return new Response(JSON.stringify({ error: 'File must be between 1 byte and 20 MB' }), { status: 413, headers: { ...corsHeaders, 'Content-Type': 'application/json' } });
    }
    const ext = (file.name.split('.').pop() || '').toLowerCase();
    const okExt = ['jpg','jpeg','png','webp','gif','avif','heic','heif','bmp','mp4','webm','mov','pdf','ppt','pptx','doc','docx','xls','xlsx','csv','txt','zip'];
    const okMime = /^(image\/(?!svg)|video\/(mp4|webm|quicktime)$|application\/(pdf|zip|x-zip-compressed|msword|vnd\.[a-z0-9.+-]+|octet-stream)$|text\/(plain|csv)$)/;
    if (!okExt.includes(ext) || (file.type && !okMime.test(file.type))) {
      return new Response(JSON.stringify({ error: 'Only images, short videos, PDF or PPT files are allowed' }), { status: 415, headers: { ...corsHeaders, 'Content-Type': 'application/json' } });
    }

    // Indexed caption => human + machine readable so we can grep the channel
    const safeName = (file.name || 'file').replace(/[\r\n]/g, ' ');
    const indexParts = [
      `📁 ${folder}`,
      `📄 ${safeName}`,
      `🕒 ${new Date().toISOString()}`,
      userCaption && `📝 ${userCaption}`,
      meta && `🔖 ${meta}`,
    ].filter(Boolean);
    const caption = indexParts.join('\n').slice(0, 1024);

    const tgForm = new FormData();
    tgForm.append('chat_id', CHAT);
    // Telegram turns .webp documents into stickers; upload under a neutral name.
    const tgName = /\.webp$/i.test(file.name || '') || file.type === 'image/webp' ? `${(file.name || 'image').replace(/\.webp$/i, '')}.webp.bin` : (file.name || 'upload.bin');
    tgForm.append('document', file, tgName);
    tgForm.append('caption', caption);
    tgForm.append('disable_notification', 'true');
    tgForm.append('disable_content_type_detection', 'true');

    const tgRes = await fetch(`https://api.telegram.org/bot${BOT}/sendDocument`, {
      method: 'POST', body: tgForm,
    });
    const tgJson = await tgRes.json();
    if (!tgRes.ok || !tgJson.ok) {
      throw new Error(`Telegram error: ${tgJson.description || tgRes.statusText}`);
    }

    const r = tgJson.result || {};
    const doc = r.document || r.sticker || r.animation || r.video || r.audio || r.voice || r.video_note || (Array.isArray(r.photo) ? r.photo.at(-1) : null);
    const fileId: string = doc?.file_id;
    const messageId: number = tgJson.result?.message_id;
    if (!fileId) throw new Error('No file_id returned from Telegram');

    const serviceKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY');
    if (!serviceKey) throw new Error('Storage is unavailable');
    const sb = createClient(SUPABASE_URL, serviceKey);
    const { data: asset, error } = await sb.from('file_assets').insert({ provider_file_id: fileId, name: safeName, private: false }).select('id').single();
    if (error || !asset) throw new Error('Could not save file');
    const url = `https://aarambhathon.in/files/${asset.id}`;

    return new Response(
      JSON.stringify({
        url,
        file_id: asset.id,
        message_id: messageId,
        folder,
        name: safeName,
        mime: file.type || 'application/octet-stream',
        size: file.size,

      }),
      { headers: { ...corsHeaders, 'Content-Type': 'application/json' } },
    );
  } catch (err) {
    console.error('telegram-upload', (err as Error).message);
    return new Response(
      JSON.stringify({ error: 'Upload failed — please retry' }),
      { status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' } },
    );
  }
});
