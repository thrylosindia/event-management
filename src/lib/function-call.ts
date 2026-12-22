import { FunctionsHttpError } from "@supabase/supabase-js";
import { supabase } from "@/integrations/supabase/client";

export class AppRequestError extends Error {
  constructor(message: string, public retryAfter = 0) { super(message); }
}

/** Retry only read-only calls: a lost send response may already have been accepted. */
export async function functionCall(name: string, body: Record<string, unknown>, readOnly = false): Promise<any> {
  for (let attempt = 0; ; attempt++) {
    const { data, error } = await supabase.functions.invoke(name, { body });
    if (!error) {
      if (data?.error) throw new AppRequestError(data.error, data.retry_after || 0);
      return data;
    }
    if (error instanceof FunctionsHttpError) {
      const text = await error.context.text();
      let details;
      try { details = JSON.parse(text); } catch { /* plain-text response */ }
      throw new AppRequestError(details?.error || "The request could not be completed. Please try again.", details?.retry_after || 0);
    }
    if (readOnly && attempt === 0) { await new Promise((resolve) => setTimeout(resolve, 700)); continue; }
    throw new AppRequestError("Connection interrupted. Refresh the status before retrying to avoid duplicate sends.");
  }
}