import { describe, it, expect } from "vitest";
import { campaignRate, campaignRoom, campaignRetryAt, effectiveProvider } from "../../supabase/functions/email-campaign/rules";

describe("requested campaign pacing", () => {
  it("keeps the requested 40 per hour", () => { expect(campaignRate(40)).toBe(40); });
  it("keeps the requested 80 per hour", () => { expect(campaignRate(80)).toBe(80); });
  it("keeps the requested 100 per hour", () => { expect(campaignRate(100)).toBe(100); });
  it("sends only 50 per hour for a 1000-recipient campaign", () => { expect(campaignRoom(50, 0, 1000)).toBe(50); expect(campaignRoom(50, 50, 950)).toBe(0); });
  it("never exceeds available provider credits", () => { expect(campaignRoom(80, 0, 3)).toBe(3); expect(campaignRoom(80, 0, 0)).toBe(0); });
  it("rechecks daily credits at the next UTC day rather than waiting 24 hours", () => {
    expect(campaignRetryAt(true, Date.parse("2026-10-22T05:02:00Z"))).toBe("2026-10-23T00:00:00.000Z");
  });
  it("resumes hourly pacing on the next hour", () => {
    expect(campaignRetryAt(false, Date.parse("2026-10-22T05:02:00Z"))).toBe("2026-10-22T06:00:00.000Z");
  });
});

describe("provider switching and recovery", () => {
  it("always sends through Lovable until Brevo is activated with an admin code", () => {
    expect(effectiveProvider("lovable", false)).toBe("lovable");
    expect(effectiveProvider("brevo", false)).toBe("lovable");
    expect(effectiveProvider(undefined, false)).toBe("lovable");
  });
  it("uses Brevo only after activation AND selection", () => {
    expect(effectiveProvider("brevo", true)).toBe("brevo");
    expect(effectiveProvider("lovable", true)).toBe("lovable");
  });
  it("recovers to Lovable when Brevo is deactivated again", () => {
    expect(effectiveProvider("brevo", false)).toBe("lovable");
  });
});