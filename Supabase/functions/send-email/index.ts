import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "npm:@supabase/supabase-js@2.117.3";
import { sendLovableEmail, EmailAPIError } from "npm:@lovable.dev/email-js@0.1.0";
import { corsHeaders } from "../_shared/cors.ts";
import { otpCooldown, otpExpiresAt, otpRetryAfter } from "../_shared/otp-policy.ts";
import { canFallback } from "../_shared/email-provider-policy.ts";

const SENDER_DOMAIN = "notify.aarambhathon.in";
const FROM = "AARAMBHATHON <noreply@aarambhathon.in>";
// Per-purpose sender identities (all on the verified root domain).
const FROM_BY_TYPE: Record<string, string> = {
  send_otp: "AARAMBHATHON Auth <auth@aarambhathon.in>",
  verify_otp: "AARAMBHATHON Auth <auth@aarambhathon.in>",
  team_leader_otp: "AARAMBHATHON Auth <auth@aarambhathon.in>",
  team_finder_post: "AARAMBHATHON Teams <teams@aarambhathon.in>",
  team_finder_request: "AARAMBHATHON Teams <teams@aarambhathon.in>",
  team_finder_accepted: "AARAMBHATHON Teams <teams@aarambhathon.in>",
  team_finder_rejected: "AARAMBHATHON Teams <teams@aarambhathon.in>",
  submission_confirmation: "AARAMBHATHON Updates <updates@aarambhathon.in>",
  submission_reminder: "AARAMBHATHON Updates <updates@aarambhathon.in>",
  team_result: "AARAMBHATHON Results <results@aarambhathon.in>",
  bulk_email: "AARAMBHATHON Updates <updates@aarambhathon.in>",

  contact_reply: "AARAMBHATHON Support <support@aarambhathon.in>",
  certificate: "AARAMBHATHON Certificates <certificates@aarambhathon.in>",
  certificate_ready: "AARAMBHATHON Certificates <certificates@aarambhathon.in>",
  member_credentials: "AARAMBHATHON Certificates <certificates@aarambhathon.in>",
  member_attendance_qr: "AARAMBHATHON Registration Desk <registration@aarambhathon.in>",
  attendance_qr: "AARAMBHATHON Registration Desk <registration@aarambhathon.in>",
};
const LOGO_URL = "https://github.com/user-attachments/assets/efc631bf-5861-4c4a-95a4-67b91dc67375";
const SITE = "aarambhathon.in";


/* ---------------------------------- audit --------------------------------- */

async function logAudit(template: string, recipient: string, subject: string, status: string, error: string | null, metadata: any) {
  try {
    const url = Deno.env.get('SUPABASE_URL');
    const key = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY');
    if (!url || !key) return;
    const sb = createClient(url, key);
    await sb.from('email_audit').insert({ template, recipient, subject, status, error, metadata: metadata || {} });
  } catch (e) { console.error('audit log fail', e); }
}

/* --------------------------------- design --------------------------------- */

const FONT = "-apple-system,BlinkMacSystemFont,'Segoe UI',Helvetica,Arial,sans-serif";

const card = (inner: string, pad = "22px 24px") =>
  `<table width="100%" cellpadding="0" cellspacing="0" role="presentation" style="border:1px solid #2e2e2e;border-radius:18px;background:#050505;margin:0 0 18px;"><tr><td style="padding:${pad};">${inner}</td></tr></table>`;

const infoRow = (label: string, value: string, border = false) =>
  `<table width="100%" cellpadding="0" cellspacing="0" role="presentation" style="${border ? 'border-top:1px solid #2e2e2e;' : ''}"><tr><td style="padding:${border ? '18px 0 0' : '0'};">
    <div style="font-size:11px;letter-spacing:2.5px;color:#9a9a9a;text-transform:uppercase;font-family:${FONT};">${label}</div>
    <div style="font-size:19px;color:#ffffff;font-family:${FONT};margin-top:6px;font-weight:600;">${value}</div>
  </td></tr></table>${border ? '' : '<div style="height:18px;"></div>'}`;

const button = (href: string, text: string) =>
  `<table cellpadding="0" cellspacing="0" role="presentation" align="center" style="margin:6px auto 20px;"><tr><td style="border-radius:12px;background:#ffffff;">
    <a href="${href}" target="_blank" style="display:inline-block;padding:15px 34px;font-family:${FONT};font-size:15px;font-weight:700;color:#000000;text-decoration:none;letter-spacing:0.5px;">${text}</a>
  </td></tr></table>`;

function shell(opts: { eyebrow: string; heading: string; intro?: string; content: string; note?: string }) {
  return `<!DOCTYPE html><html lang="en"><head><meta charset="UTF-8"><meta name="viewport" content="width=device-width,initial-scale=1"></head>
<body style="margin:0;padding:0;background:#000000;">
<table width="100%" cellpadding="0" cellspacing="0" role="presentation" bgcolor="#000000" style="background:#000000;"><tr><td align="center" style="padding:32px 12px;">
<table width="620" cellpadding="0" cellspacing="0" role="presentation" style="max-width:620px;width:100%;background:#000000;">

  <tr><td align="center" style="padding:20px 24px 0;">
    <img src="${LOGO_URL}" width="78" alt="AARAMBHATHON" style="display:block;border:0;width:78px;height:auto;margin:0 auto 14px;" />
    <div style="font-family:${FONT};font-size:32px;font-weight:800;letter-spacing:7px;color:#ffffff;">AARAMBHATHON</div>
    <div style="font-family:${FONT};font-size:15px;color:#c9c9c9;letter-spacing:1px;margin-top:8px;">${SITE}</div>
    <div style="border-top:1px solid #2e2e2e;margin:24px 0 6px;"></div>
  </td></tr>

  <tr><td style="padding:18px 26px 8px;">
    <div style="font-family:${FONT};font-size:12px;letter-spacing:3px;color:#c9c9c9;text-transform:uppercase;">${opts.eyebrow}</div>
    <h1 style="font-family:${FONT};font-size:34px;line-height:1.2;font-weight:800;color:#ffffff;margin:14px 0 16px;">${opts.heading}</h1>
    ${opts.intro ? `<p style="font-family:${FONT};font-size:16px;line-height:1.7;color:#d7d7d7;margin:0 0 22px;">${opts.intro}</p>` : ''}
  </td></tr>

  <tr><td style="padding:0 26px;">${opts.content}</td></tr>

  ${opts.note ? `<tr><td style="padding:0 26px;">${card(`<p style="margin:0;font-family:${FONT};font-size:14px;line-height:1.6;color:#c9c9c9;">${opts.note}</p>`, '18px 22px')}</td></tr>` : ''}

  <tr><td align="center" style="padding:16px 26px 30px;">
    <div style="border-top:1px solid #2e2e2e;margin:12px 0 22px;"></div>
    <img src="${LOGO_URL}" width="54" alt="" style="display:block;border:0;width:54px;height:auto;margin:0 auto 10px;" />
    <div style="font-family:${FONT};font-size:20px;font-weight:800;letter-spacing:5px;color:#ffffff;">AARAMBHATHON</div>
    <div style="font-family:${FONT};font-size:11px;letter-spacing:3px;color:#bdbdbd;margin-top:10px;">INNOVATE &nbsp;•&nbsp; COLLABORATE &nbsp;•&nbsp; ELEVATE</div>
    <div style="font-family:${FONT};font-size:13px;color:#c9c9c9;margin-top:8px;">${SITE}</div>
  </td></tr>

</table></td></tr></table></body></html>`;
}

function toText(html: string) {
  return html.replace(/<style[\s\S]*?<\/style>/g, '').replace(/<[^>]+>/g, ' ').replace(/&nbsp;/g, ' ').replace(/&amp;/g, '&').replace(/\s+/g, ' ').trim().slice(0, 4000);
}

function qrImg(value: string, display = 260) {
  // margin=4 keeps the mandatory "quiet zone" — without it most phone scanners
  // fail to lock onto the code. ecc=H survives email client re-compression.
  const src = `https://api.qrserver.com/v1/create-qr-code/?size=600x600&margin=4&ecc=H&format=png&data=${encodeURIComponent(value)}`;
  return `<table cellpadding="0" cellspacing="0" role="presentation" align="center" style="margin:0 auto 18px;"><tr><td align="center" style="background:#ffffff;border-radius:16px;padding:18px;">
    <img src="${src}" width="${display}" height="${display}" alt="QR code" style="display:block;border:0;width:${display}px;height:${display}px;background:#ffffff;" />
  </td></tr></table>`;
}

function formatIst(value?: string | number | Date | null) {
  const date = value ? new Date(value) : new Date();
  if (Number.isNaN(date.getTime())) return 'See portal';
  return `${new Intl.DateTimeFormat('en-IN', {
    timeZone: 'Asia/Kolkata', day: '2-digit', month: 'short', year: 'numeric',
    hour: '2-digit', minute: '2-digit', hour12: true,
  }).format(date)} IST`;
}


function buildFoodCouponHtml(d: any) {
  const content = qrImg(d.token, 240) + card(
    infoRow('Meal', d.meal) + infoRow('Name', d.name, true) + infoRow('AARAMBHATHON ID', d.member_id, true) +
    infoRow('Team', `${d.team_name || ''} (${d.team_id})`, true) + infoRow('Coupon code', String(d.token).toUpperCase(), true)
  );
  return shell({
    eyebrow: 'Food coupon',
    heading: `Your ${d.meal} coupon`,
    intro: `Hi <b style="color:#ffffff;">${d.name}</b>, show this QR code at the food counter to collect your <b style="color:#ffffff;">${d.meal}</b>.`,
    content,
    note: 'This coupon is personal and valid for one serving only. Once scanned it is marked as used and cannot be used again. Do not share it.',
  });
}

/* -------------------------------- templates -------------------------------- */

function buildOtpHtml(otp: string) {
  const digits = otp.split('').map((d) =>
    `<td style="padding:0 5px;"><table cellpadding="0" cellspacing="0" role="presentation"><tr><td width="56" height="60" align="center" style="border:1px solid #3a3a3a;border-radius:12px;background:#0a0a0a;font-family:${FONT};font-size:28px;font-weight:700;color:#ffffff;">${d}</td></tr></table></td>`
  ).join('');
  const content = card(`
    <div style="text-align:center;font-family:${FONT};font-size:14px;letter-spacing:3px;color:#ffffff;text-transform:uppercase;font-weight:700;">Secure Verification Code</div>
    <div style="text-align:center;font-family:${FONT};font-size:14px;color:#c0c0c0;margin:8px 0 18px;">Enter this code to continue</div>
    <table cellpadding="0" cellspacing="0" role="presentation" align="center" style="margin:0 auto;"><tr>${digits}</tr></table>
    <div style="text-align:center;font-family:${FONT};font-size:13px;color:#a0a0a0;margin-top:16px;">Valid for 1 minute &nbsp;•&nbsp; Single use only</div>`);
  return shell({
    eyebrow: 'Secure sign in',
    heading: 'Welcome back!',
    intro: 'If you requested to log in to your AARAMBHATHON account, use the code below to continue.',
    content,
    note: "If you didn't request to log in to your AARAMBHATHON account, you can safely ignore this email.",
  });
}

function buildRegistrationHtml(data: any) {
  const members = (data.members || []).map((m: string) => `<div style="font-family:${FONT};font-size:15px;color:#e4e4e4;padding:5px 0;">${m}</div>`).join('');
  const content = card(
    infoRow('Team ID', data.team_id) +
    infoRow('Team Name', data.team_name, true) +
    (members ? `<div style="border-top:1px solid #2e2e2e;margin-top:18px;padding-top:18px;"><div style="font-size:11px;letter-spacing:2.5px;color:#9a9a9a;text-transform:uppercase;font-family:${FONT};">Members</div><div style="margin-top:8px;">${members}</div></div>` : '') +
    (data.password ? `<div style="border-top:1px solid #2e2e2e;margin-top:18px;padding-top:18px;"><div style="font-size:11px;letter-spacing:2.5px;color:#9a9a9a;text-transform:uppercase;font-family:${FONT};">Password</div><div style="font-family:${FONT};font-size:24px;font-weight:700;letter-spacing:4px;color:#ffffff;margin-top:8px;">${data.password}</div></div>` : '')
  ) + button(`https://${SITE}`, 'Open Dashboard');
  return shell({
    eyebrow: 'Registration confirmed',
    heading: "You're in!",
    intro: `Hi <b style="color:#ffffff;">${data.team_leader}</b>, your team has been successfully registered for AARAMBHATHON 2.0 at K.R. Mangalam University.`,
    content,
    note: 'Keep your Team ID and password safe — you will need them for check-in, submissions and certificates.',
  });
}

const statusUrl = (id: string) => `https://${SITE}/team-status?team=${encodeURIComponent(id || '')}`;

function buildRegistrationReceivedHtml(data: any) {
  const content = card(
    infoRow('Team ID', data.team_id) +
    infoRow('Team Name', data.team_name, true) +
    infoRow('Transaction ID', data.transaction_id || '-', true) +
    infoRow('Amount', `Rs. ${data.amount || 500}`, true) +
    infoRow('Status', 'Payment under verification', true)
  ) + button(statusUrl(data.team_id), 'Check Team Status');
  return shell({
    eyebrow: 'Registration received',
    heading: 'Payment under verification',
    intro: `Hi <b style="color:#ffffff;">${data.team_leader}</b>, we have received your registration for AARAMBHATHON 2.0. Our coordinators will verify your payment shortly.`,
    content,
    note: 'Once your payment is verified you will receive your registration confirmation and a digital payment receipt by email.',
  });
}

function buildPaymentApprovedHtml(data: any) {
  const ids = (data.member_ids || []) as { name: string; id: string }[];
  const members = ids.length
    ? ids.map((m) => `<div style="font-family:${FONT};font-size:15px;color:#e4e4e4;padding:6px 0;display:flex;justify-content:space-between;gap:12px;"><span>${m.name}</span><b style="font-family:monospace;color:#00c2ff;letter-spacing:1px;">${m.id}</b></div>`).join('')
    : (data.members || []).map((m: string) => `<div style="font-family:${FONT};font-size:15px;color:#e4e4e4;padding:5px 0;">${m}</div>`).join('');
  const mine = data.my_id ? infoRow('Your AARAMBHATHON ID', data.my_id, true) : '';
  const content = card(
    mine +
    infoRow('Receipt No.', data.receipt_no, !!mine) +
    infoRow('Team ID', data.team_id, true) +
    infoRow('Team Name', data.team_name, true) +
    infoRow('Amount Paid', `Rs. ${data.amount || 500}`, true) +
    infoRow('Transaction ID', data.transaction_id || '-', true) +
    (members ? `<div style="border-top:1px solid #2e2e2e;margin-top:18px;padding-top:18px;"><div style="font-size:11px;letter-spacing:2.5px;color:#9a9a9a;text-transform:uppercase;font-family:${FONT};">Members · Personal AARAMBHATHON IDs</div><div style="margin-top:8px;">${members}</div></div>` : '') +
    (data.password ? `<div style="border-top:1px solid #2e2e2e;margin-top:18px;padding-top:18px;"><div style="font-size:11px;letter-spacing:2.5px;color:#9a9a9a;text-transform:uppercase;font-family:${FONT};">Team Password</div><div style="font-family:${FONT};font-size:24px;font-weight:700;letter-spacing:4px;color:#ffffff;margin-top:8px;">${data.password}</div></div>` : '')
  ) + button(data.receipt_url, 'View & Download Payment Receipt') + button(statusUrl(data.team_id), 'Check Team Status');
  return shell({
    eyebrow: 'Registration confirmed',
    heading: "Payment verified — you're in!",
    intro: `Hi <b style="color:#ffffff;">${data.greet_name || data.team_leader}</b>, your payment has been verified and your team is now officially registered for AARAMBHATHON 2.0 at K.R. Mangalam University.`,
    content,
    note: 'Sign in to Team Status with your personal AARAMBHATHON ID and the code sent to your email. Keep your IDs and receipt safe — you will need them for check-in, submissions and certificates.',
  });
}

function buildPaymentRejectedHtml(data: any) {
  const content = card(
    infoRow('Team ID', data.team_id) +
    infoRow('Team Name', data.team_name, true) +
    infoRow('Transaction ID', data.transaction_id || '-', true) +
    (data.note ? infoRow('Note', data.note, true) : '')
  ) + button(`https://${SITE}/register`, 'Complete Registration') + button(statusUrl(data.team_id), 'Check Team Status');
  return shell({
    eyebrow: 'Payment not confirmed',
    heading: 'Your payment is not confirmed',
    intro: `Hi <b style="color:#ffffff;">${data.team_leader}</b>, your payment is not confirmed. Kindly do the payment in order to complete your registration at AARAMBHATHON.`,
    content,
    note: 'If you believe this is a mistake, reply to this email with your payment screenshot and transaction ID.',
  });
}

function buildBulkEmailHtml(data: any) {
  const content =
    card(`<div style="font-family:${FONT};font-size:16px;line-height:1.8;color:#e0e0e0;">${data.content}</div>`) +
    (data.cta_url ? button(data.cta_url, data.cta_label || 'Open') : '');
  return shell({
    eyebrow: data.eyebrow || 'Announcement',
    heading: data.heading || data.subject || 'AARAMBHATHON Update',
    intro: `Hi <b style="color:#ffffff;">${data.recipient_name || 'Participant'}</b>,`,
    content,
    note: data.note,
  });
}


/* ----------------------- CSV bulk mail (admin) ---------------------- */
const BULK_SENDERS: Record<string, string> = {
  welcome: 'Welcome', support: 'Support', updates: 'Updates', team: 'Team', info: 'Info', noreply: 'No-reply', registration: 'Registration Desk', results: 'Results',
};
const safeUrl = (u: string) => /^https:\/\/[^\s"'<>]+$/i.test(u) ? u.replace(/&/g, '&amp;') : '';
function richBody(src: string, name: string) {
  const esc = (v: string) => v.replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]!));
  const inline = (t: string) => esc(t)
    .replace(/\*\*(.+?)\*\*/g, '<b style="color:#ffffff;">$1</b>')
    .replace(/\[([^\]]+)\]\((https:[^)\s]+)\)/g, (_m, l, u) => { const s2 = safeUrl(u.replace(/&amp;/g, '&')); return s2 ? `<a href="${s2}" target="_blank" style="color:#22c7ff;text-decoration:underline;">${l}</a>` : l; });
  return src.slice(0, 20000).replace(/\{\{\s*name\s*\}\}/gi, name).split(/\n{2,}/).map((block) => {
    const b = block.trim();
    const img = b.match(/^!\[([^\]]*)\]\((https:[^)\s]+)\)$/);
    if (img) { const u = safeUrl(img[2]); return u ? `<img src="${u}" alt="${esc(img[1])}" width="560" style="display:block;width:100%;max-width:560px;height:auto;border:0;border-radius:14px;margin:6px 0 18px;" />` : ''; }
    const btn = b.match(/^\[\[([^\]]+)\]\]\((https:[^)\s]+)\)$/);
    if (btn) { const u = safeUrl(btn[2]); return u ? button(u, esc(btn[1])) : ''; }
    return b ? `<p style="margin:0 0 16px;font-family:${FONT};font-size:16px;line-height:1.75;color:#e0e0e0;">${inline(b).replace(/\n/g, '<br/>')}</p>` : '';
  }).join('');
}
function buildCsvBulkHtml(d: any, name: string) {
  const e = (v: any) => String(v ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]!)).slice(0, 300);
  return shell({ eyebrow: e(d.eyebrow || 'Update'), heading: e(d.heading || d.subject || 'AARAMBHATHON Update'), intro: `Hi <b style="color:#ffffff;">${e(name || 'there')}</b>,`, content: card(richBody(String(d.content || ''), e(name || 'there'))), note: d.note ? e(d.note) : undefined });
}

function buildEmailHtml(type: string, data: any): string | null {
  switch (type) {
    case 'attendance_qr': {
      const qrValue = data.qr_value || data.attendance_url || `https://${SITE}/verify?id=${encodeURIComponent(data.member_id || data.team_id || '')}`;
      const content =
        card(
          infoRow('Team', `${data.team_name || '-'} (${data.team_id || '-'})`) +
          infoRow('Leader', data.team_leader || '-', true)
        ) +
        card(
          `<div style="text-align:center;font-family:${FONT};font-size:14px;letter-spacing:3px;color:#ffffff;text-transform:uppercase;font-weight:700;margin-bottom:16px;">Entry QR Pass</div>` +
          qrImg(qrValue) +
          `<div style="text-align:center;font-family:${FONT};font-size:13px;color:#a0a0a0;">Show this QR at the registration desk</div>`
        );
      return shell({ eyebrow: 'Check-in details', heading: 'Your team check-in code', intro: 'Present this pass at the AARAMBHATHON registration desk for check-in.', content, note: 'Please arrive 30 minutes before the reporting time with your college ID card.' });
    }
    case 'member_attendance_qr': {
      const qrValue = data.qr_value || data.member_id || '';
      const content =
        card(
          infoRow('Participant', data.member_name || '-') +
          infoRow('Your unique ID', data.member_id || '-', true) +
          infoRow('Team', `${data.team_name || '-'} (${data.team_id || '-'})`, true)
        ) +
        card(
          `<div style="text-align:center;font-family:${FONT};font-size:14px;letter-spacing:3px;color:#ffffff;text-transform:uppercase;font-weight:700;margin-bottom:16px;">Personal entry QR</div>` +
          qrImg(qrValue) +
          `<div style="text-align:center;font-family:${FONT};font-size:13px;color:#a0a0a0;">This QR is yours alone — it is scanned individually at the desk</div>`
        );
      return shell({
        eyebrow: 'Check-in details',
        heading: 'Your personal check-in code',
        intro: `Hi <b style="color:#ffffff;">${data.member_name || 'Participant'}</b>, present this QR at the AARAMBHATHON registration desk. Every participant is checked in separately, so do not share your code.`,
        content,
        note: 'Please arrive 30 minutes before the reporting time with your college ID card. Keep the brightness high when showing the QR.',
      });
    }
    case 'certificate_credentials': {
      const certLink = data.certificate_url || `https://${SITE}/certificate?team_id=${encodeURIComponent(data.team_id)}&passcode=${encodeURIComponent(data.passcode)}`;
      const content =
        card(
          infoRow('Team', data.team_name || '-') +
          infoRow('Team ID', data.team_id || '-', true) +
          `<div style="border-top:1px solid #2e2e2e;margin-top:18px;padding-top:18px;"><div style="font-size:11px;letter-spacing:2.5px;color:#9a9a9a;text-transform:uppercase;font-family:${FONT};">Passcode</div><div style="font-family:${FONT};font-size:26px;font-weight:700;letter-spacing:6px;color:#ffffff;margin-top:8px;">${data.passcode || '-'}</div></div>`
        ) + button(certLink, 'Download Certificate (PDF)');
      return shell({ eyebrow: 'Certificate ready', heading: 'Your certificate is here', intro: 'Thank you for being part of AARAMBHATHON 2.0. Your participation certificate is ready to download.', content });
    }
    case 'refreshment_order': {
      const items = (data.items || []).map((i: any) =>
        `<tr><td style="padding:10px 0;border-bottom:1px solid #2e2e2e;font-family:${FONT};font-size:15px;color:#e4e4e4;">${i.name}</td>
         <td align="center" style="padding:10px 0;border-bottom:1px solid #2e2e2e;font-family:${FONT};font-size:15px;color:#e4e4e4;">${i.quantity}</td>
         <td align="right" style="padding:10px 0;border-bottom:1px solid #2e2e2e;font-family:${FONT};font-size:15px;color:#ffffff;">₹${(i.price * i.quantity).toFixed(0)}</td></tr>`).join('');
      const content =
        card(infoRow('Team ID', data.team_id || '-') + infoRow('Transaction ID', data.transaction_id || '-', true)) +
        card(`<table width="100%" cellpadding="0" cellspacing="0" role="presentation">
          <tr><td style="padding-bottom:10px;font-family:${FONT};font-size:11px;letter-spacing:2.5px;color:#9a9a9a;text-transform:uppercase;">Item</td>
          <td align="center" style="padding-bottom:10px;font-family:${FONT};font-size:11px;letter-spacing:2.5px;color:#9a9a9a;text-transform:uppercase;">Qty</td>
          <td align="right" style="padding-bottom:10px;font-family:${FONT};font-size:11px;letter-spacing:2.5px;color:#9a9a9a;text-transform:uppercase;">Amount</td></tr>
          ${items}
          <tr><td colspan="2" style="padding-top:14px;font-family:${FONT};font-size:16px;font-weight:700;color:#ffffff;">Total</td>
          <td align="right" style="padding-top:14px;font-family:${FONT};font-size:20px;font-weight:800;color:#ffffff;">₹${data.total_amount}</td></tr>
        </table>`);
      return shell({ eyebrow: 'Order confirmed', heading: 'Refreshments booked', intro: 'Your refreshment order has been placed successfully.', content });
    }
    case 'team_finder_post': {
      const content = card(
        infoRow('Posted as', data.name || data.author_name || '-') +
        `<div style="border-top:1px solid #2e2e2e;margin-top:18px;padding-top:18px;"><div style="font-size:11px;letter-spacing:2.5px;color:#9a9a9a;text-transform:uppercase;font-family:${FONT};">Access code</div><div style="font-family:${FONT};font-size:26px;font-weight:700;letter-spacing:6px;color:#ffffff;margin-top:8px;">${data.access_code || '-'}</div></div>`
      ) + button(`https://${SITE}/#team-finder`, 'Open Team Finder');
      return shell({ eyebrow: 'Team finder', heading: 'Your post is live', intro: "Save this access code — you'll need it (with your email) to unlock the Inbox tab and accept or reject match requests.", content, note: 'Check your Inbox every day so you never miss a teammate request.' });
    }
    case 'team_finder_request': {
      const content = card(
        infoRow('From', data.requester_name || 'A builder') +
        infoRow('Email', data.requester_email || '-', true) +
        (data.message ? `<div style="border-top:1px solid #2e2e2e;margin-top:18px;padding-top:18px;font-family:${FONT};font-size:15px;line-height:1.7;color:#e0e0e0;">“${data.message}”</div>` : '')
      ) + button(`https://${SITE}/#team-finder`, 'Review Request');
      return shell({ eyebrow: 'Team finder', heading: 'New match request', intro: 'Someone wants to team up with you for AARAMBHATHON 2.0.', content });
    }
    case 'team_finder_accepted': {
      const content = card(
        infoRow('Accepted by', data.owner_name || data.name || '-') +
        infoRow('Contact', data.owner_email || data.contact || '-', true)
      ) + button(`https://${SITE}/#team-finder`, 'Open Team Finder');
      return shell({ eyebrow: 'Team finder', heading: 'Your request was accepted', intro: 'Great news — reach out and lock in your team.', content });
    }
    case 'team_finder_rejected': {
      const content = card(`<p style="margin:0;font-family:${FONT};font-size:15px;line-height:1.7;color:#e0e0e0;">Your request to <b style="color:#fff;">${data.owner_name || 'this builder'}</b> was not accepted this time. Plenty of other teams are still looking for members.</p>`)
        + button(`https://${SITE}/#team-finder`, 'Find Another Team');
      return shell({ eyebrow: 'Team finder', heading: 'Update on your request', content });
    }
    case 'submission_confirmation': {
      const content = card(
        infoRow('Team', `${data.team_name || '-'} (${data.team_id || '-'})`) +
        infoRow('File', data.file_name || 'submission', true) +
        infoRow('Received at', formatIst(data.submitted_at), true)
      );
      return shell({
        eyebrow: 'Submission received',
        heading: 'Your presentation is in',
        intro: `Hi <b style="color:#ffffff;">${data.team_leader || 'Team'}</b>, we have received your PPT/PDF submission for AARAMBHATHON 2.0.`,
        content,
        note: 'Only one submission per team is allowed, so this is your final entry. Our panel will review it and share the results in due course.',
      });
    }
    case 'contact_reply': {
      const content = card(
        `<div style="font-family:${FONT};font-size:16px;line-height:1.8;color:#e0e0e0;">${data.reply || ''}</div>` +
        (data.original_message
          ? `<div style="border-top:1px solid #2e2e2e;margin-top:18px;padding-top:18px;font-family:${FONT};font-size:13px;line-height:1.7;color:#9a9a9a;">Your message: “${data.original_message}”</div>`
          : '')
      );
      return shell({
        eyebrow: 'Support',
        heading: data.subject || 'Reply from the AARAMBHATHON team',
        intro: `Hi <b style="color:#ffffff;">${data.name || 'there'}</b>,`,
        content,
      });
    }
    case 'team_result': {
      const link = data.result_url || `https://${SITE}/results/${data.result_token || ''}`;
      const roundLabel = data.round_label || (data.round ? `Round ${data.round}` : null);
      const pct = data.max_total ? Math.round((Number(data.total || 0) / Number(data.max_total)) * 100) : null;
      const rows = (data.criteria || []).map((c: any) =>
        `<tr>
           <td style="padding:11px 0;border-bottom:1px solid #2e2e2e;font-family:${FONT};font-size:15px;color:#e4e4e4;">${c.name}</td>
           <td align="right" style="padding:11px 0;border-bottom:1px solid #2e2e2e;font-family:${FONT};font-size:15px;color:#ffffff;font-weight:600;">${Number(c.marks ?? 0)} / ${c.max_marks}</td>
         </tr>`).join('');
      const content =
        card(
          infoRow('Team', `${data.team_name || '-'} (${data.team_id || '-'})`) +
          (roundLabel ? infoRow('Stage', roundLabel, true) : '') +
          `<div style="border-top:1px solid #2e2e2e;margin-top:18px;padding-top:18px;text-align:center;">
             <div style="font-size:11px;letter-spacing:2.5px;color:#9a9a9a;text-transform:uppercase;font-family:${FONT};">${roundLabel ? `${roundLabel} score` : 'Total score'}</div>
             <div style="font-family:${FONT};font-size:40px;font-weight:800;color:#ffffff;margin-top:8px;">${Number(data.total ?? 0)}<span style="font-size:20px;color:#9a9a9a;"> / ${Number(data.max_total ?? 0)}</span></div>
              <div style="font-family:${FONT};font-size:13px;color:#a0a0a0;margin-top:6px;">${pct !== null ? `${pct}%` : ''}${data.rank ? ` &nbsp;•&nbsp; Rank #${data.rank}${data.ranked_of ? ` of ${data.ranked_of}` : ''}` : ''}${data.grade ? ` &nbsp;•&nbsp; Grade ${data.grade}` : ''}</div>
           </div>`
        ) +
        (rows ? card(`<table width="100%" cellpadding="0" cellspacing="0" role="presentation">
            <tr><td style="padding-bottom:10px;font-family:${FONT};font-size:11px;letter-spacing:2.5px;color:#9a9a9a;text-transform:uppercase;">${roundLabel ? `${roundLabel} criterion` : 'Criterion'}</td>
            <td align="right" style="padding-bottom:10px;font-family:${FONT};font-size:11px;letter-spacing:2.5px;color:#9a9a9a;text-transform:uppercase;">Marks</td></tr>
            ${rows}</table>`) : '') +
        button(link, 'View Detailed Results');
      return shell({
        eyebrow: roundLabel ? `${roundLabel} results` : 'Results published',
        heading: roundLabel ? `Your ${roundLabel} result is out` : 'Your evaluation result is out',
        intro: `Hi <b style="color:#ffffff;">${data.recipient_name || data.team_leader || 'Participant'}</b>, the jury evaluation${roundLabel ? ` for ${roundLabel}` : ''} of AARAMBHATHON 2.0 is complete. Here is how <b style="color:#ffffff;">${data.team_name || 'your team'}</b> scored.`,
        content,
        note: 'This detailed result link is private to your team — please do not share it publicly. You can download a full PDF marksheet from the page.',
      });
    }

    case 'submission_reminder': {
      const dl = data.deadline ? new Date(data.deadline) : null;
      const content =
        card(
          infoRow('Team', `${data.team_name || '-'} (${data.team_id || '-'})`) +
           infoRow('Submission deadline', dl ? formatIst(dl) : 'See portal', true) +
          infoRow('Status', 'No submission received yet', true)
        ) + button(`https://${SITE}/submit-ppt`, 'Submit your presentation');
      return shell({
        eyebrow: 'Deadline reminder',
        heading: 'Your presentation is still pending',
        intro: `Hi <b style="color:#ffffff;">${data.team_leader || 'Team'}</b>, we have not received a presentation from your team yet.${data.message ? ` ${data.message}` : ''}`,
        content,
        note: 'Only one submission per team is allowed and the portal closes exactly at the deadline. Upload early to avoid last-minute issues.',
      });
    }
    default:
      return null;
  }
}


/* ---------------------------------- send ---------------------------------- */

async function dispatch(to: string, subject: string, html: string, idempotencyKey?: string, type?: string, fromOverride?: string) {
  const apiKey = Deno.env.get('LOVABLE_API_KEY');
  if (!apiKey) throw new Error('LOVABLE_API_KEY is not configured');
  const key = idempotencyKey || crypto.randomUUID();
  const from = fromOverride || (type && FROM_BY_TYPE[type]) || FROM;
  const base = Deno.env.get('SUPABASE_URL');
  const serviceKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY');
  if (!base || !serviceKey) throw new Error('Email service unavailable');
  const sb = createClient(base, serviceKey);
  const { data: settingRows, error: settingError } = await sb.from('email_settings').select('key,value').in('key', ['app_provider', 'brevo_activated']);
  if (settingError) throw new Error('Could not read email provider settings');
  const settingMap = Object.fromEntries((settingRows || []).map((r: any) => [r.key, r.value]));
  // Brevo is never used (not even as backup) until an admin activates it with an OTP.
  const brevoAllowed = settingMap.brevo_activated === 'true' && !!Deno.env.get('BREVO_API_KEY');
  const setting = { value: settingMap.app_provider };
  const sendBrevo = async () => {
    const connectionKey = Deno.env.get('BREVO_API_KEY');
    if (!connectionKey) throw new Error('Brevo is not connected');
    const sender = from.match(/^(.*?)\s*<([^>]+)>$/);
    const response = await fetch('https://connector-gateway.lovable.dev/brevo/smtp/email', {
      method: 'POST',
      headers: { Authorization: `Bearer ${apiKey}`, 'X-Connection-Api-Key': connectionKey, 'Content-Type': 'application/json' },
      body: JSON.stringify({ sender: { name: sender?.[1]?.replace(/"/g, '') || 'AARAMBHATHON', email: sender?.[2] || 'noreply@aarambhathon.in' }, to: [{ email: to }], subject, htmlContent: html, textContent: toText(html) }),
    });
    const text = await response.text();
    if (!response.ok) { console.error('Email provider failure', response.status, text); throw Object.assign(new Error(`Email provider [${response.status}]: ${text.slice(0, 500)}`), { status: response.status }); }
    const result = JSON.parse(text);
    return { success: true, message_id: result.messageId };
  };
  const sendLovable = () => sendLovableEmail(
    { to, from, sender_domain: SENDER_DOMAIN, subject, html, text: toText(html), purpose: 'transactional', idempotency_key: key },
    { apiKey, idempotencyKey: key },
  );
  const preferred = brevoAllowed && setting?.value === 'brevo' ? 'brevo' : 'lovable';
  let provider = preferred;
  let fallback = false;
  let result;
  try { result = await (preferred === 'brevo' ? sendBrevo() : sendLovable()); }
  catch (error) {
    const failure = errBody(error);
    if (!canFallback((failure as any).status, (failure as any).code) || !brevoAllowed) throw error;
    provider = preferred === 'brevo' ? 'lovable' : 'brevo'; fallback = true;
    result = await (provider === 'brevo' ? sendBrevo() : sendLovable());
  }
  if (result.success !== false) await sb.from('email_settings').upsert({ key: 'last_app_delivery', value: JSON.stringify({ provider, fallback, accepted_at: new Date().toISOString() }), updated_at: new Date().toISOString() });
  return { ...result, provider, fallback };
}

function errBody(e: unknown) {
  if (e instanceof EmailAPIError) return { message: e.message, code: e.code, status: e.status, retry_after: e.retryAfterSeconds };
  return { message: (e as any)?.message || String(e), status: (e as any)?.status, code: (e as any)?.code };
}

/* ------------------------------ portal access ----------------------------- */
// Only explicitly authorised addresses may receive/verify a portal OTP.
// The coordinator (super admin) console is locked to the two owner accounts —
// staff portals stay driven by attendance_staff.
const ROOT_ADMINS = ['aarambhathon@gmail.com', 'misterutsav@gmail.com'];

async function checkPortalAccess(sb: any, email: string, portal?: string): Promise<{ allowed: boolean; reason?: string }> {
  if (!email) return { allowed: false, reason: 'Email is required' };
  if (ROOT_ADMINS.includes(email)) return { allowed: true };

  const { data: listed } = await sb.from('attendance_staff').select('portal').ilike('email', email);
  const portals: string[] = (listed ?? []).map((r: any) => r.portal);

  if (portal === 'broadcast') {
    const { data: broadcastRows } = await sb.from('broadcast_staff').select('enabled').ilike('email', email).eq('enabled', true).limit(1);
    if ((broadcastRows ?? []).length || portals.includes('coordinator')) return { allowed: true };
    return { allowed: false, reason: 'This email is not authorised for Broadcast Control. Ask the coordinator to grant a broadcast role first.' };
  }

  if (portal === 'judge') {
    const { data: j } = await sb.from('panel_judges').select('id').ilike('email', email).eq('active', true).limit(1);
    if ((j ?? []).length) return { allowed: true };
    return { allowed: false, reason: 'This email is not registered as an active judge. Ask the coordinator to add you.' };
  }

  if (portal === 'attendance' || portal === 'presentation' || portal === 'team-manager' || portal === 'food') {
    if (portals.includes(portal) || portals.includes('coordinator')) return { allowed: true };
    return { allowed: false, reason: `This email is not authorised for the ${portal} portal. Ask the coordinator to add it.` };
  }

  // Coordinator console: root owners or emails granted coordinator access by an admin.
  if (portals.includes('coordinator')) return { allowed: true };
  return { allowed: false, reason: 'Only the AARAMBHATHON super admin accounts can sign in to the coordinator console.' };
}

async function resendWait(sb: any, email: string): Promise<number> {
  const { data, error } = await sb.from('otp_codes').select('created_at').eq('email', email).order('created_at', { ascending: false }).limit(1).maybeSingle();
  if (error) throw error;
  return otpRetryAfter(data?.created_at || null);
}



const escHtml = (v: string) => v.replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]!)).slice(0, 5000);
const escDeep = (v: any): any => typeof v === 'string' ? escHtml(v)
  : Array.isArray(v) ? v.map(escDeep) : v && typeof v === 'object' ? Object.fromEntries(Object.entries(v).map(([k, x]) => [k, escDeep(x)])) : v;

serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response(null, { headers: corsHeaders });
  const json = (b: any, status = 200) => new Response(JSON.stringify(b), { status, headers: { ...corsHeaders, 'Content-Type': 'application/json' } });

  try {
    const body = await req.json();
    const { type, to_email, to_name, data } = body;

    const STAFF_TYPES = new Set(['bulk_csv','bulk_email','registration_confirmation','attendance_qr','member_attendance_qr','certificate_credentials','submission_reminder','team_result','contact_reply','member_change_confirm_resend']);
    if (STAFF_TYPES.has(type)) {
      const sbs = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!);
      const tok = (req.headers.get('Authorization') || '').replace(/^Bearer\s+/i, '');
      const { data: su } = await sbs.auth.getUser(tok);
      const em = su?.user?.email?.toLowerCase();
      if (!su?.user || !em) return json({ error: 'Not found' }, 404);
      const { data: isAdmin } = await sbs.from('user_roles').select('role').eq('user_id', su.user.id).eq('role', 'admin').maybeSingle();
      const { data: staffRow } = await sbs.from('attendance_staff').select('id').ilike('email', em).limit(1);
      if (!isAdmin && !(staffRow ?? []).length && !ROOT_ADMINS.includes(em)) return json({ error: 'Not found' }, 404);
      if (type === 'bulk_csv' && !isAdmin && !ROOT_ADMINS.includes(em)) return json({ error: 'Not found' }, 404);
      if (type === 'bulk_csv' || type === 'bulk_email') {
        const response = await fetch(`${Deno.env.get('SUPABASE_URL')}/functions/v1/email-campaign`, {
          method: 'POST', headers: { Authorization: req.headers.get('Authorization') || '', 'Content-Type': 'application/json' },
          body: JSON.stringify({ action: data?.preview ? 'preview' : 'create', data: { ...data, kind: 'participants', sender: data?.sender || 'updates', content: data?.content || data?.message || '', rate_per_hour: data?.rate_per_hour || 50 } }),
        });
        return new Response(await response.text(), { status: response.status, headers: { ...corsHeaders, 'Content-Type': 'application/json' } });
      }
      if (type === 'team_result') {
        // Round/overall result emails go to the team leader only.
        const { data: tl } = await sbs.from('teams').select('leader_email').eq('team_id', String(data?.team_id || '').trim().toUpperCase()).maybeSingle();
        if (!tl || String(tl.leader_email || '').trim().toLowerCase() !== String(to_email || '').trim().toLowerCase()) return json({ error: 'Result emails go to the team leader only.' }, 400);
      }
      const _n = (type === 'bulk_email' || type === 'bulk_csv') ? (data?.recipients || []).length : 1;
      await sbs.from('admin_activity_log').insert({ actor_email: em, table_name: 'emails', operation: 'SEND', row_key: type, old_data: null, new_data: { type, to: (type === 'bulk_email' || type === 'bulk_csv') ? `${_n} recipients` : to_email, team_id: data?.team_id ?? null, subject: data?.subject ?? null } });
    }
    // Neutralise HTML injection in every caller-supplied value (bulk_email body is staff-authored HTML).
    if (data && typeof data === 'object' && type !== 'bulk_email' && type !== 'bulk_csv') {
      for (const k of Object.keys(data)) {
        if (/(_url|^url|qr|link)$/i.test(k) && typeof data[k] === 'string' && /^(https?:|data:image\/)/i.test(data[k])) { data[k] = escHtml(data[k]); continue; }
        data[k] = escDeep(data[k]);
      }
    }
    // Public email types: the recipient must be bound to a stored record, never chosen freely.
    const PUBLIC_BOUND = new Set(['team_finder_post', 'team_finder_request', 'team_finder_accepted', 'team_finder_rejected', 'submission_confirmation']);
    if (!STAFF_TYPES.has(type) && !['payment_review','registration_received','send_otp','verify_otp','team_leader_otp','verify_team_leader_otp','team_finder_resend','member_status_otp','member_status_verify','member_status_refresh','member_status_lookup','member_change_confirm','food_coupons_send'].includes(type)) {
      if (!PUBLIC_BOUND.has(type)) return json({ error: 'Not found' }, 404);
      const sbp = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!);
      const rcpt = String(to_email || '').trim().toLowerCase();
      if (!rcpt) return json({ error: 'Not found' }, 404);
      let ok = false;
      const since = new Date(Date.now() - 30 * 60 * 1000).toISOString();
      if (type === 'team_finder_post') {
        const { data: r } = await sbp.from('team_finder_posts').select('id').ilike('email', rcpt).gte('created_at', since).limit(1);
        ok = !!(r ?? []).length;
      } else if (type === 'team_finder_request') {
        // Only notify about a request that really exists for this owner; email content comes from the stored row.
        const { data: posts } = await sbp.from('team_finder_posts').select('id').ilike('email', rcpt);
        const ids = (posts ?? []).map((p: any) => p.id);
        const reqEmail = String(body?.data?.requester_email || '').trim();
        if (ids.length && reqEmail) {
          const { data: rq } = await sbp.from('team_finder_requests').select('requester_name, requester_email, requester_skills, message')
            .in('post_id', ids).ilike('requester_email', reqEmail).gte('created_at', since).order('created_at', { ascending: false }).limit(1).maybeSingle();
          if (rq) {
            ok = true;
            for (const k of Object.keys(data)) delete data[k];
            Object.assign(data, escDeep({ requester_name: rq.requester_name, requester_email: rq.requester_email, requester_skills: rq.requester_skills || [], message: rq.message || '' }));
          }
        }
      } else if (type === 'team_finder_accepted' || type === 'team_finder_rejected') {
        const { data: r } = await sbp.from('team_finder_requests').select('id').ilike('requester_email', rcpt).gte('responded_at', since).limit(1);
        ok = !!(r ?? []).length;
      } else if (type === 'submission_confirmation') {
        const tid = String(body?.data?.team_id || '').trim().toUpperCase();
        const { data: t } = await sbp.from('teams').select('leader_email').eq('team_id', tid).maybeSingle();
        ok = !!t && String(t.leader_email || '').trim().toLowerCase() === rcpt;
      }
      if (!ok) return json({ error: 'Not found' }, 404);
    }

    if (type === 'team_finder_resend') {
      const sbt = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!);
      const em = String(data?.email ?? '').trim().toLowerCase();
      const { data: post } = await sbt.from('team_finder_posts').select('full_name, email, owner_access_code').ilike('email', em).limit(1).maybeSingle();
      // Same response either way so emails can't be enumerated.
      if (post?.owner_access_code) {
        try { await dispatch(post.email, 'Your Team Finder access code', buildEmailHtml('team_finder_post', { name: post.full_name, access_code: post.owner_access_code })!, undefined, 'team_finder_post'); } catch (_) { /* logged below */ }
      }
      return json({ success: true });
    }

    if (type === 'send_otp') {
      const email = String(data.email ?? '').trim().toLowerCase();
      if (!email) return json({ error: 'Email is required' }, 400);
      const sb = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!);

      const gate = await checkPortalAccess(sb, email, body.portal);
      if (!gate.allowed) return json({ error: gate.reason }, 404);

      const wait = await resendWait(sb, email);
      if (wait) return json(otpCooldown(wait));
      { const since = new Date(Date.now() - 10 * 60 * 1000).toISOString();
        const { count } = await sb.from('otp_codes').select('id', { count: 'exact', head: true }).eq('email', email).gte('created_at', since);
        if ((count ?? 0) >= 4) return json({ error: 'Too many code requests. Please wait 10 minutes and try again.' }, 429); }
      const otp = String(100000 + (crypto.getRandomValues(new Uint32Array(1))[0] % 900000));
      const expiresAt = otpExpiresAt();
      const { error: insertErr } = await sb.from('otp_codes').insert({ email, otp, expires_at: expiresAt });
      if (insertErr) throw insertErr;
      try {
        await dispatch(email, 'Your AARAMBHATHON Login Code', buildOtpHtml(otp), undefined, 'send_otp');
      } catch (e) {
        await logAudit('send_otp', email, 'OTP', 'failed', JSON.stringify(errBody(e)), {});
        return json({ error: 'Failed to send OTP', details: errBody(e) }, 500);
      }
      await logAudit('send_otp', email, 'OTP', 'sent', null, {});
      return json({ success: true, expires_at: expiresAt, resend_after: 120 });
    }

    if (type === 'verify_otp') {
      const email = String(data?.email ?? '').trim().toLowerCase();
      const otp = String(data?.otp ?? '').trim();
      const sb = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!);

      const gate = await checkPortalAccess(sb, email, body.portal);
      if (!gate.allowed) return json({ error: gate.reason }, 404);

      const { data: otpRecord } = await sb.from('otp_codes').select('*').eq('email', email).eq('otp', otp).eq('used', false).gte('expires_at', new Date().toISOString()).order('created_at', { ascending: false }).limit(1).maybeSingle();
      if (!otpRecord) { await sb.from('otp_codes').update({ used: true }).eq('email', email).eq('used', false); return json({ error: 'Invalid or expired OTP — request a new code' }, 400); }
      await sb.from('otp_codes').update({ used: true }).eq('id', otpRecord.id);
      const { data: existingUsers } = await sb.auth.admin.listUsers();
      let user = existingUsers?.users?.find((u: any) => u.email?.toLowerCase() === email);
      if (!user) {
        const { data: newUser, error: createErr } = await sb.auth.admin.createUser({ email, password: crypto.randomUUID(), email_confirm: true });
        if (createErr) throw createErr;
        user = newUser.user;
      }
      // Keep broadcast staff scoped to the broadcast portal. Older portals rely
      // on the legacy admin role, so preserve that behavior everywhere else.
      if (!body.portal || body.portal === 'coordinator') {
        await sb.from('user_roles').upsert({ user_id: user!.id, role: 'admin' }, { onConflict: 'user_id,role' });
        const { data: roleData } = await sb.from('user_roles').select('role').eq('user_id', user!.id).eq('role', 'admin').maybeSingle();
        if (!roleData) return json({ error: 'Not found' }, 404);
      }
      const { data: sessionData, error: sessionErr } = await sb.auth.admin.generateLink({ type: 'magiclink', email });
      if (sessionErr) throw sessionErr;
      return json({
        success: true,
        token_hash: sessionData.properties?.hashed_token,
        hashed_token: sessionData.properties?.hashed_token,
        action_link: sessionData.properties?.action_link,
      });
    }

    // PPT/PDF submission gate: the code goes to the team leader's email on
    // record — no portal membership required, the team lookup IS the check.
    if (type === 'team_leader_otp') {
      const teamId = String(data?.team_id ?? '').trim().toUpperCase();
      if (!teamId) return json({ error: 'Team ID is required' }, 400);
      const sb = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!);
      const { data: team } = await sb.from('teams').select('leader_email').eq('team_id', teamId).maybeSingle();
      const leaderEmail = String(team?.leader_email ?? '').trim().toLowerCase();
      if (!leaderEmail) return json({ error: 'No team leader email on record — contact the coordinator' }, 404);

      const wait = await resendWait(sb, leaderEmail);
      if (wait) return json(otpCooldown(wait));
      { const since = new Date(Date.now() - 10 * 60 * 1000).toISOString();
        const { count } = await sb.from('otp_codes').select('id', { count: 'exact', head: true }).eq('email', leaderEmail).gte('created_at', since);
        if ((count ?? 0) >= 4) return json({ error: 'Too many code requests. Please wait 10 minutes and try again.' }, 429); }
      const otp = String(100000 + (crypto.getRandomValues(new Uint32Array(1))[0] % 900000));
      const expiresAt = otpExpiresAt();
      const { error: insertErr } = await sb.from('otp_codes').insert({ email: leaderEmail, otp, expires_at: expiresAt });
      if (insertErr) throw insertErr;
      const subj = 'Your Submission Verification Code';
      try {
        await dispatch(leaderEmail, subj, buildOtpHtml(otp), undefined, 'team_leader_otp');
      } catch (e) {
        await logAudit('team_leader_otp', leaderEmail, subj, 'failed', JSON.stringify(errBody(e)), { team_id: teamId });
        return json({ error: 'Failed to send code', details: errBody(e) }, 500);
      }
      await logAudit('team_leader_otp', leaderEmail, subj, 'sent', null, { team_id: teamId });
      const masked = leaderEmail.replace(/^(.{2}).+(@.+)$/, '$1•••$2');
      return json({ success: true, email_masked: masked, expires_at: expiresAt, resend_after: 120 });
    }

    // Team Status: open lookup by personal ID (no code needed).
    if (type === 'member_status_lookup') {
      const memberId = String(data?.member_id ?? '').trim().toUpperCase().slice(0, 40);
      if (!/^[A-Z0-9-]{4,40}$/.test(memberId)) return json({ error: 'Enter a valid personal ID' }, 400);
      const pass = String(data?.passcode ?? '').trim();
      if (!pass) return json({ error: 'Enter your team passcode' }, 400);
      const sb = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!);
      const { data: mem } = await sb.from('member_credentials').select('team_id').ilike('member_id', memberId).maybeSingle();
      const { data: tm } = mem ? await sb.from('teams').select('passcode').eq('team_id', mem.team_id).maybeSingle() : { data: null };
      if (!tm || String(tm.passcode ?? '').trim() !== pass) return json({ error: 'Wrong personal ID or team passcode' }, 401);
      const { data: st } = await sb.rpc('member_team_status', { _member_id: memberId });
      if (!st || (st as any).found === false) return json({ error: 'No member found with that ID' }, 404);
      return json({ success: true, status: st });
    }

    // Team update portal: email each outgoing member a private link to confirm leaving.
    // Recipients come only from the stored request, verified by Team ID + password.
    if (type === 'member_change_confirm' || type === 'member_change_confirm_resend') {
      const sb = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!);
      let q = sb.from('member_change_confirmations').select('id, request_id, team_id, outgoing_name, outgoing_email, incoming_name, token, status').eq('status', 'pending');
      let actor = '';
      if (type === 'member_change_confirm') {
        const teamId = String(data?.team_id ?? '').trim().toUpperCase();
        const passcode = String(data?.passcode ?? '').trim();
        const requestId = String(data?.request_id ?? '').trim();
        if (!teamId || !passcode || !/^[0-9a-f-]{36}$/i.test(requestId)) return json({ error: 'Some details are missing. Please reload the page and try again.' }, 400);
        const { data: tm } = await sb.from('teams').select('passcode, leader_email').eq('team_id', teamId).maybeSingle();
        if (!tm || String(tm.passcode ?? '').trim() !== passcode) return json({ error: 'Wrong Team ID or passcode' }, 400);
        q = q.eq('request_id', requestId).eq('team_id', teamId);
        actor = `leader:${tm.leader_email || teamId}`;
      } else {
        const cid = String(data?.confirmation_id ?? '').trim();
        const rid = String(data?.request_id ?? '').trim();
        if (/^[0-9a-f-]{36}$/i.test(cid)) q = q.eq('id', cid);
        else if (/^[0-9a-f-]{36}$/i.test(rid)) q = q.eq('request_id', rid);
        else return json({ error: 'Choose which member to email' }, 400);
        actor = 'staff';
      }
      const { data: rows, error: rowsErr } = await q;
      if (rowsErr) return json({ error: 'Could not load the pending confirmations. Please try again.' }, 500);
      if (!(rows ?? []).length) return json({ error: 'No member is waiting to confirm on this request — it may already be answered.' }, 404);
      const teamIds = [...new Set((rows ?? []).map((r: any) => r.team_id))];
      const { data: teamRows } = await sb.from('teams').select('team_id, team_name').in('team_id', teamIds);
      const names = Object.fromEntries((teamRows ?? []).map((t: any) => [t.team_id, t.team_name]));
      let sent = 0; const failed: string[] = []; const reasons: string[] = [];
      for (const c of rows ?? []) {
        const to = String(c.outgoing_email ?? '').trim();
        if (!to) { failed.push(c.outgoing_name); reasons.push(`${c.outgoing_name}: no email on record`); continue; }
        const removal = /^\(removed/.test(String(c.incoming_name));
        const teamName = names[c.team_id] || c.team_id;
        const tn = escHtml(teamName);
        const html = buildBulkEmailHtml({
          eyebrow: 'Team change request', heading: 'Please confirm you are leaving', recipient_name: escHtml(c.outgoing_name),
          content: `<p style="margin:0 0 14px;">The leader of <b style="color:#ffffff;">${tn}</b> (${c.team_id}) has asked to ${removal ? 'remove you from the team' : `replace you with <b style="color:#ffffff;">${escHtml(c.incoming_name)}</b>`}.</p><p style="margin:0;">Nothing changes until you respond. Use the button below to accept or refuse.</p>`,
          cta_url: `https://aarambhathon.in/member-confirm?token=${encodeURIComponent(c.token)}`, cta_label: 'Review and respond',
          note: 'If you did not expect this, choose "I do not agree" and the request will be stopped.',
        });
        const subject = `Confirm you are leaving ${teamName} — AARAMBHATHON`;
        try {
          await dispatch(to, subject, html, `member-confirm-${c.id}-${Date.now()}`, 'member_change_confirm');
          await logAudit('member_change_confirm', to, subject, 'sent', null, { team_id: c.team_id, request_id: c.request_id, by: actor });
          sent++;
        } catch (e) {
          const msg = (e as any)?.message || 'send failed';
          await logAudit('member_change_confirm', to, subject, 'failed', String(msg).slice(0, 500), { team_id: c.team_id, request_id: c.request_id, by: actor });
          failed.push(c.outgoing_name); reasons.push(`${c.outgoing_name}: ${/rate|429/i.test(msg) ? 'hourly email limit reached, try again later' : 'email service refused the message'}`);
        }
      }
      if (type === 'member_change_confirm') {
        await sb.from('admin_activity_log').insert({ actor_email: actor, table_name: 'emails', operation: 'SEND', row_key: 'member_change_confirm', old_data: null, new_data: { team_id: rows![0].team_id, sent, failed } });
      }
      if (!sent && failed.length) return json({ error: `No email could be sent. ${reasons.join('; ')}`, sent, failed }, 502);
      return json({ success: true, sent, failed, reasons });
    }

    // Team Status sign-in: personal AARAMBHATHON ID + OTP sent to that member's own email.
    if (type === 'member_status_otp' || type === 'member_status_verify' || type === 'member_status_refresh') {
      const memberId = String(data?.member_id ?? '').trim().toUpperCase().slice(0, 40);
      if (!/^[A-Z0-9-]{4,40}$/.test(memberId)) return json({ error: 'Enter a valid personal ID' }, 400);
      const sb = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!);
      const { data: mem } = await sb.from('member_credentials').select('member_id, member_email').ilike('member_id', memberId).maybeSingle();
      const memEmail = String(mem?.member_email ?? '').trim().toLowerCase();
      const sessKey = `status:${memberId}`;
      if (type === 'member_status_otp') {
        if (!mem || !memEmail) return json({ error: 'No member found with that ID, or no email on record' }, 404);
        const wait = await resendWait(sb, memEmail);
        if (wait) return json(otpCooldown(wait));
        const since = new Date(Date.now() - 10 * 60 * 1000).toISOString();
        const { count } = await sb.from('otp_codes').select('id', { count: 'exact', head: true }).eq('email', memEmail).gte('created_at', since);
        if ((count ?? 0) >= 4) return json({ error: 'Too many code requests. Please wait 10 minutes and try again.' }, 429);
        const otp = String(100000 + (crypto.getRandomValues(new Uint32Array(1))[0] % 900000));
        const expiresAt = otpExpiresAt();
        const { error: insertError } = await sb.from('otp_codes').insert({ email: memEmail, otp, expires_at: expiresAt });
        if (insertError) throw insertError;
        try { await dispatch(memEmail, 'Your Team Status Code', buildOtpHtml(otp), undefined, 'send_otp'); }
        catch (e) { return json({ error: 'Failed to send code', details: errBody(e) }, 500); }
        return json({ success: true, email_masked: memEmail.replace(/^(.{2}).+(@.+)$/, '$1•••$2'), expires_at: expiresAt, resend_after: 120 });
      }
      if (!mem) return json({ error: 'Not found' }, 404);
      if (type === 'member_status_verify') {
        const otp = String(data?.otp ?? '').trim();
        const { data: row } = await sb.from('otp_codes').select('id').eq('email', memEmail).eq('otp', otp).eq('used', false)
          .gte('expires_at', new Date().toISOString()).order('created_at', { ascending: false }).limit(1).maybeSingle();
        if (!row) return json({ error: 'Invalid or expired code' }, 400);
        await sb.from('otp_codes').update({ used: true }).eq('id', row.id);
        const token = (crypto.randomUUID() + crypto.randomUUID()).replace(/-/g, '');
        await sb.from('otp_codes').insert({ email: sessKey, otp: token, expires_at: new Date(Date.now() + 12 * 3600 * 1000).toISOString() });
        const { data: st } = await sb.rpc('member_team_status', { _member_id: memberId });
        return json({ success: true, token, status: st });
      }
      const token = String(data?.token ?? '');
      if (token.length < 32) return json({ error: 'Session expired' }, 401);
      const { data: s } = await sb.from('otp_codes').select('id').eq('email', sessKey).eq('otp', token).eq('used', false).gte('expires_at', new Date().toISOString()).maybeSingle();
      if (!s) return json({ error: 'Session expired — sign in again' }, 401);
      const { data: st } = await sb.rpc('member_team_status', { _member_id: memberId });
      return json({ success: true, status: st });
    }

    // Team update portal: verify Team ID + password + the leader's OTP, then
    // hand back the roster so the leader can edit it.
    if (type === 'verify_team_leader_otp') {
      const teamId = String(data?.team_id ?? '').trim().toUpperCase();
      const passcode = String(data?.passcode ?? '').trim();
      const otp = String(data?.otp ?? '').trim();
      if (!teamId || !passcode || !otp) return json({ error: 'Team ID, password and code are required' }, 400);
      const sb = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!);

      const { data: team } = await sb.from('teams')
        .select('team_id, team_name, team_leader, leader_email, leader_roll, passcode, member_details, team_logo_url')
        .eq('team_id', teamId).maybeSingle();
      if (!team || String(team.passcode ?? '').trim() !== passcode) {
        return json({ error: 'Invalid Team ID or Password' }, 400);
      }
      const leaderEmail = String(team.leader_email ?? '').trim().toLowerCase();
      if (!leaderEmail) return json({ error: 'No team leader email on record — contact the coordinator' }, 404);

      const { data: otpRow } = await sb.from('otp_codes').select('*')
        .eq('email', leaderEmail).eq('otp', otp).eq('used', false)
        .gte('expires_at', new Date().toISOString())
        .order('created_at', { ascending: false }).limit(1).maybeSingle();
      if (!otpRow) return json({ error: 'Invalid or expired code' }, 400);
      await sb.from('otp_codes').update({ used: true }).eq('id', otpRow.id);

      const { data: members } = await sb.from('member_credentials')
        .select('member_id, member_name, member_email, member_roll, member_photo_url, member_index')
        .eq('team_id', teamId).order('member_index');

      return json({
        success: true,
        team: {
          team_id: team.team_id,
          team_name: team.team_name,
          team_leader: team.team_leader,
          leader_email: leaderEmail,
          leader_roll: team.leader_roll,
          team_logo_url: team.team_logo_url,
          member_details: team.member_details ?? [],
        },
        members: members ?? [],
      });
    }



    if (type === 'registration_received') {
      {
        const sbr = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!);
        const { data: tr } = await sbr.from('teams').select('leader_email').eq('team_id', String(data?.team_id || '').toUpperCase()).maybeSingle();
        if (!tr || String(tr.leader_email || '').trim().toLowerCase() !== String(to_email || '').trim().toLowerCase()) return json({ error: 'Not found' }, 404);
      }
      const subj = `Registration received — ${data.team_name} (${data.team_id})`;
      try {
        const res = await dispatch(to_email, subj, buildRegistrationReceivedHtml(data), data.team_id ? `regrec-${data.team_id}` : undefined);
        await logAudit('registration_received', to_email, subj, 'sent', null, { team_id: data.team_id, messageId: res.message_id });
        return json({ success: true });
      } catch (e) {
        await logAudit('registration_received', to_email, subj, 'failed', JSON.stringify(errBody(e)), { team_id: data.team_id });
        return json({ error: 'Failed to send', details: errBody(e) }, 500);
      }
    }

    if (type === 'food_coupons_send') {
      const requested = Array.isArray(data?.member_ids) ? data.member_ids : [];
      if (requested.length !== 1) return json({ error: 'Food coupons are sent individually to scanned-in participants only.' }, 400);
      const notice = await fetch(`${Deno.env.get('SUPABASE_URL')}/functions/v1/food-coupon-notice`, { method: 'POST', headers: { Authorization: req.headers.get('Authorization') || '', 'Content-Type': 'application/json' }, body: JSON.stringify({ member_id: requested[0], meal: data?.meal, resend: data?.resend === true, event_id: crypto.randomUUID() }) });
      return new Response(await notice.text(), { status: notice.status, headers: { ...corsHeaders, 'Content-Type': 'application/json' } });
    }

    if (type === 'payment_review') {
      const url = Deno.env.get('SUPABASE_URL')!;
      const sb = createClient(url, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!);
      const token = (req.headers.get('Authorization') || '').replace(/^Bearer\s+/i, '');
      const { data: u } = await sb.auth.getUser(token);
      if (!u?.user) return json({ error: 'Not found' }, 404);
      const { data: role } = await sb.from('user_roles').select('role').eq('user_id', u.user.id).eq('role', 'admin').maybeSingle();
      if (!role) return json({ error: 'Not found' }, 404);
      const teamId = String(data?.team_id || '').trim();
      const approve = data?.approve === true;
      const note = data?.note ? String(data.note).slice(0, 500) : null;
      const { data: team } = await sb.from('teams').select('*').eq('team_id', teamId).maybeSingle();
      if (!team) return json({ error: 'Team not found' }, 404);
      if (data?.members_only === true) {
        if (team.payment_status !== 'approved') return json({ error: 'Approve the payment first' }, 400);
        const { data: creds } = await sb.from('member_credentials').select('member_id, member_name, member_email, member_index').eq('team_id', teamId).order('member_index');
        const subj = `Registration Confirmed — ${team.team_name} (${teamId})`;
        const lead = String(team.leader_email || '').trim().toLowerCase();
        let sent = 0, failed = 0;
        for (const c of (creds || []) as any[]) {
          const me = String(c.member_email || '').trim().toLowerCase();
          if (!me || me === lead) continue;
          const p = escDeep({ team_id: teamId, team_name: team.team_name, team_leader: team.team_leader, members: [], member_ids: [], my_id: c.member_id, greet_name: c.member_name, transaction_id: team.payment_transaction_id, amount: 500, password: null, receipt_no: team.receipt_no, receipt_url: `https://${SITE}/receipt/${team.receipt_token}`, note: null });
          try { await dispatch(me, subj, buildPaymentApprovedHtml(p), `pay-ok-m-${c.member_id}-${Date.now()}`); sent++; await logAudit('payment_approved', me, subj, 'sent', null, { team_id: teamId, member_id: c.member_id, manual: true }); }
          catch (e) { failed++; await logAudit('payment_approved', me, subj, 'failed', JSON.stringify(errBody(e)), { team_id: teamId, manual: true }); }
        }
        await sb.from('admin_activity_log').insert({ actor_email: u.user.email, table_name: 'payments', operation: 'NOTIFY_MEMBERS', row_key: teamId, old_data: null, new_data: { sent, failed } });
        return json({ success: true, sent, failed });
      }
      const patch: any = { payment_status: approve ? 'approved' : 'rejected', payment_reviewed_at: new Date().toISOString(), payment_reviewed_by: u.user.email, payment_note: note };
      if (approve) {
        patch.receipt_token = team.receipt_token || (crypto.randomUUID() + crypto.randomUUID()).replace(/-/g, '').slice(0, 32);
        patch.receipt_no = team.receipt_no || `AAR26-${teamId.replace(/[^A-Za-z0-9]/g, '').slice(-6).toUpperCase()}-${Math.floor(1000 + Math.random() * 9000)}`;
      }
      const { error: upErr } = await sb.from('teams').update(patch).eq('team_id', teamId);
      if (upErr) return json({ error: upErr.message }, 500);
      await sb.from('admin_activity_log').insert({ actor_email: u.user.email, table_name: 'payments', operation: approve ? 'APPROVE' : 'REJECT', row_key: teamId, old_data: { payment_status: team.payment_status, payment_note: team.payment_note }, new_data: { payment_status: patch.payment_status, payment_note: note, receipt_no: patch.receipt_no || null } });
      const email = team.leader_email;
      let emailed = false, emailError: string | null = null;
      if (email) {
        const members = (team.team_members || []) as string[];
        const { data: creds } = await sb.from('member_credentials').select('member_id, member_name, member_email, member_index').eq('team_id', teamId).order('member_index');
        const member_ids = (creds || []).map((c: any) => ({ name: c.member_name, id: c.member_id }));
        const leaderCred = (creds || [])[0];
        const payload = escDeep({ team_id: teamId, team_name: team.team_name, team_leader: team.team_leader, members, member_ids, my_id: leaderCred?.member_id, transaction_id: team.payment_transaction_id, amount: 500, password: team.passcode, receipt_no: patch.receipt_no, receipt_url: `https://${SITE}/receipt/${patch.receipt_token}`, note });
        const subj = approve ? `Registration Confirmed — ${team.team_name} (${teamId})` : `Payment not confirmed — ${team.team_name} (${teamId})`;
        try {
          await dispatch(email, subj, approve ? buildPaymentApprovedHtml(payload) : buildPaymentRejectedHtml(payload), `pay-${approve ? 'ok' : 'no'}-${teamId}-${Date.now()}`);
          emailed = true;
          await logAudit(approve ? 'payment_approved' : 'payment_rejected', email, subj, 'sent', null, { team_id: teamId });
        } catch (e) {
          emailError = errBody(e).message || 'Email failed';
          await logAudit(approve ? 'payment_approved' : 'payment_rejected', email, subj, 'failed', JSON.stringify(errBody(e)), { team_id: teamId });
        }
        // Leader-only by default; other members are emailed only when the coordinator explicitly opts in.
        if (approve && data?.notify_members === true) {
          for (const c of (creds || []) as any[]) {
            const me = String(c.member_email || '').trim().toLowerCase();
            if (!me || me === String(email).trim().toLowerCase()) continue;
            const p = { ...payload, password: null, member_ids: [], members: [], ...escDeep({ my_id: c.member_id, greet_name: c.member_name }) };
            try { await dispatch(me, subj, buildPaymentApprovedHtml(p), `pay-ok-${c.member_id}-${Date.now()}`); await logAudit('payment_approved', me, subj, 'sent', null, { team_id: teamId, member_id: c.member_id }); }
            catch (e) { await logAudit('payment_approved', me, subj, 'failed', JSON.stringify(errBody(e)), { team_id: teamId }); }
          }
        }
      }
      return json({ success: true, status: patch.payment_status, receipt_token: patch.receipt_token || null, emailed, emailError });
    }

    if (type === 'registration_confirmation') {
      const subj = `Registration Confirmed — ${data.team_name} (${data.team_id})`;
      try {
        const res = await dispatch(to_email, subj, buildRegistrationHtml(data), data.team_id ? `reg-${data.team_id}` : undefined);
        await logAudit('registration_confirmation', to_email, subj, 'sent', null, { team_id: data.team_id, messageId: res.message_id });
        return json({ success: true, messageId: res.message_id });
      } catch (e) {
        await logAudit('registration_confirmation', to_email, subj, 'failed', JSON.stringify(errBody(e)), data);
        return json({ error: 'Failed to send', details: errBody(e) }, 500);
      }
    }

    if (type === 'bulk_csv') {
      const local = String(data?.sender || 'updates').toLowerCase();
      if (!BULK_SENDERS[local]) return json({ error: 'Invalid sender' }, 400);
      const senderName = String(data?.sender_name || `AARAMBHATHON ${BULK_SENDERS[local]}`).replace(/[<>"\r\n]/g, '').slice(0, 60);
      const subject = String(data?.subject || '').replace(/[\r\n]/g, ' ').slice(0, 200);
      if (!subject || !data?.content) return json({ error: 'Subject and message are required' }, 400);
      const list = (Array.isArray(data?.recipients) ? data.recipients : []).slice(0, 100)
        .map((r: any) => ({ email: String(r?.email || '').trim().toLowerCase(), name: String(r?.name || '').slice(0, 100) }))
        .filter((r: any) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(r.email) && r.email.length < 255);
      const from = `"${senderName}" <${local}@aarambhathon.in>`;
      const results: any[] = [];
      for (const r of list) {
        try {
          await dispatch(r.email, subject, buildCsvBulkHtml(data, r.name), `bulk-csv-${local}-${r.email}-${subject.length}-${Date.now()}`, undefined, from);
          await logAudit('bulk_csv', r.email, subject, 'sent', null, { sender: local });
          results.push({ email: r.email, success: true });
        } catch (e) {
          await logAudit('bulk_csv', r.email, subject, 'failed', errBody(e).message, { sender: local });
          results.push({ email: r.email, success: false, error: errBody(e).message });
        }
      }
      return json({ success: true, results });
    }

    if (type === 'bulk_email') {
      const recipients = data.recipients || [];
      const subject = data.subject || 'AARAMBHATHON Update';
      const results: any[] = [];
      for (const recipient of recipients) {
        try {
          const res = await dispatch(recipient.email, subject, buildBulkEmailHtml({ ...data, recipient_name: recipient.name }), undefined, 'bulk_email');
          await logAudit('bulk_email', recipient.email, subject, res.success === false ? 'failed' : 'sent', null, {});
          results.push({ email: recipient.email, success: true, messageId: res.message_id });
        } catch (e) {
          await logAudit('bulk_email', recipient.email, subject, 'failed', JSON.stringify(errBody(e)), {});
          results.push({ email: recipient.email, success: false, error: errBody(e).message });
        }
      }
      return json({ success: true, results });
    }

    const htmlContent = buildEmailHtml(type, data || {});
    if (!htmlContent) return json({ error: 'Invalid email type' }, 400);

    const subjectMap: Record<string, string> = {
      attendance_qr: `Check-in details for team ${data?.team_id} — AARAMBHATHON`,
      member_attendance_qr: `${data?.member_name ? data.member_name + ', y' : 'Y'}our check-in code for AARAMBHATHON (${data?.member_id})`,
      certificate_credentials: `Your Certificate — ${data?.team_name}`,
      refreshment_order: `Refreshment Order Confirmation — ₹${data?.total_amount}`,
      team_finder_post: `Your Team Finder access code`,
      team_finder_request: `New match request from ${data?.requester_name || 'a builder'}`,
      team_finder_accepted: `Your Team Finder request was accepted`,
      team_finder_rejected: `Update on your Team Finder request`,
      submission_confirmation: `Submission received — ${data?.team_name} (${data?.team_id})`,
      submission_reminder: `Reminder: presentation pending — ${data?.team_name} (${data?.team_id})`,
      team_result: `Your AARAMBHATHON 2.0 ${data?.round_label || (data?.round ? `Round ${data.round}` : 'result')} — ${data?.team_name} (${data?.team_id})`,
      contact_reply: data?.subject || `Re: your message to AARAMBHATHON`,

    };
    const subj = subjectMap[type] || 'AARAMBHATHON Update';

    try {
      const res = await dispatch(to_email, subj, htmlContent, data?.idempotency_key, type);
      await logAudit(type, to_email, subj, 'sent', null, { team_id: data?.team_id, messageId: res.message_id });
      return json({ success: true, messageId: res.message_id });
    } catch (e) {
      await logAudit(type, to_email, subj, 'failed', JSON.stringify(errBody(e)), data);
      return json({ error: 'Failed to send', details: errBody(e) }, 500);
    }
  } catch (error: any) {
    console.error('Error:', error);
    return new Response(JSON.stringify({ error: 'Something went wrong. Please retry.' }), { status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' } });
  }
});
