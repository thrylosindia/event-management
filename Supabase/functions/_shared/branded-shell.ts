// Shared branded email shell — the same dark design used by OTP and
// registration emails, so campaign mail looks identical to app mail.
export const EMAIL_FONT = "-apple-system,BlinkMacSystemFont,'Segoe UI',Helvetica,Arial,sans-serif";
export const EMAIL_LOGO_URL = "https://github.com/user-attachments/assets/efc631bf-5861-4c4a-95a4-67b91dc67375";
export const EMAIL_SITE = "aarambhathon.in";

export const emailCard = (inner: string, pad = "22px 24px") =>
  `<table width="100%" cellpadding="0" cellspacing="0" role="presentation" style="border:1px solid #2e2e2e;border-radius:18px;background:#050505;margin:0 0 18px;"><tr><td style="padding:${pad};">${inner}</td></tr></table>`;

export const emailButton = (href: string, text: string) =>
  `<table cellpadding="0" cellspacing="0" role="presentation" align="center" style="margin:6px auto 20px;"><tr><td style="border-radius:12px;background:#ffffff;">
    <a href="${href}" target="_blank" style="display:inline-block;padding:15px 34px;font-family:${EMAIL_FONT};font-size:15px;font-weight:700;color:#000000;text-decoration:none;letter-spacing:0.5px;">${text}</a>
  </td></tr></table>`;

export function emailShell(opts: { eyebrow: string; heading: string; intro?: string; content: string; note?: string }) {
  return `<!DOCTYPE html><html lang="en"><head><meta charset="UTF-8"><meta name="viewport" content="width=device-width,initial-scale=1"></head>
<body style="margin:0;padding:0;background:#000000;">
<table width="100%" cellpadding="0" cellspacing="0" role="presentation" bgcolor="#000000" style="background:#000000;"><tr><td align="center" style="padding:32px 12px;">
<table width="620" cellpadding="0" cellspacing="0" role="presentation" style="max-width:620px;width:100%;background:#000000;">

  <tr><td align="center" style="padding:20px 24px 0;">
    <img src="${EMAIL_LOGO_URL}" width="78" alt="AARAMBHATHON" style="display:block;border:0;width:78px;height:auto;margin:0 auto 14px;" />
    <div style="font-family:${EMAIL_FONT};font-size:32px;font-weight:800;letter-spacing:7px;color:#ffffff;">AARAMBHATHON</div>
    <div style="font-family:${EMAIL_FONT};font-size:15px;color:#c9c9c9;letter-spacing:1px;margin-top:8px;">${EMAIL_SITE}</div>
    <div style="border-top:1px solid #2e2e2e;margin:24px 0 6px;"></div>
  </td></tr>

  <tr><td style="padding:18px 26px 8px;">
    <div style="font-family:${EMAIL_FONT};font-size:12px;letter-spacing:3px;color:#c9c9c9;text-transform:uppercase;">${opts.eyebrow}</div>
    <h1 style="font-family:${EMAIL_FONT};font-size:34px;line-height:1.2;font-weight:800;color:#ffffff;margin:14px 0 16px;">${opts.heading}</h1>
    ${opts.intro ? `<p style="font-family:${EMAIL_FONT};font-size:16px;line-height:1.7;color:#d7d7d7;margin:0 0 22px;">${opts.intro}</p>` : ''}
  </td></tr>

  <tr><td style="padding:0 26px;">${opts.content}</td></tr>

  ${opts.note ? `<tr><td style="padding:0 26px;">${emailCard(`<p style="margin:0;font-family:${EMAIL_FONT};font-size:14px;line-height:1.6;color:#c9c9c9;">${opts.note}</p>`, '18px 22px')}</td></tr>` : ''}

  <tr><td align="center" style="padding:16px 26px 30px;">
    <div style="border-top:1px solid #2e2e2e;margin:12px 0 22px;"></div>
    <img src="${EMAIL_LOGO_URL}" width="54" alt="" style="display:block;border:0;width:54px;height:auto;margin:0 auto 10px;" />
    <div style="font-family:${EMAIL_FONT};font-size:20px;font-weight:800;letter-spacing:5px;color:#ffffff;">AARAMBHATHON</div>
    <div style="font-family:${EMAIL_FONT};font-size:11px;letter-spacing:3px;color:#bdbdbd;margin-top:10px;">INNOVATE &nbsp;•&nbsp; COLLABORATE &nbsp;•&nbsp; ELEVATE</div>
    <div style="font-family:${EMAIL_FONT};font-size:13px;color:#c9c9c9;margin-top:8px;">${EMAIL_SITE}</div>
  </td></tr>

</table></td></tr></table></body></html>`;
}
