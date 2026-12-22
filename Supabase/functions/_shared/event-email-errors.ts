export function emailFailure(error: unknown): { error: string; status: number } {
  const e = error as { code?: string; status?: number; retryAfterSeconds?: number; message?: string };
  if (e.code === 'recipient_suppressed') return { error: 'This recipient has unsubscribed or their address is blocked after a delivery failure.', status: 409 };
  if (e.status === 429) return { error: `Email sending limit reached. Please retry after ${e.retryAfterSeconds || 60} seconds.`, status: 429 };
  if (e.code === 'domain_not_verified') return { error: 'The sending domain is not verified yet.', status: 503 };
  if (e.code === 'emails_disabled') return { error: 'App emails are disabled. Enable them in the email settings.', status: 503 };
  return { error: 'The email service could not accept this message. Please retry shortly; the saved change is unaffected.', status: 502 };
}