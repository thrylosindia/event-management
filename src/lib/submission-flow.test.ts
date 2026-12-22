import { readFileSync } from "node:fs";
import ts from "typescript";
import { describe, expect, it, vi } from "vitest";

function pipeline(validCredentials = true, completed = false, registryWorks = true) {
  let handler: ((request: Request) => Promise<Response>) | undefined;
  const rpc = vi.fn(async (name: string, args: Record<string, unknown>) => {
    if (name === "begin_team_submission") {
      if (!validCredentials || args.p_passcode !== "REHEARSAL") return { data: { success: false, code: "auth" }, error: null };
      if (completed) return { data: { success: true, already_submitted: true }, error: null };
      return { data: { success: true, submission_id: "rehearsal-only", team_id: "AARAMBHTT079", team_name: "Rehearsal" }, error: null };
    }
    if (name === "finalize_team_submission") return { data: { success: true, team_id: "AARAMBHTT079" }, error: null };
    throw new Error(`Unexpected call: ${name}`);
  });
  const fetchMock = vi.fn(async (_url: string, _options?: RequestInit) => new Response(JSON.stringify({ ok: true, result: { message_id: 1, chat: { id: "rehearsal" }, document: { file_id: "rehearsal", file_unique_id: "rehearsal" } } }), { status: 200 }));
  const source = readFileSync(new URL("../../supabase/functions/submit-presentation/index.ts", import.meta.url), "utf8").replace(/^import .*;\n/gm, "");
  const compiled = ts.transpileModule(source, { compilerOptions: { target: ts.ScriptTarget.ES2022, module: ts.ModuleKind.None } }).outputText;
  new Function("Deno", "createClient", "corsHeaders", "fetch", compiled)(
    { env: { get: () => "rehearsal-only" }, serve: (fn: typeof handler) => { handler = fn; } },
    () => ({ rpc, from: () => ({ select: () => ({ eq: () => ({ limit: () => ({ maybeSingle: async () => { if (!registryWorks) throw new Error('Registry unavailable'); return { data: { id: '00000000-0000-4000-8000-000000000001' } }; } }) }) }) }) }), {}, fetchMock,
  );
  return { run: async () => {
    if (!handler) throw new Error("No submission handler");
    const form = new FormData();
    form.append("team_id", "AARAMBHTT079");
    form.append("passcode", "REHEARSAL");
    form.append("file", new Blob(["%PDF-1.4\nRehearsal only"]), "rehearsal.pdf");
    return handler(new Request("http://localhost/submission", { method: "POST", body: form }));
  }, fetchMock, rpc };
}

describe("PPT submission credentials-only policy", () => {
  it("accepts valid team ID and passcode without an OTP", async () => {
    const flow = pipeline();
    const response = await flow.run();
    expect(response.status).toBe(200);
    expect((await response.json()).success).toBe(true);
    expect(flow.rpc.mock.calls.map(([name]) => name)).toEqual(["begin_team_submission", "finalize_team_submission"]);
  });
  it("does not send automatic submission email", async () => {
    const flow = pipeline();
    await flow.run();
    expect(flow.fetchMock).toHaveBeenCalledTimes(1);
    expect(String(flow.fetchMock.mock.calls[0]?.[0])).toContain("/sendDocument");
  });
  it("still rejects invalid credentials before uploading", async () => {
    const flow = pipeline(false);
    expect((await flow.run()).status).toBe(401);
    expect(flow.fetchMock).not.toHaveBeenCalled();
  });
  it('does not upload file bytes again when a retry is already completed', async () => {
    const flow = pipeline(true, true);
    expect((await (await flow.run()).json()).already_submitted).toBe(true);
    expect(flow.fetchMock).not.toHaveBeenCalled();
  });
  it('finalizes only a branded download link', async () => {
    const flow = pipeline(); await flow.run();
    expect(flow.rpc.mock.calls.find(([name]) => name === 'finalize_team_submission')?.[1].p_file_url).toBe('https://aarambhathon.in/files/00000000-0000-4000-8000-000000000001');
  });
  it('does not save a provider link when the branded file registry fails', async () => {
    const flow = pipeline(true, false, false);
    expect((await flow.run()).status).toBe(503);
    expect(flow.rpc.mock.calls.some(([name]) => name === 'finalize_team_submission')).toBe(false);
  });
});