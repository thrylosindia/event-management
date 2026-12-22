import { exportBrandedTable, Column } from "./branded-pdf";

export interface CriterionDef {
  id: string;
  name: string;
  max_marks: number;
}

export interface MarksheetRow {
  team_id: string;
  team_name: string;
  team_leader?: string | null;
  manager_email?: string | null;
  /** criterion_id -> marks */
  marks: Record<string, number>;
  remarks?: string | null;
}

const total = (row: MarksheetRow, criteria: CriterionDef[]) =>
  criteria.reduce((sum, c) => sum + (Number(row.marks[c.id]) || 0), 0);

/** Branded, rank-sorted evaluation marksheet. */
export async function exportMarksheetPdf(opts: {
  title?: string;
  subtitle?: string;
  criteria: CriterionDef[];
  rows: MarksheetRow[];
  fileName?: string;
}) {
  const { criteria, rows } = opts;
  const ranked = [...rows].sort((a, b) => total(b, criteria) - total(a, criteria));
  const maxTotal = criteria.reduce((s, c) => s + (Number(c.max_marks) || 0), 0);

  const columns: Column[] = [
    { key: "rank", label: "#", weight: 4, align: "center" },
    { key: "team_id", label: "Team ID", weight: 15, align: "left", bold: true },
    { key: "team_name", label: "Team", weight: 22, align: "left" },
    ...criteria.map((c) => ({
      key: c.id,
      label: `${c.name} (${c.max_marks})`,
      weight: 10,
      align: "center" as const,
    })),
    { key: "total", label: `Total (${maxTotal})`, weight: 10, align: "center" as const },
  ];

  const tableRows = ranked.map((row, i) => {
    const r: Record<string, string> = {
      rank: String(i + 1),
      team_id: row.team_id,
      team_name: row.team_name || "",
      total: String(total(row, criteria)),
    };
    criteria.forEach((c) => { r[c.id] = String(Number(row.marks[c.id]) || 0); });
    return r;
  });

  await exportBrandedTable({
    title: opts.title || "Presentation Evaluation Marksheet",
    subtitle: opts.subtitle,
    columns,
    rows: tableRows,
    emphasizeLast: true,
    orientation: criteria.length > 4 ? "landscape" : "portrait",
    fileName: opts.fileName || "aarambhathon-marksheet.pdf",
  });
}

export interface TeamPdfRow {
  team_id: string;
  team_name: string;
  team_leader?: string | null;
  leader_email?: string | null;
  leader_phone?: string | null;
  members?: number;
  room_number?: string | null;
}

/** Branded team roster export. */
export async function exportTeamsPdf(rows: TeamPdfRow[], opts?: { title?: string; subtitle?: string; fileName?: string }) {
  const columns: Column[] = [
    { key: "sn", label: "#", weight: 4, align: "center" },
    { key: "team_id", label: "Team ID", weight: 16, bold: true },
    { key: "team_name", label: "Team Name", weight: 20 },
    { key: "team_leader", label: "Team Leader", weight: 18 },
    { key: "leader_email", label: "Leader Email", weight: 22 },
    { key: "members", label: "Members", weight: 8, align: "center" },
    { key: "room_number", label: "Room", weight: 8, align: "center" },
  ];

  await exportBrandedTable({
    title: opts?.title || "Registered Teams",
    subtitle: opts?.subtitle || `${rows.length} teams`,
    columns,
    rows: rows.map((t, i) => ({
      sn: String(i + 1),
      team_id: t.team_id,
      team_name: t.team_name || "",
      team_leader: t.team_leader || "",
      leader_email: t.leader_email || "",
      members: String(t.members ?? ""),
      room_number: t.room_number || "—",
    })),
    orientation: "landscape",
    fileName: opts?.fileName || "aarambhathon-teams.pdf",
  });
}
