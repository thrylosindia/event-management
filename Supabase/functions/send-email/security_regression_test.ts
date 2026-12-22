// Regression checks for security fixes: Verify lookups, Team Finder emails, registration insert rules.
// Runs against the live backend with the public key only (what any visitor has).
import { assert, assertEquals } from "https://deno.land/std@0.224.0/assert/mod.ts";

const URL_ = Deno.env.get("SUPABASE_URL") ?? "https://eqhfaefiulyhahcvgtck.supabase.co";
const KEY = Deno.env.get("SUPABASE_ANON_KEY") ?? "sb_publishable_IHONdo_tgDW0BsYUmB9kDA_5f8Tqd0P";
const H = { apikey: KEY, "Content-Type": "application/json" };
const TEST_MEMBER = "AARTESTNP3"; // seeded demo member of test team AARTEST

Deno.test("verify lookup returns one member's public fields only", async () => {
  const r = await fetch(`${URL_}/rest/v1/rpc/verify_member_lookup`, { method: "POST", headers: H, body: JSON.stringify({ _member_id: TEST_MEMBER }) });
  const j = await r.json();
  assertEquals(r.status, 200);
  assertEquals(j.member_id, TEST_MEMBER);
  assert(!("member_email" in j) && !("member_passcode" in j), "private fields must not be returned");
});

Deno.test("verify lookup for unknown ID returns nothing", async () => {
  const r = await fetch(`${URL_}/rest/v1/rpc/verify_member_lookup`, { method: "POST", headers: H, body: JSON.stringify({ _member_id: "NOPE000XYZ" }) });
  assertEquals(await r.json(), null);
});

Deno.test("visitors cannot list member records directly", async () => {
  const r = await fetch(`${URL_}/rest/v1/member_credentials?select=member_id,member_name&limit=5`, { headers: H });
  const j = await r.json();
  assert(!Array.isArray(j) || j.length === 0, "anonymous listing must return no rows");
});

Deno.test("team finder email without a matching saved request is refused", async () => {
  const r = await fetch(`${URL_}/functions/v1/send-email`, { method: "POST", headers: H, body: JSON.stringify({
    type: "team_finder_request", to_email: "misterutsav@gmail.com",
    data: { requester_email: "attacker@example.com", message: "<a href='https://evil'>click</a>" },
  }) });
  await r.text();
  assertEquals(r.status, 404);
});

Deno.test("visitor cannot register a team pre-marked as paid or winner", async () => {
  const r = await fetch(`${URL_}/rest/v1/teams`, { method: "POST", headers: { ...H, Prefer: "return=minimal" }, body: JSON.stringify({
    team_id: "ZZHACK1", team_name: "x", team_leader: "x", payment_status: "approved", is_winner: true,
  }) });
  await r.text();
  assert(r.status >= 400, `expected rejection, got ${r.status}`);
});
