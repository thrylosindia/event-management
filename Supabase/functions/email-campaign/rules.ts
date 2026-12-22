export function campaignRate(value: unknown): number {
  const n = Number(value);
  return Number.isFinite(n) && n > 0 ? Math.max(1, Math.min(100, Math.floor(n))) : 50;
}

export function campaignRoom(rate: number, used: number, credits: number | null): number {
  return Math.max(0, Math.min(campaignRate(rate) - used, credits === null ? 25 : credits));
}

export function campaignRetryAt(daily: boolean, now = Date.now()): string {
  const date = new Date(now);
  if (daily) date.setUTCHours(24, 0, 0, 0);
  else date.setUTCMinutes(60, 0, 0);
  return date.toISOString();
}

/**
 * Campaigns send through Lovable. Brevo is used only when an admin has both
 * activated it with a one-time code AND selected it — otherwise every
 * campaign stays on Lovable regardless of the saved preference.
 */
export function effectiveProvider(saved: unknown, brevoActivated: boolean): "lovable" | "brevo" {
  return saved === "brevo" && brevoActivated ? "brevo" : "lovable";
}
