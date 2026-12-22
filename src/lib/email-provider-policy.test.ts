import { describe, expect, it } from "vitest";
import { canFallback } from "../../supabase/functions/_shared/email-provider-policy";
describe("safe email fallback", () => {
  it("allows an explicitly unavailable provider to use backup", () => expect(canFallback(503, "service_unavailable")).toBe(true));
  it("never retries uncertain transport failures through another provider", () => expect(canFallback(undefined)).toBe(false));
  it("never bypasses hourly limits", () => expect(canFallback(429, "rate_limited")).toBe(false));
  it("never bypasses recipient suppression", () => expect(canFallback(503, "recipient_suppressed")).toBe(false));
});