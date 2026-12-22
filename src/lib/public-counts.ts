export type PublicCounts = { teams: number; finalists: number; submissions: number };

export function parsePublicCounts(value: unknown): PublicCounts {
  if (!value || typeof value !== "object") throw new Error("Event totals are unavailable");
  const record = value as Record<string, unknown>;
  const count = (key: string) => {
    const n = Number(record[key]);
    if (!Number.isSafeInteger(n) || n < 0) throw new Error("Invalid event totals");
    return n;
  };
  return { teams: count("teams"), finalists: count("finalists"), submissions: count("submissions") };
}