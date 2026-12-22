import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { supabase } from "@/integrations/supabase/client";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { toast } from "sonner";
import { LogOut } from "lucide-react";
import CoordinatorDashboard from "./CoordinatorDashboard";
import { resolveStaffAccess } from "@/lib/staff-access";

/**
 * Team manager console. It renders the exact coordinator dashboard — same
 * layout, same features — restricted to the sections the coordinator granted
 * for this staff member (attendance_staff.sections). Coordinators opening this
 * route keep unrestricted access.
 */
const TeamManagerAdmin = () => {
  const navigate = useNavigate();
  const [ready, setReady] = useState(false);
  const [restricted, setRestricted] = useState(true);
  const [sections, setSections] = useState<string[]>([]);
  const [label, setLabel] = useState("Team Manager");

  useEffect(() => { init(); /* eslint-disable-next-line react-hooks/exhaustive-deps */ }, []);

  const init = async () => {
    const { data: { user } } = await supabase.auth.getUser();
    if (!user?.email) { navigate("/team-manager-login"); return; }
    const mail = user.email.toLowerCase();

    const { data: rows } = await supabase
      .from("attendance_staff" as any)
      .select("portal, sections, label")
      .ilike("email", mail);
    const list = (rows as any[]) || [];
    const mine = list.find((r) => r.portal === "team-manager");
    const access = resolveStaffAccess(list);
    const isCoordinator = access.role === "coordinator";

    if (access.role !== "team-manager" && !isCoordinator) {
      await supabase.auth.signOut();
      navigate("/not-found", { replace: true });
      return;
    }

    setRestricted(!!mine);
    setSections((mine?.sections as string[]) || []);
    setLabel((mine?.label as string) || (isCoordinator ? "Coordinator" : "Team Manager"));
    setReady(true);
  };

  const logout = async () => {
    await supabase.auth.signOut();
    navigate("/team-manager-login");
  };

  if (!ready) {
    return <div className="min-h-screen flex items-center justify-center text-muted-foreground">Loading…</div>;
  }

  if (restricted && sections.length === 0) {
    return (
      <div className="min-h-screen flex items-center justify-center px-4">
        <Card className="p-8 max-w-md text-center space-y-3">
          <h1 className="text-xl font-bold">No sections assigned</h1>
          <p className="text-sm text-muted-foreground">
            Your access is active but the coordinator hasn't assigned any dashboard sections yet.
          </p>
          <Button variant="outline" onClick={logout}>
            <LogOut className="mr-2 h-4 w-4" /> Logout
          </Button>
        </Card>
      </div>
    );
  }

  return (
    <CoordinatorDashboard
      portal="team-manager"
      allowedSections={restricted ? sections : undefined}
      loginPath="/team-manager-login"
      title={label}
      badge={restricted ? "MANAGER" : "ADMIN"}
    />
  );
};

export default TeamManagerAdmin;
