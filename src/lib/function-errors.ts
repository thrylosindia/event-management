import { supabase } from "@/integrations/supabase/client";

/** Turn a failed server-function call into a sentence people can act on. */
export async function readableFunctionError(error: any): Promise<string> {
  const name = error?.name || "";
  if (name === "FunctionsFetchError" || (typeof navigator !== "undefined" && navigator.onLine === false)) {
    return "Network problem — check your internet connection and try again.";
  }
  if (name === "FunctionsRelayError") return "The server is busy right now. Please try again in a moment.";
  const ctx = error?.context;
  if (ctx && typeof ctx.clone === "function") {
    try {
      const text = await ctx.clone().text();
      try {
        const body = JSON.parse(text);
        const msg = body?.error || body?.message;
        if (typeof msg === "string" && msg.trim()) return msg;
      } catch { if (text && text.length < 300) return text; }
      const s = ctx.status;
      if (s === 401 || s === 403) return "Please sign in again — your session has expired.";
      if (s === 404) return "This action isn't available for your account.";
      if (s === 429) return "Too many attempts. Please wait a minute and try again.";
      if (s >= 500) return "Something went wrong on the server. Please try again.";
    } catch { /* fall through */ }
  }
  const m = String(error?.message || "");
  if (/edge function/i.test(m) || !m) return "Something went wrong on the server. Please try again.";
  return m;
}

let installed = false;
/** Rewrites every functions.invoke error message app-wide so screens never show "Edge Function returned…". */
export function installFunctionErrorMessages() {
  if (installed) return;
  installed = true;
  // The SDK getter creates a new FunctionsClient on every read. Pin the wrapped
  // instance on this app client, otherwise every later invoke bypasses it.
  const fns: any = supabase.functions;
  Object.defineProperty(supabase, 'functions', { value: fns, configurable: true });
  const original = fns.invoke.bind(fns);
  fns.invoke = async (...args: any[]) => {
    const res = await original(...args);
    if (res?.error) {
      const msg = await readableFunctionError(res.error);
      try { res.error.message = msg; } catch { res.error = new Error(msg); }
      // Callers that only check data?.error also get the clear message.
      if (res.data == null) res.data = { error: msg };
    }
    return res;
  };
}
