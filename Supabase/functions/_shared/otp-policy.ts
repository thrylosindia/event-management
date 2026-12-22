export const OTP_VALIDITY_SECONDS = 60;
export const OTP_RESEND_SECONDS = 120;

export function otpExpiresAt(now = Date.now()): string {
  return new Date(now + OTP_VALIDITY_SECONDS * 1000).toISOString();
}

export function otpRetryAfter(createdAt: string | null, now = Date.now()): number {
  return createdAt ? Math.max(0, Math.ceil((Date.parse(createdAt) + OTP_RESEND_SECONDS * 1000 - now) / 1000)) : 0;
}

/** A normal resend cooldown is not a sending failure or a new code. */
export function otpCooldown(wait: number, now = Date.now()) {
  return {
    success: false,
    code: "otp_cooldown",
    error: `Please wait ${wait} seconds before requesting another code`,
    retry_after: wait,
    expires_at: new Date(now + Math.max(0, wait - (OTP_RESEND_SECONDS - OTP_VALIDITY_SECONDS)) * 1000).toISOString(),
  };
}