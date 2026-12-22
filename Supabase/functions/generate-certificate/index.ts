// Renders a personalised certificate as a **PDF** by compositing the active
// template background with placements. Uses Orbitron Bold (the brand font from
// the homepage AARAMBHATHON wordmark) for the student/team names so the
// certificate carries the same identity as the site. Other fields use
// Helvetica-Bold. QR is generated server-side from the aarambhathon.in verify URL via
// api.qrserver so it always scans. Outputs `.pdf` and uploads to Telegram-
// backed storage; the proxy URL is what gets stored in member_credentials.
import { corsHeaders } from 'npm:@supabase/supabase-js@2/cors';
import { createClient } from 'npm:@supabase/supabase-js@2';
import { PDFDocument, StandardFonts, rgb } from 'npm:pdf-lib@1.17.1';
import fontkit from 'npm:@pdf-lib/fontkit@1.1.1';

const SUPABASE_URL = Deno.env.get('SUPABASE_URL')!;
const SERVICE_ROLE_KEY = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!;
const BOT = Deno.env.get('TELEGRAM_BOT_TOKEN')!;
const CHAT = Deno.env.get('TELEGRAM_CHAT_ID')!;

const ORBITRON_TTF =
  'https://raw.githubusercontent.com/google/fonts/main/ofl/orbitron/static/Orbitron-Bold.ttf';

type Placement = {
  id: string;
  field: 'student_name' | 'team_name' | 'rank' | 'qr_code' | 'member_id_badge';
  x: number; y: number; size: number;
  font?: string; weight?: number; color?: string; align?: 'left' | 'center' | 'right';
  enabled?: boolean;
};

function hexToRgb(hex: string): [number, number, number] {
  const h = (hex || '#1a1a1a').replace('#', '').trim();
  const full = h.length === 3 ? h.split('').map((c) => c + c).join('') : h;
  const n = parseInt(full.slice(0, 6) || '1a1a1a', 16);
  return [((n >> 16) & 255) / 255, ((n >> 8) & 255) / 255, (n & 255) / 255];
}

function valueFor(field: Placement['field'], member: any, team: any): string {
  switch (field) {
    case 'student_name': return member.member_name || '';
    case 'team_name': return team?.team_name || '';
    case 'rank': return team?.winner_rank ? `Rank ${team.winner_rank}` : (team?.is_finalist ? 'Finalist' : 'Participant');
    case 'member_id_badge': return member.member_id;
    default: return '';
  }
}

async function fetchBytes(url: string): Promise<Uint8Array> {
  const r = await fetch(url);
  if (!r.ok) throw new Error(`Fetch ${url}: ${r.status}`);
  return new Uint8Array(await r.arrayBuffer());
}

async function uploadPdfToTelegram(bytes: Uint8Array, fileName: string, caption: string) {
  const fd = new FormData();
  fd.append('chat_id', CHAT);
  fd.append('document', new Blob([bytes], { type: 'application/pdf' }), fileName);
  fd.append('caption', caption.slice(0, 1024));
  fd.append('disable_notification', 'true');
  const res = await fetch(`https://api.telegram.org/bot${BOT}/sendDocument`, { method: 'POST', body: fd });
  const j = await res.json();
  if (!res.ok || !j.ok) throw new Error(`Telegram upload failed: ${j.description || res.statusText}`);
  const fileId = j.result?.document?.file_id;
  if (!fileId) throw new Error('No file_id from Telegram');
  const sbA = createClient(SUPABASE_URL, SERVICE_ROLE_KEY);
  const { data: asset } = await sbA.from('file_assets').insert({ provider_file_id: fileId, name: fileName, private: false }).select('id').single();
  return {
    file_id: fileId,
    message_id: j.result?.message_id,
    url: asset?.id ? `https://aarambhathon.in/files/${asset.id}` : `${SUPABASE_URL}/functions/v1/telegram-file?id=${encodeURIComponent(fileId)}&n=${encodeURIComponent(fileName)}`,
  };
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: corsHeaders });
  try {
    {
      const _tok = (req.headers.get('Authorization') || '').replace(/^Bearer\s+/i, '');
      const _sb = createClient(SUPABASE_URL, SERVICE_ROLE_KEY);
      const { data: _u } = await _sb.auth.getUser(_tok);
      const { data: _r } = _u?.user ? await _sb.from('user_roles').select('role').eq('user_id', _u.user.id).eq('role', 'admin').maybeSingle() : { data: null };
      if (!_r) return new Response(JSON.stringify({ error: 'Not found' }), { status: 404, headers: { ...corsHeaders, 'Content-Type': 'application/json' } });
    }
    const body = await req.json().catch(() => ({}));
    const memberId: string = String(body.member_id ?? '').trim();
    const templateIdOverride: string | undefined = body.template_id;
    if (!memberId) {
      return new Response(JSON.stringify({ error: 'member_id required' }), {
        status: 400, headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      });
    }

    const supabase = createClient(SUPABASE_URL, SERVICE_ROLE_KEY);

    const { data: member, error: mErr } = await supabase
      .from('member_credentials').select('*').eq('member_id', memberId).maybeSingle();
    if (mErr || !member) throw new Error(mErr?.message || 'Member not found');

    const { data: team } = await supabase
      .from('teams').select('team_id, team_name, winner_rank, is_finalist, is_winner').eq('team_id', member.team_id).maybeSingle();

    let template: any = null;
    if (templateIdOverride) {
      const { data } = await supabase.from('certificate_templates').select('*').eq('id', templateIdOverride).maybeSingle();
      template = data;
    }
    if (!template) {
      const { data } = await supabase.from('certificate_templates').select('*')
        .eq('active', true).order('updated_at', { ascending: false }).limit(1).maybeSingle();
      template = data;
    }
    if (!template) throw new Error('No active certificate template configured');

    const rawPlacements: Placement[] = Array.isArray(template.placements) && template.placements.length
      ? template.placements
      : [
          { id: 'student_name', field: 'student_name', x: template.name_x, y: template.name_y, size: template.name_font_size, font: 'Orbitron', weight: 700, color: template.name_font_color, align: 'center' },
          { id: 'qr_code', field: 'qr_code', x: template.qr_x, y: template.qr_y, size: template.qr_size, color: '#1a1a1a' },
        ];
    const placements = rawPlacements.filter((p) => p.enabled !== false);

    const W = template.template_width || 1600;
    const H = template.template_height || 1131;

    // Fetch all assets in parallel.
    // QR always points at the AARAMBHATHON verification page for this member.
    const qrPayload = `https://aarambhathon.in/verify?id=${encodeURIComponent(member.member_id)}`;
    const qrUrl = `https://api.qrserver.com/v1/create-qr-code/?size=600x600&margin=0&ecc=M&format=png&data=${encodeURIComponent(qrPayload)}`;

    const [bgBytes, qrBytes, orbitronBytes] = await Promise.all([
      fetchBytes(template.template_url),
      fetchBytes(qrUrl).catch(() => null),
      fetchBytes(ORBITRON_TTF).catch(() => null),
    ]);

    const pdfDoc = await PDFDocument.create();
    pdfDoc.registerFontkit(fontkit);

    // Embed background — try PNG first, then JPG
    let bgImage;
    try { bgImage = await pdfDoc.embedPng(bgBytes); }
    catch { bgImage = await pdfDoc.embedJpg(bgBytes); }

    const helv = await pdfDoc.embedFont(StandardFonts.HelveticaBold);
    const orbitron = orbitronBytes
      ? await pdfDoc.embedFont(orbitronBytes, { subset: true }).catch(() => helv)
      : helv;

    const qrImg = qrBytes ? await pdfDoc.embedPng(qrBytes).catch(() => null) : null;

    const page = pdfDoc.addPage([W, H]);
    page.drawImage(bgImage, { x: 0, y: 0, width: W, height: H });

    // Always stamp the AARAMBHATHON brand wordmark at the top of every cert,
    // in the same Orbitron Bold + amber/gold treatment as the homepage hero.
    {
      const brand = 'AARAMBHATHON';
      const size = Math.max(48, Math.round(W * 0.05));
      const tw = orbitron.widthOfTextAtSize(brand, size);
      const cx = W / 2;
      const baselineY = H - Math.round(H * 0.09) - size * 0.35;
      // Soft shadow stack to evoke the homepage neon glow
      const shadow = rgb(0.96, 0.77, 0.32);
      page.drawText(brand, { x: cx - tw / 2 + 3, y: baselineY - 3, size, font: orbitron, color: rgb(0.55, 0.39, 0.05) });
      page.drawText(brand, { x: cx - tw / 2,     y: baselineY,     size, font: orbitron, color: shadow });
      const tagline = '2.0  •  K.R. MANGALAM UNIVERSITY';
      const ts = Math.round(size * 0.22);
      const tlw = helv.widthOfTextAtSize(tagline, ts);
      page.drawText(tagline, { x: cx - tlw / 2, y: baselineY - size * 0.55, size: ts, font: helv, color: rgb(0.63, 0.55, 0.36) });
    }

    for (const p of placements) {
      const yPdf = H - p.y; // pdf-lib origin is bottom-left

      if (p.field === 'qr_code') {
        if (!qrImg) continue;
        const s = p.size;
        page.drawRectangle({
          x: p.x - s / 2 - 8, y: yPdf - s / 2 - 8,
          width: s + 16, height: s + 16,
          color: rgb(1, 1, 1),
        });
        page.drawImage(qrImg, { x: p.x - s / 2, y: yPdf - s / 2, width: s, height: s });
        continue;
      }

      const txt = valueFor(p.field, member, team);
      if (!txt) continue;

      const fontName = (p.font || '').toLowerCase();
      // Brand fields (name/team) use Orbitron — same wordmark family as homepage
      const useOrbitron = fontName.includes('orbitron') || p.field === 'student_name' || p.field === 'team_name';
      const font = useOrbitron ? orbitron : helv;
      const tw = font.widthOfTextAtSize(txt, p.size);
      const ax = p.align === 'left' ? p.x : p.align === 'right' ? p.x - tw : p.x - tw / 2;
      const [r, g, b] = hexToRgb(p.color || '#1a1a1a');
      const baselineY = yPdf - p.size * 0.35;

      if (p.field === 'member_id_badge') {
        const padX = p.size * 0.6, padY = p.size * 0.4;
        page.drawRectangle({
          x: ax - padX, y: yPdf - p.size / 2 - padY,
          width: tw + padX * 2, height: p.size + padY * 2,
          color: rgb(r, g, b),
        });
        page.drawText(txt, { x: ax, y: baselineY, size: p.size, font, color: rgb(1, 1, 1) });
      } else {
        page.drawText(txt, { x: ax, y: baselineY, size: p.size, font, color: rgb(r, g, b) });
      }
    }

    const pdfBytes = await pdfDoc.save();

    const fileName = `${memberId}.pdf`;
    const caption = `📜 Certificate (PDF)\n👤 ${member.member_name}\n🆔 ${member.member_id}\n👥 Team ${member.team_id}${team?.team_name ? ` (${team.team_name})` : ''}`;
    const uploaded = await uploadPdfToTelegram(pdfBytes, fileName, caption);

    await supabase.from('member_credentials').update({
      certificate_url: uploaded.url,
      certificate_telegram_file_id: uploaded.file_id,
      certificate_issued_at: new Date().toISOString(),
    }).eq('member_id', memberId);

    return new Response(JSON.stringify({
      success: true,
      certificate_url: uploaded.url,
      file_id: uploaded.file_id,
      message_id: uploaded.message_id,
    }), { status: 200, headers: { ...corsHeaders, 'Content-Type': 'application/json' } });
  } catch (err) {
    return new Response(JSON.stringify({ success: false, error: (err as Error).message }), {
      status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    });
  }
});
