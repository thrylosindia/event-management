import { useState, useEffect, useRef } from "react";
import { useNavigate } from "react-router-dom";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";

import { Dialog, DialogContent } from "@/components/ui/dialog";
import { toast } from "sonner";
import { LogOut, Scan, History, Camera, CheckCircle2, Search, MapPin } from "lucide-react";
import QrCameraScanner from "@/components/QrCameraScanner";

interface MarkResult {
  member_id: string;
  member_name: string;
  team_id: string;
  team_name: string;
  is_present: boolean;
  room: string | null;
  scanned_by: string | null;
  marked_at: string;
}

interface AttendanceRow {
  id: string;
  team_id: string;
  member_id: string | null;
  member_name: string;
  is_present: boolean;
  marked_at: string;
  scanned_by: string | null;
  room: string | null;
}

const AttendanceDashboard = () => {
  const navigate = useNavigate();
  const [scanning, setScanning] = useState(false);
  const [busy, setBusy] = useState(false);
  const [confirmed, setConfirmed] = useState<MarkResult | null>(null);
  const [manualId, setManualId] = useState("");
  const [records, setRecords] = useState<AttendanceRow[]>([]);
  const [teamNames, setTeamNames] = useState<Record<string, string>>({});
  const [search, setSearch] = useState("");
  const [room, setRoom] = useState<string>("");
  const [staffEmail, setStaffEmail] = useState<string>("");
  const lastScanRef = useRef<{ code: string; at: number }>({ code: "", at: 0 });
  const dismissRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    checkAuth();
  }, []);

  const checkAuth = async () => {
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) { navigate("/attendance-login"); return; }
    const { data: roles } = await supabase
      .from("user_roles").select("role").eq("user_id", user.id).eq("role", "admin");
    if (!roles || roles.length === 0) {
      await supabase.auth.signOut();
      navigate("/not-found", { replace: true });
      return;
    }
    setStaffEmail(user.email || "");
    loadMyRoom(user.email || "");
    loadHistory();
  };

  // The room is assigned by the coordinator per scanning admin — never chosen here.
  const loadMyRoom = async (email: string) => {
    if (!email) return;
    const { data } = await supabase
      .from("attendance_staff" as any).select("room").ilike("email", email).limit(1);
    setRoom(((data as any[]) || [])[0]?.room || "");
  };

  const loadHistory = async () => {
    const [{ data: recs }, { data: teams }] = await Promise.all([
      supabase.from("attendance_records").select("*").order("marked_at", { ascending: false }).limit(1000),
      supabase.from("teams").select("team_id, team_name"),
    ]);
    setRecords((recs as any) || []);
    const map: Record<string, string> = {};
    (teams || []).forEach((t: any) => { map[t.team_id] = t.team_name; });
    setTeamNames(map);
  };

  const handleLogout = async () => {
    await supabase.auth.signOut();
    sessionStorage.removeItem("otp_authenticated");
    navigate("/attendance-login");
  };

  // One-step check-in: scanning a QR immediately marks the participant present.
  const checkIn = async (code: string) => {
    const clean = code.trim();
    if (!clean || busy) return;

    // Ignore the same code re-read by the camera within 3 seconds.
    const now = Date.now();
    if (lastScanRef.current.code === clean && now - lastScanRef.current.at < 3000) return;
    lastScanRef.current = { code: clean, at: now };

    setBusy(true);
    try {
      // Codes may arrive as a raw ID or as a verification URL — take the ID either way.
      let id = clean;
      const match = clean.match(/[?&](?:id|member_id)=([^&]+)/i);
      if (match) id = decodeURIComponent(match[1]);

      const { data, error } = await supabase.rpc("mark_member_attendance" as any, {
        _member_id: id,
        _is_present: true,
        _room: room || null,
      } as any);
      if (error) throw error;
      const res = data as any;
      if (!res?.success) { toast.error(res?.error || "Unknown code"); return; }
      setConfirmed(res as MarkResult);
      setManualId("");
      loadHistory();
      // Auto-dismiss so the camera keeps checking people in back-to-back
      // without the operator having to stop and restart the scanner.
      if (dismissRef.current) clearTimeout(dismissRef.current);
      dismissRef.current = setTimeout(() => setConfirmed(null), 2200);
    } catch (e: any) {
      toast.error(e.message || "Check-in failed");
    } finally {
      setBusy(false);
    }
  };

  const filtered = records.filter((r) => {
    const q = search.toLowerCase();
    return !q || r.member_name?.toLowerCase().includes(q) || r.team_id?.toLowerCase().includes(q) ||
      (r.member_id || "").toLowerCase().includes(q) || (r.room || "").toLowerCase().includes(q) ||
      (r.scanned_by || "").toLowerCase().includes(q) || (teamNames[r.team_id] || "").toLowerCase().includes(q);
  });

  return (
    <div className="min-h-screen bg-background p-4">
      <div className="max-w-3xl mx-auto space-y-6">
        <div className="flex items-center justify-between">
          <div>
            <h1 className="text-3xl font-bold">Attendance Scanner</h1>
            <p className="text-sm text-muted-foreground">Scan each participant's personal QR to check them in</p>
          </div>
          <Button onClick={handleLogout} variant="outline">
            <LogOut className="w-4 h-4 mr-2" /> Logout
          </Button>
        </div>

        <Card>
          <CardContent className="p-4 flex flex-wrap items-center gap-3">
            <MapPin className="w-4 h-4 text-primary" />
            <span className="text-sm font-medium">Your room</span>
            <span className={`text-sm px-3 py-1 rounded-full ${room ? "bg-primary/10 text-primary" : "bg-muted text-muted-foreground"}`}>
              {room || "Not assigned"}
            </span>
            <span className="text-xs text-muted-foreground">
              {room
                ? `Every scan by ${staffEmail} is tagged to this room automatically.`
                : "Ask the coordinator to assign you a room — scans will be untagged until then."}
            </span>
          </CardContent>
        </Card>

        <Tabs defaultValue="scanner" className="w-full">
          <TabsList className="grid w-full grid-cols-2">
            <TabsTrigger value="scanner"><Scan className="w-4 h-4 mr-2" />Scanner</TabsTrigger>
            <TabsTrigger value="history"><History className="w-4 h-4 mr-2" />History</TabsTrigger>
          </TabsList>

          <TabsContent value="scanner" className="space-y-4">
            <Card>
              <CardHeader>
                <CardTitle className="text-2xl">Scan Participant QR</CardTitle>
                <CardDescription>Every scan instantly marks that participant present</CardDescription>
              </CardHeader>
              <CardContent className="space-y-4">
                {!scanning ? (
                  <div className="p-8 rounded-xl border-2 border-dashed border-primary/40 text-center bg-primary/5">
                    <Camera className="w-14 h-14 mx-auto mb-3 text-primary" />
                    <p className="text-lg font-medium">Ready to scan</p>
                  </div>
                ) : (
                  <div className="relative border-4 border-primary rounded-xl overflow-hidden">
                    <QrCameraScanner
                      paused={busy}
                      onResult={(value) => checkIn(value)}
                      onError={(err) => console.error("QR Scanner Error:", err)}
                    />
                  </div>
                )}
                <Button onClick={() => setScanning(!scanning)} className="w-full h-12 text-lg" size="lg" variant={scanning ? "outline" : "default"}>
                  <Camera className="w-5 h-5 mr-2" /> {scanning ? "Stop Scanning" : "Start Scanning"}
                </Button>

                <div className="pt-2 border-t space-y-2">
                  <p className="text-sm text-muted-foreground">Camera not working? Enter the participant ID manually.</p>
                  <div className="flex gap-2">
                    <Input
                      placeholder="Participant ID"
                      value={manualId}
                      onChange={(e) => setManualId(e.target.value)}
                      onKeyDown={(e) => { if (e.key === "Enter") checkIn(manualId); }}
                    />
                    <Button variant="outline" onClick={() => checkIn(manualId)} disabled={busy}>Check in</Button>
                  </div>
                </div>
              </CardContent>
            </Card>
          </TabsContent>

          <TabsContent value="history" className="space-y-4">
            <div className="relative">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
              <Input className="pl-9" placeholder="Search participant, ID, team, room or scanner..." value={search} onChange={(e) => setSearch(e.target.value)} />
            </div>
            {filtered.length === 0 ? (
              <Card><CardContent className="p-6 text-center text-muted-foreground">No attendance records yet</CardContent></Card>
            ) : (
              <div className="space-y-2">
                {filtered.map((r) => (
                  <Card key={r.id}>
                    <CardContent className="p-4 flex items-center justify-between gap-3">
                      <div className="min-w-0">
                        <p className="font-semibold truncate">{r.member_name}</p>
                        <p className="text-xs text-muted-foreground truncate">
                          {r.member_id ? `${r.member_id} • ` : ""}{teamNames[r.team_id] || r.team_id} • {new Date(r.marked_at).toLocaleString()}
                        </p>
                        <p className="text-xs text-muted-foreground truncate">
                          Scanned by {r.scanned_by || "—"}{r.room ? ` • Room ${r.room}` : ""}
                        </p>
                      </div>
                      <span className={`text-xs px-2 py-1 rounded-full shrink-0 ${r.is_present ? "bg-secondary/20 text-secondary" : "bg-destructive/20 text-destructive"}`}>
                        {r.is_present ? "Present" : "Absent"}
                      </span>
                    </CardContent>
                  </Card>
                ))}
              </div>
            )}
          </TabsContent>
        </Tabs>
      </div>

      {/* Confirmation popup */}
      <Dialog modal={false} open={!!confirmed} onOpenChange={(o) => { if (!o) setConfirmed(null); }}>
        <DialogContent className="max-w-sm text-center">
          <div className="flex flex-col items-center gap-3 py-4">
            <CheckCircle2 className="w-14 h-14 text-secondary" />
            <p className="text-2xl font-bold">{confirmed?.member_name}</p>
            <p className="text-lg font-semibold text-secondary">Present</p>
            <p className="text-sm text-muted-foreground">
              {confirmed?.marked_at ? new Date(confirmed.marked_at).toLocaleTimeString() : ""}
              {confirmed?.room ? ` • Room ${confirmed.room}` : ""}
            </p>
            <p className="text-xs text-muted-foreground">
              {confirmed?.member_id} • {confirmed?.team_name}
            </p>
            <Button className="w-full mt-2" onClick={() => setConfirmed(null)}>Scan next</Button>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
};

export default AttendanceDashboard;
