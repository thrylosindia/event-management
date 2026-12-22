import { describe, expect, it } from "vitest";
import { otpCooldown, otpExpiresAt, otpRetryAfter } from "../../supabase/functions/_shared/otp-policy";

describe("requested OTP timing", () => {
  it("expires precisely 60 seconds after issuance", () => {
    expect(Date.parse(otpExpiresAt(1000))).toBe(61000);
  });
  it("requires 120 seconds before resending", () => {
    expect(otpRetryAfter(new Date(1000).toISOString(), 1000)).toBe(120);
    expect(otpRetryAfter(new Date(1000).toISOString(), 120999)).toBe(1);
    expect(otpRetryAfter(new Date(1000).toISOString(), 121000)).toBe(0);
  });
  it("resumes a 93-second wait without issuing a new code or extending its 60-second validity", () => {
    const response = otpCooldown(93, 27000);
    expect(response.success).toBe(false);
    expect(response.code).toBe("otp_cooldown");
    expect(response.retry_after).toBe(93);
    expect(Date.parse(response.expires_at)).toBe(60000);
    expect(Date.parse(otpCooldown(30, 90000).expires_at)).toBe(90000);
  });
});