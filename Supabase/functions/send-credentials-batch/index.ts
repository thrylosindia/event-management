// Bulk-email participant certificate credentials.
// Requires an admin OTP (sent via the `send-email` function, type=send_otp) to
// be verified in the same request — this prevents accidental mass sends.
// Each member receives ONLY their download credentials (unique ID + personal
// passcode + verification link). The certificate itself is never attached.
import { corsHeaders } from 'npm:@supabase/supabase-js@2/cors';
import { createClient } from 'npm:@supabase/supabase-js@2';
import { sendLovableEmail, EmailAPIError } from 'npm:@lovable.dev/email-js@0.1.0';

const SUPABASE_URL = Deno.env.get('SUPABASE_URL')!;
const SERVICE_ROLE_KEY = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!;
const LOVABLE_API_KEY = Deno.env.get('LOVABLE_API_KEY')!;
const SENDER_DOMAIN = 'notify.aarambhathon.in';
const FROM = 'AARAMBHATHON Certificates <certificates@aarambhathon.in>';
const LOGO_URL = 'https://github.com/user-attachments/assets/efc631bf-5861-4c4a-95a4-67b91dc67375';
const SITE = 'https://aarambhathon.in';
const FONT = "-apple-system,BlinkMacSystemFont,'Segoe UI',Helvetica,Arial,sans-serif";

function toText(html: string) {
  return html.replace(/<[^>]+>/g, ' ').replace(/&nbsp;/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 4000);
}

const _e = (v: unknown) => String(v ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]!));
function buildCardHtml(raw: {
  name: string; memberId: string; teamName: string; teamId: string; passcode: string;
}) {
  const data = { name: _e(raw.name), memberId: _e(raw.memberId), teamName: _e(raw.teamName), teamId: _e(raw.teamId), passcode: _e(raw.passcode) };
  const downloadLink = `${SITE}/certificate?member_id=${encodeURIComponent(raw.memberId)}&passcode=${encodeURIComponent(raw.passcode)}`;
  const verifyLink = `${SITE}/verify?id=${encodeURIComponent(raw.memberId)}`;
  const row = (label: string, value: string, border = false) => `<div style="${border ? 'border-top:1px solid #2e2e2e;margin-top:18px;padding-top:18px;' : ''}">
      <div style="font-family:${FONT};font-size:11px;letter-spacing:2.5px;color:#9a9a9a;text-transform:uppercase;">${label}</div>
      <div style="font-family:${FONT};font-size:20px;font-weight:700;color:#ffffff;margin-top:6px;letter-spacing:1px;">${value}</div>
    </div>`;
  return `<!DOCTYPE html><html lang="en"><head><meta charset="UTF-8"><meta name="viewport" content="width=device-width,initial-scale=1"></head>
<body style="margin:0;padding:0;background:#000000;">
<table width="100%" cellpadding="0" cellspacing="0" role="presentation" bgcolor="#000000"><tr><td align="center" style="padding:32px 12px;">
<table width="620" cellpadding="0" cellspacing="0" role="presentation" style="max-width:620px;width:100%;">
  <tr><td align="center" style="padding:20px 24px 0;">
    <img src="${LOGO_URL}" width="96" alt="AARAMBHATHON" style="display:block;border:0;width:96px;height:auto;margin:0 auto 14px;" />
    <div style="font-family:${FONT};font-size:32px;font-weight:800;letter-spacing:7px;color:#ffffff;">AARAMBHATHON</div>
    <div style="font-family:${FONT};font-size:15px;color:#c9c9c9;letter-spacing:1px;margin-top:8px;">aarambhathon.in</div>
    <div style="border-top:1px solid #2e2e2e;margin:24px 0 6px;"></div>
  </td></tr>
  <tr><td style="padding:18px 26px 8px;">
    <div style="font-family:${FONT};font-size:12px;letter-spacing:3px;color:#c9c9c9;text-transform:uppercase;">Certificate credentials</div>
    <h1 style="font-family:${FONT};font-size:34px;line-height:1.2;font-weight:800;color:#ffffff;margin:14px 0 16px;">Hi ${data.name}!</h1>
    <p style="font-family:${FONT};font-size:16px;line-height:1.7;color:#d7d7d7;margin:0 0 22px;">Your AARAMBHATHON 2.0 participation certificate is ready. Use the credentials below to download it any time.</p>
  </td></tr>
  <tr><td style="padding:0 26px;">
    <table width="100%" cellpadding="0" cellspacing="0" role="presentation" style="border:1px solid #2e2e2e;border-radius:18px;background:#050505;margin:0 0 18px;"><tr><td style="padding:22px 24px;">
      ${row('Team', `${data.teamName} · ${data.teamId}`)}
      ${row('Your unique ID', data.memberId, true)}
      ${row('Your passcode', data.passcode, true)}
    </td></tr></table>
    <table cellpadding="0" cellspacing="0" role="presentation" align="center" style="margin:6px auto 14px;"><tr><td style="border-radius:12px;background:#ffffff;">
      <a href="${downloadLink}" style="display:inline-block;padding:15px 34px;font-family:${FONT};font-size:15px;font-weight:700;color:#000000;text-decoration:none;">Download my certificate</a>
    </td></tr></table>
    <div style="text-align:center;"><a href="${verifyLink}" style="font-family:${FONT};font-size:13px;color:#c9c9c9;">Verify this certificate</a></div>
    <table width="100%" cellpadding="0" cellspacing="0" role="presentation" style="border:1px solid #2e2e2e;border-radius:18px;background:#050505;margin:20px 0 0;"><tr><td style="padding:18px 22px;">
      <p style="margin:0;font-family:${FONT};font-size:14px;line-height:1.6;color:#c9c9c9;">Keep these credentials private. You can also scan the QR printed on your certificate to verify it any time.</p>
    </td></tr></table>
  </td></tr>
  <tr><td align="center" style="padding:26px 26px 30px;">
    <div style="border-top:1px solid #2e2e2e;margin:12px 0 22px;"></div>
    <img src="${LOGO_URL}" width="54" alt="" style="display:block;border:0;width:54px;height:auto;margin:0 auto 10px;" />
    <div style="font-family:${FONT};font-size:20px;font-weight:800;letter-spacing:5px;color:#ffffff;">AARAMBHATHON</div>
    <div style="font-family:${FONT};font-size:11px;letter-spacing:3px;color:#bdbdbd;margin-top:10px;">INNOVATE &nbsp;•&nbsp; COLLABORATE &nbsp;•&nbsp; ELEVATE</div>
  </td></tr>
</table></td></tr></table></body></html>`;
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: corsHeaders });
  const json = (b: unknown, status = 200) =>
    new Response(JSON.stringify(b), { status, headers: { ...corsHeaders, 'Content-Type': 'application/json' } });

  try {
    {
      const _tok = (req.headers.get('Authorization') || '').replace(/^Bearer\s+/i, '');
      const _sb = createClient(SUPABASE_URL, SERVICE_ROLE_KEY);
      const { data: _u } = await _sb.auth.getUser(_tok);
      const { data: _r } = _u?.user ? await _sb.from('user_roles').select('role').eq('user_id', _u.user.id).eq('role', 'admin').maybeSingle() : { data: null };
      if (!_r) return new Response(JSON.stringify({ error: 'Not found' }), { status: 404, headers: { ...corsHeaders, 'Content-Type': 'application/json' } });
    }
    const body = await req.json().catch(() => ({}));
    const memberIds: string[] | undefined = body.member_ids;
    const teamIds: string[] | undefined = body.team_ids;
    const adminEmail: string = String(body.admin_email ?? '').trim().toLowerCase();
    const otp: string = String(body.otp ?? '').trim();

    const supabase = createClient(SUPABASE_URL, SERVICE_ROLE_KEY);

    // ---- Admin OTP gate ----
    if (!adminEmail || !otp) return json({ success: false, error: 'admin_email and otp are required' }, 400);
    const { data: otpRow } = await supabase.from('otp_codes').select('*')
      .eq('email', adminEmail).eq('otp', otp).eq('used', false)
      .gte('expires_at', new Date().toISOString())
      .order('created_at', { ascending: false }).limit(1).maybeSingle();
    if (!otpRow) return json({ success: false, error: 'Invalid or expired OTP' }, 401);
    await supabase.from('otp_codes').update({ used: true }).eq('id', otpRow.id);

    let q = supabase.from('member_credentials').select('*').order('team_id').order('member_index');
    if (memberIds?.length) q = q.in('member_id', memberIds);
    else if (teamIds?.length) q = q.in('team_id', teamIds);
    const { data: members, error: mErr } = await q;
    if (mErr) throw mErr;
    if (!members?.length) return json({ success: true, sent: 0, failed: 0, results: [] });

    const teamIdSet = [...new Set(members.map((m: any) => m.team_id))];
    const { data: teams } = await supabase.from('teams').select('team_id, team_name, passcode').in('team_id', teamIdSet);
    const teamMap = new Map((teams ?? []).map((t: any) => [t.team_id, t]));

    let sent = 0, failed = 0;
    const results: any[] = [];

    for (const m of members as any[]) {
      try {
        if (!m.member_email) { failed++; results.push({ member_id: m.member_id, error: 'no email' }); continue; }
        const team = teamMap.get(m.team_id);

        // Certificates are uploaded/assigned manually — never auto-generated.
        // If nothing has been assigned yet, skip this member instead of minting
        // a random certificate for them.
        const certUrl = m.certificate_url;
        if (!certUrl) { failed++; results.push({ member_id: m.member_id, error: 'no certificate assigned' }); continue; }


        const passcode = m.member_passcode || team?.passcode || '';
        const htmlContent = buildCardHtml({
          name: m.member_name, memberId: m.member_id,
          teamName: team?.team_name ?? '', teamId: m.team_id, passcode,
        });

        const idem = `cert-cred-${m.member_id}-${Date.now()}`;
        await sendLovableEmail({
          to: m.member_email,
          from: FROM,
          sender_domain: SENDER_DOMAIN,
          subject: `Your AARAMBHATHON 2.0 certificate credentials — ${m.member_id}`,
          html: htmlContent,
          text: toText(htmlContent),
          purpose: 'transactional',
          idempotency_key: idem,
        }, { apiKey: LOVABLE_API_KEY, idempotencyKey: idem });

        await supabase.from('member_credentials')
          .update({ credentials_emailed_at: new Date().toISOString() })
          .eq('member_id', m.member_id);

        await supabase.from('email_audit').insert({
          template: 'certificate_credentials', recipient: m.member_email,
          subject: `Certificate credentials — ${m.member_id}`, status: 'sent',
          metadata: { member_id: m.member_id, team_id: m.team_id },
        }).then(() => {}, () => {});

        sent++;
        results.push({ member_id: m.member_id, success: true });
      } catch (e) {
        failed++;
        const msg = e instanceof EmailAPIError ? `${e.code ?? e.status}: ${e.message}` : (e as Error).message;
        await supabase.from('email_audit').insert({
          template: 'certificate_credentials', recipient: m.member_email ?? '',
          subject: `Certificate credentials — ${m.member_id}`, status: 'failed', error: msg,
          metadata: { member_id: m.member_id, team_id: m.team_id },
        }).then(() => {}, () => {});
        results.push({ member_id: m.member_id, error: msg });
      }
    }

    return json({ success: true, sent, failed, results });
  } catch (err) {
    return json({ success: false, error: (err as Error).message }, 500);
  }
});
