export type EmailProvider = "lovable" | "brevo";
export function canFallback(status: number | undefined, code = ""): boolean {
  // Never evade throttles or recipient safety controls; transport failures are ambiguous.
  if (/suppress|unsubscribe|bounce|complaint|rate|limit|quota/i.test(code)) return false;
  return status !== undefined && [500, 502, 503, 504].includes(status);
}