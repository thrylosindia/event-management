import { describe, expect, it } from 'vitest';
import { emailFailure } from '../../supabase/functions/_shared/event-email-errors';
describe('App email failure rules', () => {
  it('never suggests retrying an unsubscribed recipient', () => {
    expect(emailFailure({ code: 'recipient_suppressed' }).status).toBe(409);
    expect(emailFailure({ code: 'recipient_suppressed' }).error).toContain('unsubscribed');
  });
  it('respects the provider retry wait', () => {
    expect(emailFailure({ status: 429, retryAfterSeconds: 120 })).toEqual({ status: 429, error: 'Email sending limit reached. Please retry after 120 seconds.' });
  });
});