// Coordinator campaigns send through Lovable by default (up to 100/hour).
// Brevo is used only after an admin activates it with a one-time code from
// the dashboard AND selects it — otherwise every campaign stays on Lovable.
import { createClient } from "npm:@supabase/supabase-js@2.117.3";
import { sendLovableEmail, EmailAPIError } from "npm:@lovable.dev/email-js@0.7.0";
import { campaignRate, campaignRoom, campaignRetryAt, effectiveProvider } from "./rules.ts";
import { corsHeaders } from "../_shared/cors.ts";
import { EMAIL_FONT, emailButton, emailCard, emailShell } from "../_shared/branded-shell.ts";
import { sendCertificateQueued } from '../_shared/certificate-queue-send.ts';
import { CERTIFICATE_KIND, certificateProvider } from '../_shared/certificate-results-rules.ts';
import * as React from 'npm:react@18.3.1';
import { renderAsync } from 'npm:@react-email/components@0.0.22';
import { CertificateResultsEmail } from '../_shared/transactional-email-templates/certificate-results.tsx';

const ROOT_ADMINS = ["aarambhathon@gmail.com", "misterutsav@gmail.com"];
const GATEWAY = "https://connector-gateway.lovable.dev/brevo";
const REPLY_TO = "aarambhathon@gmail.com";
const SENDER_DOMAIN = "notify.aarambhathon.in";
const SENDERS: Record<string, string> = {
  welcome: "Welcome", support: "Support", updates: "Updates", team: "Team", info: "Info",
  registration: "Registration Desk", results: "Results", noreply: "No-reply",
};
const MAX_RECIPIENTS = 5000;
const TIME_BUDGET_MS = 40_000;
const FONT = EMAIL_FONT;

const json = (b: unknown, status = 200) =>
  new Response(JSON.stringify(b), { status, headers: { ...corsHeaders, "Content-Type": "application/json" } });

/* -------------------------------- rendering ------------------------------- */
const esc = (v: string) => String(v ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c] ?? c));
const safeUrl = (u: string) => (/^https:\/\/[^\s"'<>]+$/i.test(u) ? u.replace(/&/g, "&amp;") : "");

function bodyHtml(src: string, name: string) {
  const inline = (t: string) => esc(t)
    .replace(/\{\{\s*name\s*\}\}/gi, esc(name))
    .replace(/\*\*(.+?)\*\*/g, "<b>$1</b>")
    .replace(/\[([^\]]+)\]\((https:[^)\s]+)\)/g, (_m, l, u) => {
      const s = safeUrl(u.replace(/&amp;/g, "&"));
      return s ? `<a href="${s}" style="color:#00c2ff;text-decoration:underline;">${l}</a>` : l;
    });
  return src.slice(0, 20000).split(/\n{2,}/).map((block) => {
    const b = block.trim();
    const img = b.match(/^!\[([^\]]*)\]\((https:[^)\s]+)\)$/);
    if (img) {
      const u = safeUrl(img[2]);
      return u ? `<img src="${u}" alt="${esc(img[1] || "Image")}" width="536" style="display:block;width:100%;max-width:536px;height:auto;border:0;border-radius:12px;margin:4px 0 18px;" />` : "";
    }
    const btn = b.match(/^\[\[([^\]]+)\]\]\((https:[^)\s]+)\)$/);
    if (btn) {
      const u = safeUrl(btn[2]);
      return u ? emailButton(u, esc(btn[1])) : "";
    }
    return b ? `<p style="margin:0 0 16px;font-family:${FONT};font-size:15px;line-height:1.7;color:#e4e4e4;">${inline(b).replace(/\n/g, "<br/>")}</p>` : "";
  }).join("");
}

// Same branded dark shell as the OTP and registration emails.
export function renderCampaign(c: { subject: string; heading?: string | null; content: string; sender_name?: string | null }, name: string) {
  return emailShell({
    eyebrow: esc(c.sender_name || "AARAMBHATHON"),
    heading: esc(c.heading || c.subject),
    intro: `Hi <b style="color:#ffffff;">${esc(name || "there")}</b>,`,
    content: emailCard(bodyHtml(c.content, name || "there") +
      `<p style="margin:8px 0 0;font-family:${FONT};font-size:15px;line-height:1.7;color:#e4e4e4;">Regards,<br/>Team AARAMBHATHON</p>`),
    note: 'You are receiving this because you registered for or contacted AARAMBHATHON. Reply to this email with questions, or reply "unsubscribe" to stop these updates.',
  });
}

export function renderText(c: { subject: string; heading?: string | null; content: string }, name: string) {
  const body = c.content.slice(0, 20000)
    .replace(/\{\{\s*name\s*\}\}/gi, name || "there")
    .replace(/^!\[([^\]]*)\]\((https:[^)\s]+)\)$/gm, "$1 ($2)")
    .replace(/^\[\[([^\]]+)\]\]\((https:[^)\s]+)\)$/gm, "$1: $2")
    .replace(/\[([^\]]+)\]\((https:[^)\s]+)\)/g, "$1 ($2)")
    .replace(/\*\*(.+?)\*\*/g, "$1");
  return `${c.heading || c.subject}\n\nHi ${name || "there"},\n\n${body}\n\nRegards,\nTeam AARAMBHATHON\n\n--\nYou are receiving this because you registered for or contacted AARAMBHATHON. Reply "unsubscribe" to stop these updates.\nhttps://aarambhathon.in`;
}

/* --------------------------------- senders --------------------------------- */
type SendResult = { ok: true; id?: string } | { ok: false; quota: boolean; daily?: boolean; retryAfter?: number; error: string };

async function lovableSend(c: any, to: { email: string; name: string }): Promise<SendResult> {
  const apiKey = Deno.env.get("LOVABLE_API_KEY");
  if (!apiKey) return { ok: false, quota: false, error: "Email service is not configured" };
  const key = `campaign-${c.id}-${to.email}`.slice(0, 255);
  try {
    const result: any = await sendLovableEmail({
      to: to.email,
      from: `"${String(c.sender_name || "AARAMBHATHON").replace(/"/g, "")}" <${c.sender}@aarambhathon.in>`,
      sender_domain: SENDER_DOMAIN,
      subject: c.subject,
      html: renderCampaign(c, to.name),
      text: renderText(c, to.name),
      purpose: "transactional",
      idempotency_key: key,
    }, { apiKey, idempotencyKey: key });
    if (result?.sent === false) return { ok: false, quota: false, error: String(result.reason || "not sent") };
    return { ok: true };
  } catch (e) {
    if (e instanceof EmailAPIError) {
      const quota = e.status === 429;
      return { ok: false, quota, retryAfter: e.retryAfterSeconds || 60, error: `[${e.status}] ${e.code || ""} ${e.message}`.slice(0, 300) };
    }
    return { ok: false, quota: false, error: String((e as Error)?.message || e).slice(0, 300) };
  }
}

function brevoHeaders() {
  const lk = Deno.env.get("LOVABLE_API_KEY");
  const bk = Deno.env.get("BREVO_API_KEY");
  if (!lk || !bk) throw new Error("Brevo is not connected");
  return { Authorization: `Bearer ${lk}`, "X-Connection-Api-Key": bk, "Content-Type": "application/json", Accept: "application/json" };
}

async function brevoCreditsLeft(): Promise<number | null> {
  try {
    const r = await fetch(`${GATEWAY}/account`, { headers: brevoHeaders() });
    if (!r.ok) { console.error("brevo account", r.status, await r.text()); return null; }
    const a = await r.json();
    const p = (a?.plan || []).find((x: any) => x?.creditsType === "sendLimit") || (a?.plan || [])[0];
    return typeof p?.credits === "number" ? p.credits : null;
  } catch (e) { console.error("brevo account", e); return null; }
}

async function brevoSend(c: any, to: { email: string; name: string }): Promise<SendResult> {
  const r = await fetch(`${GATEWAY}/smtp/email`, {
    method: "POST",
    headers: brevoHeaders(),
    body: JSON.stringify({
      sender: { name: c.sender_name, email: `${c.sender}@aarambhathon.in` },
      to: [to.name ? { email: to.email, name: to.name.slice(0, 70) } : { email: to.email }],
      replyTo: { email: REPLY_TO, name: "AARAMBHATHON" },
      subject: c.subject,
      htmlContent: renderCampaign(c, to.name),
      textContent: renderText(c, to.name),
      headers: { "List-Unsubscribe": `<mailto:${REPLY_TO}?subject=Unsubscribe>` },
      tags: ["campaign", `c-${String(c.id).slice(0, 8)}`],
    }),
  });
  const text = await r.text();
  if (r.ok) { try { return { ok: true, id: JSON.parse(text)?.messageId }; } catch { return { ok: true }; } }
  const quota = r.status === 402 || r.status === 429 || /credit|limit|quota/i.test(text);
  return { ok: false, quota, daily: r.status === 402 || /credit|daily|quota/i.test(text), error: `[${r.status}] ${text.slice(0, 300)}` };
}

const hourStart = () => { const d = new Date(); d.setUTCMinutes(0, 0, 0); return d; };
const nextHour = () => new Date(hourStart().getTime() + 60 * 60_000);

async function emailSettings(sb: any): Promise<Record<string, string>> {
  const { data } = await sb.from("email_settings").select("key,value").in("key", ["provider", "brevo_activated"]);
  return Object.fromEntries((data ?? []).map((r: any) => [r.key, r.value]));
}

async function getProvider(sb: any): Promise<"lovable" | "brevo"> {
  const s = await emailSettings(sb);
  return effectiveProvider(s.provider, s.brevo_activated === "true");
}

async function campaignUsedThisHour(sb: any): Promise<number> {
  const { count, error } = await sb.from("email_campaign_recipients").select("id", { count: "exact", head: true })
    .eq("status", "sent").gte("sent_at", hourStart().toISOString());
  if (error) throw error;
  return count ?? 0;
}

async function refreshCounts(sb: any, id: string) {
  const count = async (s: string[]) => (await sb.from("email_campaign_recipients").select("id", { count: "exact", head: true }).eq("campaign_id", id).in("status", s)).count ?? 0;
  const [sent, failed, open] = await Promise.all([count(["sent"]), count(["failed"]), count(["pending", "sending"])]);
  return { sent, failed, open };
}

async function runQueue(sb: any, onlyId?: string) {
  const token = crypto.randomUUID();
  const now = new Date().toISOString();
  const { error: insertError } = await sb.from("email_settings").insert({ key: "campaign_worker", value: token, updated_at: now });
  if (insertError) {
    const { data, error } = await sb.from("email_settings").update({ value: token, updated_at: now }).eq("key", "campaign_worker")
      .lt("updated_at", new Date(Date.now() - 120000).toISOString()).select("key");
    if (error) throw error;
    if (!data?.length) return { busy: true };
  }
  try { return await processQueue(sb, onlyId); }
  finally { await sb.from("email_settings").delete().eq("key", "campaign_worker").eq("value", token); }
}

async function processQueue(sb: any, onlyId?: string) {
  const started = Date.now();
  const summary: any[] = [];
  await sb.from("email_campaign_recipients").update({ status: "pending" }).eq("status", "sending").lt("updated_at", new Date(Date.now() - 5 * 60_000).toISOString());
  let q = sb.from("email_campaigns").select("*").in("status", ["sending", "waiting"]).order("created_at");
  if (onlyId) q = q.eq("id", onlyId);
  const { data: campaigns } = await q;

  const settings = await emailSettings(sb);
  // Lovable email is the default; Brevo is used only when an admin has activated it and chosen it.
  const defaultProvider = effectiveProvider(settings.provider, settings.brevo_activated === 'true' && !!Deno.env.get('BREVO_API_KEY'));
  let brevoCredits: number | null = null;

  for (const c of campaigns ?? []) {
    const provider = c.kind === CERTIFICATE_KIND ? certificateProvider() : defaultProvider;
    const send = provider === 'brevo' ? brevoSend : lovableSend;
    brevoCredits = provider === 'brevo' ? await brevoCreditsLeft() : null;
    if (Date.now() - started > TIME_BUDGET_MS) break;
    if (c.next_run_at && new Date(c.next_run_at).getTime() > Date.now()) continue;
    const rate = campaignRate(c.rate_per_hour);
    let dailyQuota = false;
    let quotaHit = false;
    let providerRetryAt: string | null = null;
    let sentNow = 0;
    while (!quotaHit && Date.now() - started < TIME_BUDGET_MS) {
      // Per-campaign pace: how many this campaign already sent this hour.
      const { count: campUsed } = await sb.from("email_campaign_recipients").select("id", { count: "exact", head: true })
        .eq("campaign_id", c.id).eq("status", "sent").gte("sent_at", hourStart().toISOString());
      const { data: current } = await sb.from("email_campaigns").select("status").eq("id", c.id).single();
      if (!current || !["sending", "waiting"].includes(current.status)) break;
      const room = campaignRoom(rate, campUsed ?? 0, brevoCredits);
      if (room <= 0) { quotaHit = true; dailyQuota = brevoCredits === 0; break; }
      const take = Math.min(25, room);
      const { data: batch } = await sb.from("email_campaign_recipients").select("id,email,name,attempts,subject,content").eq("campaign_id", c.id).eq("status", "pending").order("email").limit(take);
      if (!batch?.length) break;
      const ids = batch.map((b: any) => b.id);
      const { data: claimed } = await sb.from("email_campaign_recipients").update({ status: "sending", updated_at: new Date().toISOString() }).in("id", ids).eq("status", "pending").select("id,email,name,attempts,subject,content");
      for (let i = 0; i < (claimed ?? []).length && !quotaHit; i += 4) {
        const slice = (claimed ?? []).slice(i, i + 4);
        // Per-recipient overrides let team emails (food QR, reminders) share the queue.
        const campFor = (r: any) => (r.subject || r.content)
          ? { ...c, subject: r.subject || c.subject, content: r.content || c.content, heading: null }
          : c;
        const results: SendResult[] = await Promise.all(slice.map((r: any) => (c.kind === CERTIFICATE_KIND ? sendCertificateQueued(sb, c, r) : send(campFor(r), r)).catch((e) => ({ ok: false, quota: false, error: String(e?.message || e) }) as SendResult)));
        for (let k = 0; k < slice.length; k++) {
          const r = slice[k], res = results[k];
          const now = new Date().toISOString();
          if (res.ok) {
            sentNow++;
            if (brevoCredits !== null) brevoCredits--;
            await sb.from("email_campaign_recipients").update({ status: "sent", provider, message_id: (res as any).id ?? null, error: null, attempts: r.attempts + 1, sent_at: now, updated_at: now }).eq("id", r.id);
            if (c.kind === "food_coupon") await sb.from("food_coupons").update({ emailed_at: now }).eq("meal", c.heading).ilike("member_email", r.email);
          } else if (res.quota) {
            providerRetryAt = new Date(Date.now() + (res.retryAfter || 60) * 1000).toISOString();
            quotaHit = true; dailyQuota = Boolean((res as any).daily) || /credit|daily|quota|402/i.test(res.error);
            await sb.from("email_campaign_recipients").update({ status: "pending", error: res.error, updated_at: now }).eq("id", r.id);
          } else {
            const attempts = r.attempts + 1;
            await sb.from("email_campaign_recipients").update({ status: "failed", provider, error: res.error, attempts, updated_at: now }).eq("id", r.id);
          }
        }
        if (brevoCredits !== null && brevoCredits <= 0) { quotaHit = true; dailyQuota = true; }
      }
      await sb.from("email_campaign_recipients").update({ status: "pending" }).eq("campaign_id", c.id).eq("status", "sending").in("id", ids).is("sent_at", null);
    }
    const counts = await refreshCounts(sb, c.id);
    const patch: any = { sent: counts.sent, failed: counts.failed, provider, updated_at: new Date().toISOString() };
    if (!counts.open) { patch.status = "completed"; patch.next_run_at = null; patch.last_note = counts.failed ? `${counts.failed} could not be delivered — use Retry failed.` : "All emails sent."; }
    else if (quotaHit) {
      patch.status = "waiting";
      patch.next_run_at = providerRetryAt || campaignRetryAt(dailyQuota);
      patch.last_note = providerRetryAt ? 'Email service rate limit reached; retrying after the required wait.' : dailyQuota ? "Provider daily credits exhausted; waiting before the next check." : `Hourly pace reached (${rate}/hour); waiting for the next hour.`;
    }
    else { patch.status = "sending"; patch.next_run_at = null; patch.last_note = "Sending…"; }
    await sb.from("email_campaigns").update(patch).eq("id", c.id).in("status", ["sending", "waiting"]);
    summary.push({ id: c.id, sent_now: sentNow, ...counts, status: patch.status });
  }
  return { summary, provider: defaultProvider, brevo_credits_left: brevoCredits };
}

/* -------------------------------- handler --------------------------------- */
Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });
  try {
    const sb = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!);
    const tok = (req.headers.get("Authorization") || "").replace(/^Bearer\s+/i, "");
    const { data: u } = await sb.auth.getUser(tok);
    const email = u?.user?.email?.toLowerCase();
    if (!u?.user || !email) return json({ error: "Not found" }, 404);
    const { data: role } = await sb.from("user_roles").select("role").eq("user_id", u.user.id).eq("role", "admin").maybeSingle();
    if (!role && !ROOT_ADMINS.includes(email)) return json({ error: "Not found" }, 404);

    const body = await req.json().catch(() => ({}));
    const action = String(body?.action || "");
    const d = body?.data || {};

    const clean = () => {
      const sender = String(d.sender || "updates").toLowerCase();
      if (!SENDERS[sender]) throw new Error("Invalid sender");
      const subject = String(d.subject || "").replace(/[\r\n]/g, " ").trim().slice(0, 200);
      const content = String(d.content || "").slice(0, 20000);
      if (!subject || !content.trim()) throw new Error("Subject and message are required");
      return {
        sender, subject, content,
        sender_name: String(d.sender_name || `AARAMBHATHON ${SENDERS[sender]}`).replace(/[<>"\r\n]/g, "").trim().slice(0, 60) || `AARAMBHATHON ${SENDERS[sender]}`,
        heading: String(d.heading || "").replace(/[\r\n]/g, " ").slice(0, 200) || null,
      };
    };

    if (action === "preview") {
      try { return json({ html: renderCampaign(clean(), String(d.preview_name || "Participant").slice(0, 100)) }); }
      catch (e) { return json({ error: (e as Error).message }, 400); }
    }

    if (action === "stats") {
      const settings = await emailSettings(sb);
      const provider = effectiveProvider(settings.provider, settings.brevo_activated === "true");
      const used = await campaignUsedThisHour(sb);
      const { data: setting } = await sb.from("email_settings").select("value").eq("key", "app_provider").maybeSingle();
      const { data: last } = await sb.from("email_settings").select("value").eq("key", "last_app_delivery").maybeSingle();
      let lastDelivery = null;
      try { lastDelivery = JSON.parse(last?.value || "null"); } catch { /* older setting */ }
      const { count: appUsed } = await sb.from("email_audit").select("id", { count: "exact", head: true }).eq("status", "sent").gte("created_at", hourStart().toISOString());
      return json({
        provider,
        brevo_activated: settings.brevo_activated === "true",
        app_provider: setting?.value === "brevo" ? "brevo" : "lovable",
        brevo_connected: Boolean(Deno.env.get("BREVO_API_KEY")),
        app_used_this_hour: appUsed ?? 0,
        app_hourly_limit: null,
        last_app_delivery: lastDelivery,
        campaign_used_this_hour: used,
        hour_resets_at: nextHour().toISOString(),
        brevo_credits_left: provider === "brevo" ? await brevoCreditsLeft() : null,
      });
    }

    // Brevo stays off until an admin proves control of their inbox with a
    // one-time code. The code is requested and verified here, reusing the
    // same OTP store and email template as portal sign-in.
    if (action === "request_brevo_otp") {
      const response = await fetch(`${Deno.env.get("SUPABASE_URL")}/functions/v1/send-email`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ type: "send_otp", portal: "coordinator", data: { email } }),
      });
      const text = await response.text();
      return new Response(text, { status: response.status, headers: { ...corsHeaders, "Content-Type": "application/json" } });
    }

    if (action === "confirm_brevo_otp") {
      const otp = String(d.otp || "").trim();
      if (!/^\d{6}$/.test(otp)) return json({ error: "Enter the 6-digit code" }, 400);
      const { data: rec } = await sb.from("otp_codes").select("*").eq("email", email).eq("otp", otp).eq("used", false)
        .gte("expires_at", new Date().toISOString()).order("created_at", { ascending: false }).limit(1).maybeSingle();
      if (!rec) return json({ error: "Invalid or expired code — request a new one" }, 400);
      await sb.from("otp_codes").update({ used: true }).eq("id", rec.id);
      const { error } = await sb.from("email_settings").upsert({ key: "brevo_activated", value: "true", updated_at: new Date().toISOString(), updated_by: email });
      if (error) throw error;
      await sb.from("admin_activity_log").insert({ actor_email: email, table_name: "email_settings", operation: "UPDATE", row_key: "brevo_activated", old_data: null, new_data: { activated: true } });
      return json({ ok: true, brevo_activated: true });
    }

    if (action === "deactivate_brevo") {
      await sb.from("email_settings").upsert([
        { key: "brevo_activated", value: "false", updated_at: new Date().toISOString(), updated_by: email },
        { key: "provider", value: "lovable", updated_at: new Date().toISOString(), updated_by: email },
        { key: "app_provider", value: "lovable", updated_at: new Date().toISOString(), updated_by: email },
      ]);
      await sb.from("admin_activity_log").insert({ actor_email: email, table_name: "email_settings", operation: "UPDATE", row_key: "brevo_activated", new_data: { activated: false } });
      return json({ ok: true, brevo_activated: false });
    }

    if (action === "set_app_provider") {
      const provider = String(d.provider || "");
      if (!["lovable", "brevo"].includes(provider)) return json({ error: "Choose Lovable or Brevo" }, 400);
      if (provider === "brevo") {
        const settings = await emailSettings(sb);
        if (settings.brevo_activated !== "true") return json({ error: "Activate Brevo with an admin code first" }, 403);
        const probe = await fetch(`${GATEWAY}/account`, { headers: brevoHeaders() });
        if (!probe.ok) return json({ error: `Brevo connection could not be verified [${probe.status}]: ${(await probe.text()).slice(0, 300)}` }, probe.status);
      }
      const { error } = await sb.from("email_settings").upsert({ key: "app_provider", value: provider, updated_at: new Date().toISOString(), updated_by: email });
      if (error) throw error;
      await sb.from("admin_activity_log").insert({ actor_email: email, table_name: "email_settings", operation: "UPDATE", row_key: "app_provider", new_data: { provider } });
      return json({ ok: true, app_provider: provider });
    }

    if (action === "set_rate") {
      const id = String(d.campaign_id || "");
      if (!/^[0-9a-f-]{36}$/i.test(id)) return json({ error: "Campaign not found" }, 400);
      const rate = campaignRate(d.rate_per_hour);
      const { error } = await sb.from("email_campaigns").update({ rate_per_hour: rate, next_run_at: null, updated_at: new Date().toISOString() }).eq("id", id).in("status", ["sending", "waiting", "paused"]);
      if (error) throw error;
      await sb.from("admin_activity_log").insert({ actor_email: email, table_name: "email_campaigns", operation: "UPDATE", row_key: id, new_data: { rate_per_hour: rate } });
      return json({ ok: true, rate_per_hour: rate });
    }

    if (action === "set_provider") {
      const p = String(d.provider || "");
      if (!["lovable", "brevo"].includes(p)) return json({ error: "Choose Lovable or Brevo" }, 400);
      if (p === "brevo") {
        const settings = await emailSettings(sb);
        if (settings.brevo_activated !== "true") return json({ error: "Activate Brevo with an admin code first" }, 403);
        const probe = await fetch(`${GATEWAY}/account`, { headers: brevoHeaders() });
        if (!probe.ok) return json({ error: `Brevo connection could not be verified [${probe.status}]: ${(await probe.text()).slice(0, 300)}` }, probe.status);
      }
      await sb.from("email_settings").upsert({ key: "provider", value: p, updated_at: new Date().toISOString(), updated_by: email });
      await sb.from("admin_activity_log").insert({ actor_email: email, table_name: "email_settings", operation: "UPDATE", row_key: "provider", old_data: null, new_data: { provider: p } });
      return json({ ok: true, provider: p });
    }

    if (action === "create") {
      let fields;
      try { fields = clean(); } catch (e) { return json({ error: (e as Error).message }, 400); }
      const rate = campaignRate(d.rate_per_hour);
      const kind = String(d.kind || "csv").replace(/[^a-z0-9_]/gi, "").slice(0, 30) || "csv";
      if (kind === CERTIFICATE_KIND) return json({ error: 'Create certificate/results notices from the certificate desk.' }, 400);
      const settings = await emailSettings(sb);
      const provider = effectiveProvider(settings.provider, settings.brevo_activated === 'true' && !!Deno.env.get('BREVO_API_KEY'));
      const seen = new Set<string>();
      const recipients = (Array.isArray(d.recipients) ? d.recipients : [])
        .map((r: any) => ({
          email: String(r?.email || "").trim().toLowerCase(),
          name: String(r?.name || "").replace(/[\r\n<>]/g, "").slice(0, 100),
          subject: r?.subject ? String(r.subject).replace(/[\r\n]/g, " ").trim().slice(0, 200) : null,
          content: r?.content ? String(r.content).slice(0, 20000) : null,
        }))
        .filter((r: any) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(r.email) && r.email.length < 255 && !seen.has(r.email) && seen.add(r.email))
        .slice(0, MAX_RECIPIENTS);
      if (Array.isArray(d.recipients) && d.recipients.length > MAX_RECIPIENTS) return json({ error: "Maximum 5,000 recipients per campaign" }, 400);
      if (!recipients.length) return json({ error: "No valid recipients" }, 400);
      const { data: camp, error } = await sb.from("email_campaigns").insert({ ...fields, kind, provider, rate_per_hour: rate, created_by: email, total: recipients.length, last_note: "Queued" }).select().single();
      if (error) throw error;
      for (let i = 0; i < recipients.length; i += 500) {
        const { error: e2 } = await sb.from("email_campaign_recipients").insert(recipients.slice(i, i + 500).map((r: any) => ({ ...r, campaign_id: camp.id })));
        if (e2) { await sb.from("email_campaigns").delete().eq("id", camp.id); throw e2; }
      }
      await sb.from("admin_activity_log").insert({ actor_email: email, table_name: "email_campaigns", operation: "INSERT", row_key: camp.id, old_data: null, new_data: { subject: fields.subject, sender: fields.sender, kind, rate, recipients: recipients.length } });
      return json({ campaign_id: camp.id, total: recipients.length, queued: true });
    }

    if (action === "run") return json(await runQueue(sb, d.campaign_id ? String(d.campaign_id) : undefined));

    if (action === "list") {
      const { data } = await sb.from("email_campaigns").select("id,created_by,sender,sender_name,subject,kind,status,total,sent,failed,rate_per_hour,provider,last_note,next_run_at,created_at").order("created_at", { ascending: false }).limit(50);
      return json({ campaigns: data ?? [] });
    }

    const id = String(d.campaign_id || "");
    if (!/^[0-9a-f-]{36}$/i.test(id)) return json({ error: "Campaign not found" }, 400);

    if (action === "detail") {
      const { data: c } = await sb.from("email_campaigns").select("*").eq("id", id).maybeSingle();
      if (!c) return json({ error: "Campaign not found" }, 404);
      const { data: rows } = await sb.from("email_campaign_recipients").select("email,name,status,attempts,provider,error,sent_at,subject,content").eq("campaign_id", id).order("status").order("email").limit(MAX_RECIPIENTS);
      const html = c.kind === CERTIFICATE_KIND ? await renderAsync(React.createElement(CertificateResultsEmail, JSON.parse((rows ?? [])[0]?.content || c.content))) : renderCampaign(c, (rows ?? [])[0]?.name || "Participant");
      return json({ campaign: c, recipients: rows ?? [], html });
    }

    const log = (op: string) => sb.from("admin_activity_log").insert({ actor_email: email, table_name: "email_campaigns", operation: op, row_key: id, old_data: null, new_data: { action } });

    if (action === "retry_failed") {
      const { data: rows } = await sb.from("email_campaign_recipients").update({ status: "pending", attempts: 0, error: null }).eq("campaign_id", id).eq("status", "failed").select("id");
      await sb.from("email_campaigns").update({ status: "sending", last_note: `Retrying ${rows?.length ?? 0} failed`, next_run_at: null }).eq("id", id);
      await log("RETRY");
      return json({ retried: rows?.length ?? 0 });
    }
    if (action === "pause") { await sb.from("email_campaigns").update({ status: "paused", last_note: "Paused" }).eq("id", id).in("status", ["sending", "waiting"]); await log("PAUSE"); return json({ ok: true }); }
    if (action === "resume") { await sb.from("email_campaigns").update({ status: "sending", last_note: "Resumed", next_run_at: null }).eq("id", id).eq("status", "paused"); await log("RESUME"); return json({ ok: true }); }
    if (action === "cancel") {
      await sb.from("email_campaign_recipients").update({ status: "skipped" }).eq("campaign_id", id).eq("status", "pending");
      await sb.from("email_campaigns").update({ status: "cancelled", last_note: "Cancelled — unsent emails skipped", next_run_at: null }).eq("id", id);
      await log("CANCEL");
      return json({ ok: true });
    }
    return json({ error: "Unknown action" }, 400);
  } catch (e) {
    console.error("email-campaign", e);
    return json({ error: (e as Error).message || "Server error" }, 500);
  }
});
