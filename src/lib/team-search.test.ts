import { describe, expect, it } from "vitest";
import { matchesTeamSearch } from "./team-search";

const team = {
  team_id: "AARAMBHCS070", team_name: "Cyber Spartans", team_leader: "Anshul Jain",
  leader_email: "2601410019@krmu.edu.in", leader_phone: "9310431361",
  member_details: [{ name: "Netra Gupta", roll: "2601410051", phone: "9819287957", member_id: "AARAMBHCS07065B" }],
};

describe("coordinator team search", () => {
  it("matches partial team id", () => expect(matchesTeamSearch(team, "cs07")).toBe(true));
  it("matches half team name", () => expect(matchesTeamSearch(team, "spart")).toBe(true));
  it("matches partial member name", () => expect(matchesTeamSearch(team, "netr")).toBe(true));
  it("matches partial phone", () => expect(matchesTeamSearch(team, "98192")).toBe(true));
  it("matches roll", () => expect(matchesTeamSearch(team, "2601410051")).toBe(true));
  it("matches words in any order", () => expect(matchesTeamSearch(team, "gupta cyber")).toBe(true));
  it("rejects unrelated text", () => expect(matchesTeamSearch(team, "titans")).toBe(false));
});
