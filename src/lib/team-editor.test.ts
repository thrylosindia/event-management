import { describe, expect, it } from "vitest";
import { normalizeMembers } from "./team-editor";

describe("coordinator member editing", () => {
  it("keeps member identity when changing the leader and name", () => {
    const result = normalizeMembers([{ name: "A", role: "member", member_id: "001AAA" }, { name: " New leader ", role: "leader", member_id: "001BBB", email: "new@example.org" }]);
    expect(result[0]).toMatchObject({ name: "New leader", member_id: "001BBB", email: "new@example.org", role: "leader" });
    expect(result[1].member_id).toBe("001AAA");
  });
  it("preserves external university and image edits without student ID", () => {
    expect(normalizeMembers([{ name: "A", role: "leader", university_choice: "other", university_name: "Other University", photo_url: "https://aarambhathon.in/files/abc" }])[0]).toMatchObject({ university_name: "Other University", photo_url: "https://aarambhathon.in/files/abc" });
  });
  it("does not silently discard unnamed members", () => {
    expect(() => normalizeMembers([{ name: "", role: "leader" }])).toThrow();
  });
});