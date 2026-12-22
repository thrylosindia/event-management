export type Room = { name: string; capacity: number; active?: boolean };
export type Team = { team_id: string };

/** Fill active rooms in order, never exceeding capacity. Teams are placed in Team ID order. */
export function allocateRooms<T extends Team>(teams: T[], rooms: Room[]) {
  const left = rooms.filter((r) => r.active !== false).map((r) => ({ name: r.name, left: Math.max(0, r.capacity | 0) }));
  const plan: { team: T; room: string }[] = [];
  const unplaced: T[] = [];
  for (const t of [...teams].sort((a, b) => a.team_id.localeCompare(b.team_id, undefined, { numeric: true }))) {
    const r = left.find((x) => x.left > 0);
    if (!r) { unplaced.push(t); continue; }
    r.left--;
    plan.push({ team: t, room: r.name });
  }
  return { plan, unplaced };
}
