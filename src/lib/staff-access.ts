export type StaffRow = { portal: string; sections?: string[] | null };

export type StaffAccess = { role: "coordinator" | "team-manager" | "attendance" | "none"; sections: string[] | "all" };

/** Resolve what a signed-in staff member may open. Only coordinators (or root/admin) get every section. */
export function resolveStaffAccess(rows: StaffRow[], opts: { isAdmin?: boolean; isRoot?: boolean } = {}): StaffAccess {
  if (opts.isRoot || rows.some((r) => r.portal === "coordinator")) return { role: "coordinator", sections: "all" };
  const tm = rows.find((r) => r.portal === "team-manager");
  if (tm) return { role: "team-manager", sections: [...(tm.sections || [])] };
  if (rows.some((r) => r.portal === "attendance")) return { role: "attendance", sections: ["attendance"] };
  if (opts.isAdmin) return { role: "coordinator", sections: "all" };
  return { role: "none", sections: [] };
}

export function canOpenSection(access: StaffAccess, section: string): boolean {
  return access.sections === "all" || access.sections.includes(section);
}

/** Portals whose OTP sign-in may grant the admin role. */
export const ADMIN_GRANTING_PORTALS = ["coordinator"] as const;
export const portalGrantsAdmin = (portal?: string | null) => !portal || (ADMIN_GRANTING_PORTALS as readonly string[]).includes(portal);
