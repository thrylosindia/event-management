import { describe, it, expect } from 'vitest';
import { foodEligible, scannedEntry, deliveryState, certificateMailDate } from '../../supabase/functions/_shared/participant-mail-rules';
describe('participant email eligibility', () => {
  it('only scanned-in participants receive food coupons', () => {
    expect(foodEligible({ member_id: 'M1', is_present: true, scanned_by: 'desk', marked_at: '2026-11-19' })).toBe(true);
    expect(foodEligible({ member_id: 'M2', is_present: false, scanned_by: 'desk', marked_at: '2026-11-19' })).toBe(false);
    expect(foodEligible({ member_id: 'M3', is_present: true, scanned_by: null, marked_at: '2026-11-19' })).toBe(false);
    expect(foodEligible(undefined)).toBe(false);
  });
  it('latest attendance removal cancels food eligibility', () => {
    expect(foodEligible(scannedEntry([{ member_id: 'M1', is_present: true, scanned_by: 'desk', marked_at: '2026-11-19' }, { member_id: 'M1', is_present: false, scanned_by: 'desk', marked_at: '2026-11-20' }], 'M1'))).toBe(false);
  });
  it('queued and blocked messages never count as sent', () => {
    expect(deliveryState([{ status: 'pending', at: '2026-11-19' }]).status).toBe('queued');
    expect(deliveryState([{ status: 'suppressed', at: '2026-11-19' }]).status).toBe('blocked');
  });
  it('a reissued certificate needs a new email', () => {
    expect(certificateMailDate({ certificate_issued_at: '2026-11-20', credentials_emailed_at: '2026-11-19' })).toBeNull();
    expect(certificateMailDate({ certificate_issued_at: '2026-11-19', credentials_emailed_at: '2026-11-20' })).toBe('2026-11-20');
  });
});