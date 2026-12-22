import { describe, it, expect } from "vitest";
import { resolveStaffAccess, canOpenSection, portalGrantsAdmin } from "./staff-access";

describe("staff role boundaries", () => {
  it("team manager only opens assigned sections", () => {
    const a = resolveStaffAccess([{ portal: "team-manager", sections: ["teams", "messages"] }]);
    expect(a.role).toBe("team-manager");
    expect(canOpenSection(a, "teams")).toBe(true);
    expect(canOpenSection(a, "payments")).toBe(false);
    expect(canOpenSection(a, "reset")).toBe(false);
  });
  it("attendance staff only open attendance", () => {
    const a = resolveStaffAccess([{ portal: "attendance" }]);
    expect(canOpenSection(a, "attendance")).toBe(true);
    expect(canOpenSection(a, "teams")).toBe(false);
  });
  it("coordinator opens everything", () => {
    expect(canOpenSection(resolveStaffAccess([{ portal: "coordinator" }]), "payments")).toBe(true);
  });
  it("unlisted user gets nothing", () => {
    expect(resolveStaffAccess([]).role).toBe("none");
  });
  it("attendance and team-manager sign-ins never grant admin", () => {
    expect(portalGrantsAdmin("attendance")).toBe(false);
    expect(portalGrantsAdmin("team-manager")).toBe(false);
    expect(portalGrantsAdmin("presentation")).toBe(false);
    expect(portalGrantsAdmin("coordinator")).toBe(true);
  });
});
