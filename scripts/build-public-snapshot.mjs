// Generates public/snapshot.json: a static copy of public site data so visitors
// never hit the database for read-only pages. Re-run after content changes.
import fs from "node:fs";
const env = Object.fromEntries(fs.readFileSync(".env","utf8").split("\n").filter(l=>l.includes("=")).map(l=>{const i=l.indexOf("=");return [l.slice(0,i).trim(), l.slice(i+1).trim().replace(/^"|"$/g,"")];}));
const URL = env.VITE_SUPABASE_URL, KEY = env.VITE_SUPABASE_PUBLISHABLE_KEY;
const q = {
  public_teams: "select=*&order=team_id",
  hackathon_themes: "select=*&order=display_order",
  sponsors: "select=*&order=display_order",
  faqs: "select=*&order=display_order",
  judges: "select=*&order=display_order",
  mentors: "select=*&order=display_order",
  prizes: "select=*&order=display_order",
  highlights: "select=*&order=display_order",
  gallery_images: "select=*&order=display_order",
  event_coordinators: "select=*&order=display_order",
  courses: "select=*&active=eq.true&order=display_order",
  site_resources: "select=id,title,description,button_label,file_url,file_name,display_order&active=eq.true&order=display_order",
  announcements: "select=id,title,description,date,highlight,link_url,link_label,created_at&archived=eq.false&order=highlight.desc,created_at.desc&limit=12",
  feature_flags: "select=key,enabled,label&order=key",
  site_settings: "select=key,value&key=eq.winners",
};
const out = { generatedAt: new Date().toISOString(), tables: {} };
for (const [t, qs] of Object.entries(q)) {
  const r = await fetch(`${URL}/rest/v1/${t}?${qs}`, { headers: { apikey: KEY, Authorization: `Bearer ${KEY}` } });
  out.tables[t] = r.ok ? await r.json() : null;
  console.log(t, r.status, Array.isArray(out.tables[t]) ? out.tables[t].length : "-");
}
const rc = await fetch(`${URL}/rest/v1/rpc/public_event_counts`, { method: "POST", headers: { apikey: KEY, Authorization: `Bearer ${KEY}`, "Content-Type": "application/json" }, body: "{}" });
out.counts = rc.ok ? await rc.json() : null;
fs.writeFileSync("public/snapshot.json", JSON.stringify(out));
console.log("counts", JSON.stringify(out.counts));
