import { confirmDialog, promptDialog } from "@/lib/dialogs";
import { useCallback, useEffect, useMemo, useState } from "react";
import {
  BarChart3, Camera, Check, ChevronRight, Copy, ImagePlus, LogOut, MonitorPlay,
  QrCode, Radio, RefreshCw, RotateCcw, Shield, Square, Tv2, UserRound, Users, Wifi,
  WifiOff, X, Zap,
} from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Card } from "@/components/ui/card";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { useToast } from "@/hooks/use-toast";
import OtpLogin from "@/components/OtpLogin";
import { uploadToStorage } from "@/lib/telegram-upload";
import {
  BROADCAST_ROLES, BroadcastState, SCENES, can,
  clearAllGraphics, formatDuration, isCameraOnline, obsControl, patchBroadcastState,
  setBlackout, setCameraLayout, setGraphicVisible, startCountdown, stopCountdown, takeScene,
  useBroadcastAudit, useBroadcastState, useCameras, useObs,
} from "@/lib/broadcast";
import { Clock, Film, Layers, ListChecks, Play, Trash2, Video } from "lucide-react";
import logo from "@/assets/aarambhathon-logo.png";
import RankingsPanel from "@/components/broadcast/RankingsPanel";

const GRAPHICS = [
  ["liveBug", "LIVE BUG"], ["lowerThird", "LOWER THIRD"], ["speaker", "SPEAKER"], ["session", "SESSION"],
  ["countdown", "COUNTDOWN"], ["qr", "QR"], ["statistics", "STATISTICS"], ["announcement", "ANNOUNCEMENT"],
  ["sponsor", "SPONSOR"], ["ticker", "TICKER"], ["fullscreen", "FULLSCREEN"], ["ranking", "RANKINGS"],
] as const;

type ManagedCamera = {
  id: string;
  slot: number;
  name: string;
  operator_name: string | null;
  operator_email?: string | null;
  assigned_operator_name: string | null;
  assigned_operator_email: string | null;
  scene_name: string | null;
  device_name: string | null;
  is_live: boolean;
  streaming: boolean;
  mic_muted: boolean;
  fps: number | null;
  resolution: string | null;
  battery: number | null;
  network: string | null;
  facing: string | null;
  last_seen: string | null;
  enabled: boolean;
  access_code: string;
  claimed_at: string | null;
  claim_expires_at: string | null;
};

function useStaff() {
  const [checking, setChecking] = useState(true);
  const [allowed, setAllowed] = useState(false);
  const [email, setEmail] = useState("");
  const [role, setRole] = useState("super");
  useEffect(() => {
    let alive = true;
    supabase.auth.getSession().then(async ({ data }) => {
      if (!alive) return;
      const session = data.session;
      if (!session) { setChecking(false); return; }
      setEmail(session.user.email || "");
      const { data: access, error } = await supabase.rpc("get_my_broadcast_access" as any);
      if (alive) {
        setAllowed(!error && Boolean((access as any)?.allowed));
        setRole((access as any)?.role || "super");
      }
      setChecking(false);
    });
    return () => { alive = false; };
  }, []);
  return { checking, allowed, email, role };
}

function StatusPill({ ok, label }: { ok: boolean; label: string }) {
  return (
    <span className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-[10px] font-bold uppercase tracking-wider ${ok ? "border-emerald-400/20 bg-emerald-400/10 text-emerald-300" : "border-amber-400/20 bg-amber-400/10 text-amber-300"}`}>
      <span className={`h-1.5 w-1.5 rounded-full ${ok ? "bg-emerald-400" : "bg-amber-400"}`} />{label}
    </span>
  );
}

export default function BroadcastControlRoom() {
  const staff = useStaff();
  if (staff.checking) return <div className="min-h-screen grid place-items-center bg-[#050608] text-white"><RefreshCw className="h-5 w-5 animate-spin text-primary" /></div>;
  if (!staff.allowed) return <OtpLogin title="Aarambhathon Broadcast Control" redirectTo="/directors-coordinator-manager" portal="broadcast" />;
  return <ControlRoom email={staff.email} role={staff.role} />;
}

function ControlRoom({ email, role }: { email: string; role: string }) {
  const { state, connected } = useBroadcastState();
  const { cameras, reloadCameras } = useCameras();
  const { obs, obsConnected } = useObs();
  const { toast } = useToast();
  const [tab, setTab] = useState("production");
  const [lowerName, setLowerName] = useState(state.lowerThird.name);
  const [lowerDesignation, setLowerDesignation] = useState(state.lowerThird.designation);
  const [lowerOrg, setLowerOrg] = useState(state.lowerThird.organization);
  const [announce, setAnnounce] = useState(state.announcement.message);
  const [qr, setQr] = useState(state.qr.url);
  const [qrTitle, setQrTitle] = useState(state.qr.title);
  const [youtubeId, setYoutubeId] = useState(state.youtube.videoId);
  const [ticker, setTicker] = useState(state.ticker.messages.join("\n"));
  const [speakerPhoto, setSpeakerPhoto] = useState(state.speaker.photoUrl);
  const [speakerName, setSpeakerName] = useState(state.speaker.name);
  const [speakerDesignation, setSpeakerDesignation] = useState(state.speaker.designation);
  const [speakerOrganization, setSpeakerOrganization] = useState(state.speaker.organization);
  const [announcementStyle, setAnnouncementStyle] = useState(state.announcement.style);
  const [liveBugLabel, setLiveBugLabel] = useState(state.liveBug.label);
  const [busy, setBusy] = useState<string | null>(null);
  const [staffRows, setStaffRows] = useState<any[]>([]);
  const [newStaff, setNewStaff] = useState("");
  const [selectedStaffRole, setSelectedStaffRole] = useState("director");
  const [assetUrl, setAssetUrl] = useState("");
  const [statText, setStatText] = useState(state.statistics.items.map(i => `${i.label}|${i.value}|${i.unit || ""}`).join("\n"));
  const [managedCameras, setManagedCameras] = useState<ManagedCamera[]>([]);
  const [cameraEdits, setCameraEdits] = useState<Record<string, { name: string; email: string }>>({});
  const [cameraBusy, setCameraBusy] = useState<string | null>(null);
  const [sessionTitle, setSessionTitle] = useState(state.session.title);
  const [sessionSubtitle, setSessionSubtitle] = useState(state.session.subtitle);
  const [sessionTime, setSessionTime] = useState(state.session.time);
  const [sessionRoom, setSessionRoom] = useState(state.session.room);
  const [sponsorName, setSponsorName] = useState(state.sponsor.name);
  const [sponsorTier, setSponsorTier] = useState(state.sponsor.tier);
  const [sponsorLogo, setSponsorLogo] = useState(state.sponsor.logoUrl);
  const [sponsorMessage, setSponsorMessage] = useState(state.sponsor.message);
  const [countdownLabel, setCountdownLabel] = useState(state.countdown.label);
  const [countdownMinutes, setCountdownMinutes] = useState("5");
  const [cardTitle, setCardTitle] = useState(state.fullscreen.title);
  const [cardSubtitle, setCardSubtitle] = useState(state.fullscreen.subtitle);
  const [tickerSpeed, setTickerSpeed] = useState(String(state.ticker.speedSec));
  const [layoutMode, setLayoutMode] = useState<"two" | "four" | "five">(
    state.cameraLayout.mode === "single" ? "two" : state.cameraLayout.mode,
  );
  const [layoutSlots, setLayoutSlots] = useState<number[]>(state.cameraLayout.slots.length > 1 ? state.cameraLayout.slots : [1, 2, 3, 4, 5]);
  const [layoutPrimary, setLayoutPrimary] = useState(state.cameraLayout.primary || 1);
  const { auditRows } = useBroadcastAudit(80);

  const roles = [role];
  const canCamera = can(roles, "cameras");
  const canScenes = can(roles, "scenes");
  const canGraphics = can(roles, "graphics") || role === "coordinator";
  const canData = can(roles, "data");
  const canAssets = can(roles, "assets");
  const canEvent = can(roles, "event");
  const canStaff = role === "super";

  useEffect(() => {
    setLowerName(state.lowerThird.name); setLowerDesignation(state.lowerThird.designation); setLowerOrg(state.lowerThird.organization);
    setAnnounce(state.announcement.message); setQr(state.qr.url); setQrTitle(state.qr.title); setYoutubeId(state.youtube.videoId);
    setTicker(state.ticker.messages.join("\n")); setSpeakerName(state.speaker.name); setSpeakerPhoto(state.speaker.photoUrl); setSpeakerDesignation(state.speaker.designation); setSpeakerOrganization(state.speaker.organization); setAnnouncementStyle(state.announcement.style); setLiveBugLabel(state.liveBug.label);
    setStatText(state.statistics.items.map(i => `${i.label}|${i.value}|${i.unit || ""}`).join("\n"));
  }, [state.lowerThird, state.announcement.message, state.qr.url, state.qr.title, state.youtube.videoId, state.ticker.messages, state.speaker.name, state.speaker.photoUrl, state.statistics.items]);

  const run = async (key: string, fn: () => Promise<any>) => {
    setBusy(key);
    try { await fn(); toast({ title: "Broadcast updated", description: key }); }
    catch (e: any) { toast({ title: "Broadcast action failed", description: e?.message || "Try again", variant: "destructive" }); }
    finally { setBusy(null); }
  };

  const take = (scene: string, camera?: number) => run(`Take ${scene}`, () => takeScene(state, scene, { camera: camera ?? undefined, actor: email }).then(() => undefined));

  const layoutSize = layoutMode === "two" ? 2 : layoutMode === "four" ? 4 : 5;
  const updateLayoutSlot = (index: number, slot: number) => setLayoutSlots((current) => {
    const next = [...current];
    next[index] = slot;
    return next;
  });
  const prepareLayout = () => run(`Prepare ${layoutMode}-camera layout`, () =>
    setCameraLayout(state, layoutMode, layoutSlots.slice(0, layoutSize), layoutPrimary, email).then(() => undefined));
  const takeLayout = () => run(`Take ${layoutMode}-camera layout`, async () => {
    const next = await setCameraLayout(state, layoutMode, layoutSlots.slice(0, layoutSize), layoutPrimary, email);
    await takeScene(next, layoutMode === "two" ? "06 — TWO CAMERA" : "07 — CAMERA WALL", { camera: layoutPrimary, actor: email });
  });

  const showGraphic = (key: any, visible: boolean) => run(`${visible ? "Show" : "Hide"} ${key}`, async () => {
    const patch: any = {};
    if (key === "lowerThird") patch.lowerThird = { name: lowerName, designation: lowerDesignation, organization: lowerOrg };
    if (key === "announcement") patch.announcement = { message: announce, title: "ANNOUNCEMENT", style: announcementStyle };
    if (key === "qr") patch.qr = { url: qr, title: qrTitle, subtitle: state.qr.subtitle, cta: state.qr.cta };
    if (key === "ticker") patch.ticker = { messages: ticker.split("\n").map(x => x.trim()).filter(Boolean), speedSec: Math.max(8, Number(tickerSpeed) || 30) };
    if (key === "speaker") patch.speaker = { name: speakerName, designation: speakerDesignation, organization: speakerOrganization, photoUrl: speakerPhoto };
    if (key === "session") patch.session = { title: sessionTitle, subtitle: sessionSubtitle, time: sessionTime, room: sessionRoom };
    if (key === "sponsor") patch.sponsor = { tier: sponsorTier || "TITLE SPONSOR", name: sponsorName, logoUrl: sponsorLogo, message: sponsorMessage, website: state.sponsor.website };
    if (key === "fullscreen") patch.fullscreen = { title: cardTitle, subtitle: cardSubtitle, imageUrl: state.fullscreen.imageUrl };
    if (key === "liveBug") patch.liveBug = { label: liveBugLabel || "AARAMBHATHON LIVE" };
    if (key === "statistics") patch.statistics = {
      title: state.statistics.title, mode: state.statistics.mode,
      items: statText.split("\n").map(line => line.trim()).filter(Boolean).map(line => { const [label, value, unit] = line.split("|"); return { label: label?.trim() || "", value: value?.trim() || "", unit: unit?.trim() || "" }; }).filter(x => x.label && x.value),
    };
    const contentMissing = (key === "lowerThird" && !lowerName.trim()) ||
      (key === "speaker" && !speakerName.trim()) ||
      (key === "announcement" && !announce.trim()) ||
      (key === "qr" && !qr.trim()) ||
      (key === "session" && !sessionTitle.trim()) ||
      (key === "sponsor" && !sponsorName.trim() && !sponsorLogo.trim()) ||
      (key === "fullscreen" && !cardTitle.trim() && !state.fullscreen.imageUrl) ||
      (key === "statistics" && patch.statistics.items.length === 0);
    if (visible && contentMissing) throw new Error("Add the graphic content before putting it on air.");
    if (Object.keys(patch).length) await patchBroadcastState(state, patch, email);
    await setGraphicVisible({ ...state, ...patch } as BroadcastState, key, visible, {}, email);
  });

  const loadStaff = useCallback(async () => {
    const { data, error } = await supabase.from("broadcast_staff" as any).select("id,email,label,role,enabled,created_at,updated_at").order("email");
    if (error) toast({ title: "Could not load broadcast staff", description: error.message, variant: "destructive" });
    else setStaffRows(data || []);
  }, [toast]);

  const loadCameraManagement = useCallback(async () => {
    if (!canCamera) return;
    const { data, error } = await supabase.rpc("get_broadcast_camera_management" as any);
    if (error) { toast({ title: "Could not load camera codes", description: error.message, variant: "destructive" }); return; }
    const rows = (Array.isArray(data) ? data : []) as ManagedCamera[];
    setManagedCameras(rows);
    setCameraEdits(prev => {
      const next = { ...prev };
      rows.forEach(c => { if (!next[c.id]) next[c.id] = { name: c.assigned_operator_name || c.operator_name || "", email: c.assigned_operator_email || c.operator_email || "" }; });
      return next;
    });
  }, [canCamera, toast]);

  useEffect(() => { if (tab === "staff" && canStaff) void loadStaff(); }, [tab, canStaff, loadStaff]);
  useEffect(() => { if (tab === "cameras" && canCamera) void loadCameraManagement(); }, [tab, canCamera, loadCameraManagement]);

  const addStaff = async () => {
    const clean = newStaff.trim().toLowerCase();
    if (!clean || !clean.includes("@")) { toast({ title: "Enter a valid staff email", variant: "destructive" }); return; }
    setBusy("Grant staff");
    const { error } = await supabase.rpc("manage_broadcast_staff" as any, { _email: clean, _label: clean.split("@")[0], _role: selectedStaffRole, _enabled: true } as any);
    if (error) toast({ title: "Staff update failed", description: error.message, variant: "destructive" });
    else { toast({ title: "Broadcast access granted", description: `${clean} • ${BROADCAST_ROLES.find(r => r.key === selectedStaffRole)?.label}` }); setNewStaff(""); await loadStaff(); }
    setBusy(null);
  };

  const updateStaff = async (row: any, nextRole: string, enabled = row.enabled) => {
    const { error } = await supabase.rpc("manage_broadcast_staff" as any, { _email: row.email, _label: row.label, _role: nextRole, _enabled: enabled } as any);
    if (error) toast({ title: "Staff update failed", description: error.message, variant: "destructive" }); else await loadStaff();
  };

  const updateCameraAssignment = async (cam: ManagedCamera) => {
    const edit = cameraEdits[cam.id] || { name: "", email: "" };
    setCameraBusy(cam.id);
    try {
      const { error } = await supabase.rpc("assign_broadcast_camera" as any, { _camera_id: cam.id, _operator_name: edit.name, _operator_email: edit.email } as any);
      if (error) throw error;
      toast({ title: `CAM ${String(cam.slot).padStart(2, "0")} assigned`, description: edit.name || "Operator cleared" });
      await loadCameraManagement();
    } catch (e: any) { toast({ title: "Camera assignment failed", description: e?.message || "Try again", variant: "destructive" }); }
    finally { setCameraBusy(null); }
  };

  const rotateCameraCode = async (cam: ManagedCamera) => {
    if (!await confirmDialog(`Rotate the code for CAM ${String(cam.slot).padStart(2, "0")}? The old code will stop working immediately.`)) return;
    setCameraBusy(cam.id);
    try {
      const { data, error } = await supabase.rpc("rotate_broadcast_camera_code" as any, { _camera_id: cam.id } as any);
      if (error) throw error;
      await navigator.clipboard?.writeText((data as any)?.access_code || "");
      toast({ title: "Camera code rotated", description: `${(data as any)?.access_code || "New code ready"} • copied to clipboard` });
      await loadCameraManagement();
    } catch (e: any) { toast({ title: "Could not rotate code", description: e?.message || "Try again", variant: "destructive" }); }
    finally { setCameraBusy(null); }
  };

  const releaseCamera = async (cam: ManagedCamera) => {
    if (!await confirmDialog(`Release CAM ${String(cam.slot).padStart(2, "0")} from the current phone?`)) return;
    setCameraBusy(cam.id);
    try {
      const { error } = await supabase.rpc("release_broadcast_camera" as any, { _camera_id: cam.id } as any);
      if (error) throw error;
      toast({ title: "Camera released" }); await loadCameraManagement(); await reloadCameras();
    } catch (e: any) { toast({ title: "Could not release camera", description: e?.message || "Try again", variant: "destructive" }); }
    finally { setCameraBusy(null); }
  };

  const copyText = useCallback(async (text: string): Promise<boolean> => {
    if (!text) return false;

    // Prefer the synchronous copy path first because Safari preserves the
    // button's user gesture more reliably here than after an awaited promise.
    try {
      const textarea = document.createElement("textarea");
      textarea.value = text;
      textarea.setAttribute("readonly", "");
      textarea.style.position = "fixed";
      textarea.style.left = "-10000px";
      textarea.style.top = "0";
      textarea.style.opacity = "0";
      document.body.appendChild(textarea);
      textarea.focus();
      textarea.select();
      textarea.setSelectionRange(0, text.length);
      const copied = document.execCommand("copy");
      textarea.remove();
      if (copied) return true;
    } catch {
      // Continue to the modern Clipboard API.
    }

    try {
      if (navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(text);
        return true;
      }
    } catch {
      // Manual fallback is handled by the caller.
    }

    return false;
  }, []);

  const getReceiverUrl = useCallback((cam: ManagedCamera) => {
    const params = new URLSearchParams({
      cameraId: cam.id,
      code: cam.access_code,
      clean: "1",
    });
    return `${window.location.origin}/broadcast/camera-receiver?${params.toString()}`;
  }, []);

  const copyCode = useCallback(async (code: string) => {
    const copied = await copyText(code);
    if (copied) {
      toast({ title: "Camera code copied" });
      return;
    }
    await promptDialog("Copy this camera code with ⌘C / Ctrl+C:", code);
  }, [copyText, toast]);

  const copyReceiverUrl = useCallback(async (cam: ManagedCamera) => {
    const url = getReceiverUrl(cam);
    const copied = await copyText(url);
    if (copied) {
      toast({
        title: `OBS URL copied — CAM ${String(cam.slot).padStart(2, "0")}`,
        description: "Paste it into OBS → Sources → Browser.",
      });
      return;
    }
    await promptDialog(
      "Automatic copy was blocked. Copy this exact OBS Browser Source URL with ⌘C / Ctrl+C:",
      url,
    );
  }, [copyText, getReceiverUrl, toast]);

  const onlineCount = cameras.filter(isCameraOnline).length;
  const currentScene = obs?.current_scene || state.programScene;
  const currentCamera = state.programCamera ? `CAM ${String(state.programCamera).padStart(2, "0")}` : "—";
  const activeGraphics = useMemo(() => GRAPHICS.filter(([key]) => Boolean((state as any)[key]?.visible)).length, [state]);

  useEffect(() => {
    const down = (e: KeyboardEvent) => {
      if ((e.target as HTMLElement)?.matches?.("input,textarea,[contenteditable=true],select")) return;
      const map: Record<string, number> = { "1": 1, "2": 2, "3": 3, "4": 4, "5": 5 };
      if (map[e.key]) { e.preventDefault(); const cam = cameras.find(c => c.slot === map[e.key]); if (cam) void take(cam.scene_name || SCENES[map[e.key] - 1], cam.slot); }
      if (e.code === "Space") { e.preventDefault(); void take(state.previewScene, state.previewCamera ?? undefined); }
      if (e.key.toLowerCase() === "b") void run("Blackout", () => setBlackout(state, !state.blackout, email));
      if (e.key.toLowerCase() === "l") void showGraphic("lowerThird", !state.lowerThird.visible);
      if (e.key.toLowerCase() === "q") void showGraphic("qr", !state.qr.visible);
    };
    window.addEventListener("keydown", down);
    return () => window.removeEventListener("keydown", down);
  }, [state, cameras, email, lowerName, lowerDesignation, lowerOrg, qr, qrTitle, announce, statText, ticker, speakerName, speakerPhoto]);

  return (
    <div className="min-h-screen bg-[#06070a] text-foreground">
      <header className="sticky top-0 z-30 border-b border-white/10 bg-[#06070a]/95 backdrop-blur-xl">
        <div className="flex min-h-16 items-center justify-between gap-4 px-4 lg:px-6">
          <div className="flex items-center gap-3"><img src={logo} className="h-9 w-9 object-contain" alt="Aarambhathon" /><div><p className="text-sm font-black tracking-[.18em]">AARAMBHATHON</p><p className="text-[9px] uppercase tracking-[.32em] text-white/40">Broadcast Control</p></div></div>
          <div className="hidden items-center gap-2 md:flex"><StatusPill ok={obsConnected} label={obsConnected ? "OBS Connected" : "OBS Offline"} /><StatusPill ok={connected} label={connected ? "Realtime" : "Realtime reconnecting"} /><StatusPill ok={onlineCount > 0} label={`${onlineCount}/${Math.max(cameras.length, 5)} Cameras`} /></div>
          <div className="flex items-center gap-2"><Button variant="ghost" size="sm" onClick={() => window.open("/tv", "_blank")} className="text-white/70"><Tv2 className="mr-2 h-4 w-4" /> TV</Button><Button variant="ghost" size="sm" onClick={() => supabase.auth.signOut()} className="text-white/50"><LogOut className="h-4 w-4" /></Button></div>
        </div>
      </header>

      <main className="mx-auto max-w-[1700px] p-4 lg:p-6">
        <div className="mb-5 grid gap-3 md:grid-cols-4">
          <Card className="rounded-2xl border-white/10 bg-white/[.025] p-4"><p className="text-[9px] uppercase tracking-[.25em] text-white/35">Program</p><p className="mt-1 text-lg font-black">{currentScene}</p><p className="mt-1 text-xs text-white/45">{currentCamera} • {obsConnected ? "OBS connected" : "OBS offline"}</p></Card>
          <Card className="rounded-2xl border-white/10 bg-white/[.025] p-4"><p className="text-[9px] uppercase tracking-[.25em] text-white/35">Preview</p><p className="mt-1 text-lg font-black">{state.previewScene}</p><p className="mt-1 text-xs text-white/45">{state.previewCamera ? `CAM ${String(state.previewCamera).padStart(2, "0")}` : "No camera selected"}</p></Card>
          <Card className="rounded-2xl border-white/10 bg-white/[.025] p-4"><p className="text-[9px] uppercase tracking-[.25em] text-white/35">On-air graphics</p><p className="mt-1 text-lg font-black">{activeGraphics} active</p><p className="mt-1 text-xs text-white/45">Realtime broadcast state</p></Card>
          <Card className="rounded-2xl border-white/10 bg-white/[.025] p-4"><p className="text-[9px] uppercase tracking-[.25em] text-white/35">Operator</p><p className="mt-1 truncate text-sm font-black">{email}</p><p className="mt-1 text-xs uppercase tracking-wider text-primary">{role}</p></Card>
        </div>

        {/* OBS stream / record / failsafe bar */}
        <Card className="mb-5 rounded-3xl border-white/10 bg-white/[.025] p-4">
          <div className="flex flex-wrap items-center gap-3">
            <div className="mr-auto flex items-center gap-3">
              <Radio className={`h-5 w-5 ${obs?.streaming ? "text-red-400" : "text-white/25"}`} />
              <div>
                <p className="text-[10px] font-bold uppercase tracking-[.3em] text-white/40">OBS output</p>
                <p className="text-sm font-black">
                  {obs?.streaming ? `STREAMING • ${formatDuration(obs.stream_started_at)}` : "Stream idle"}
                  {obs?.recording ? " • RECORDING" : ""}
                </p>
              </div>
              {obsConnected ? <Wifi className="h-4 w-4 text-emerald-400" /> : <WifiOff className="h-4 w-4 text-amber-400" />}
            </div>
            <Button variant={obs?.streaming ? "destructive" : "default"} className="rounded-xl"
              onClick={() => void run(obs?.streaming ? "Stop stream" : "Start stream", () => obs?.streaming ? obsControl.stopStream(email) : obsControl.startStream(email))}>
              <Play className="mr-2 h-4 w-4" /> {obs?.streaming ? "STOP STREAM" : "START STREAM"}
            </Button>
            <Button variant="outline" className="rounded-xl border-white/10"
              onClick={() => void run(obs?.recording ? "Stop record" : "Start record", () => obs?.recording ? obsControl.stopRecord(email) : obsControl.startRecord(email))}>
              <Video className="mr-2 h-4 w-4" /> {obs?.recording ? "STOP REC" : "RECORD"}
            </Button>
            <Button variant="outline" className="rounded-xl border-white/10" onClick={() => void run("Transition", () => obsControl.triggerTransition(email))}>
              <Film className="mr-2 h-4 w-4" /> TRANSITION
            </Button>
            {canGraphics && <Button variant="outline" className="rounded-xl border-white/10" onClick={() => void run("Clear graphics", () => clearAllGraphics(state, email).then(() => undefined))}>
              <Trash2 className="mr-2 h-4 w-4" /> CLEAR ALL
            </Button>}
            {canScenes && <Button variant={state.blackout ? "destructive" : "outline"} className="rounded-xl border-white/10"
              onClick={() => void run("Blackout", () => setBlackout(state, !state.blackout, email).then(() => undefined))}>
              <Square className="mr-2 h-4 w-4" /> {state.blackout ? "RELEASE BLACK" : "BLACKOUT"}
            </Button>}
          </div>
        </Card>

        <Tabs value={tab} onValueChange={setTab} className="space-y-5">
          <TabsList className="h-auto w-full justify-start gap-1 overflow-x-auto rounded-2xl border border-white/10 bg-white/[.025] p-1">
            {canScenes && <TabsTrigger value="production" className="rounded-xl px-4 py-2.5">Production</TabsTrigger>}
            {canGraphics && <TabsTrigger value="graphics" className="rounded-xl px-4 py-2.5">Graphics</TabsTrigger>}
            {canData && <TabsTrigger value="data" className="rounded-xl px-4 py-2.5">Live Data</TabsTrigger>}
            {canAssets && <TabsTrigger value="assets" className="rounded-xl px-4 py-2.5">Assets</TabsTrigger>}
            {canEvent && <TabsTrigger value="event" className="rounded-xl px-4 py-2.5">Event / TV</TabsTrigger>}
            {canGraphics && <TabsTrigger value="rankings" className="rounded-xl px-4 py-2.5">Rankings</TabsTrigger>}
            {canCamera && <TabsTrigger value="cameras" className="rounded-xl px-4 py-2.5"><Camera className="mr-1.5 h-4 w-4" /> Cameras</TabsTrigger>}
            {canStaff && <TabsTrigger value="staff" className="rounded-xl px-4 py-2.5"><Users className="mr-1.5 h-4 w-4" /> Staff</TabsTrigger>}
            <TabsTrigger value="log" className="rounded-xl px-4 py-2.5"><ListChecks className="mr-1.5 h-4 w-4" /> Activity</TabsTrigger>
            <TabsTrigger value="setup" className="rounded-xl px-4 py-2.5"><Layers className="mr-1.5 h-4 w-4" /> Setup</TabsTrigger>
          </TabsList>

          <TabsContent value="production" className="space-y-5">
            <div className="grid gap-5 xl:grid-cols-[1.35fr_.65fr]">
              <Card className="rounded-3xl border-white/10 bg-white/[.025] p-5">
                <div className="flex items-center justify-between"><div><p className="text-[10px] font-bold uppercase tracking-[.3em] text-white/40">Camera switcher</p><h2 className="mt-1 text-xl font-black">Take a shot</h2></div><span className="rounded-full bg-white/5 px-3 py-1 text-[10px] text-white/45">1–5 keyboard shortcuts</span></div>
                <div className="mt-5 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">{cameras.map(cam => <button key={cam.id} type="button" onClick={() => void take(cam.scene_name || `0${cam.slot} — ${cam.name}`, cam.slot)} className={`group overflow-hidden rounded-2xl border p-0 text-left transition ${state.programCamera === cam.slot ? "border-primary/60 bg-primary/10" : "border-white/10 bg-black/20 hover:border-white/20 hover:bg-white/[.04]"}`}><div className="relative aspect-video bg-zinc-950"><div className="absolute left-2 top-2 z-10 rounded-full bg-black/70 px-2 py-1 text-[9px] font-bold">CAM {String(cam.slot).padStart(2, "0")}</div><div className={`absolute right-2 top-2 z-10 h-2 w-2 rounded-full ${isCameraOnline(cam) ? "bg-emerald-400" : "bg-white/20"}`} /><div className="grid h-full place-items-center text-white/15"><Camera className="h-8 w-8" /></div></div><div className="p-3"><p className="text-xs font-black">{cam.name}</p><p className="mt-1 text-[10px] text-white/40">{isCameraOnline(cam) ? "ONLINE" : "OFFLINE"} • {cam.resolution || "—"}</p></div></button>)}</div>
              </Card>
              <Card className="rounded-3xl border-white/10 bg-white/[.025] p-5"><p className="text-[10px] font-bold uppercase tracking-[.3em] text-white/40">Scenes</p><div className="mt-4 space-y-2">{SCENES.map((scene, i) => <div key={scene} className="flex items-center gap-2"><button type="button" onClick={() => void take(scene)} className={`flex-1 rounded-xl border px-3 py-2.5 text-left text-xs font-semibold transition ${state.programScene === scene ? "border-primary/50 bg-primary/10" : "border-white/10 bg-black/10 hover:bg-white/[.04]"}`}><span className="mr-2 text-white/25">{String(i + 1).padStart(2, "0")}</span>{scene.replace(/^\d+ — /, "")}</button><Button size="sm" variant="outline" className="rounded-xl border-white/10" onClick={() => void patchBroadcastState(state, { previewScene: scene }, email)}>NEXT</Button></div>)}</div></Card>
            </div>
            <Card className="rounded-3xl border-primary/20 bg-primary/[.035] p-5">
              <div className="flex flex-col gap-4 xl:flex-row xl:items-end">
                <div className="min-w-[190px]">
                  <p className="text-[10px] font-bold uppercase tracking-[.3em] text-primary">Multi-camera composition</p>
                  <h2 className="mt-1 text-xl font-black">Show cameras together</h2>
                  <div className="mt-3 flex gap-2">{(["two", "four", "five"] as const).map(mode => <Button key={mode} size="sm" variant={layoutMode === mode ? "default" : "outline"} className="rounded-lg border-white/10" onClick={() => setLayoutMode(mode)}>{mode === "two" ? "2-UP" : mode === "four" ? "4-UP" : "5-CAM"}</Button>)}</div>
                </div>
                <div className="grid flex-1 grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-5">
                  {Array.from({ length: layoutSize }, (_, index) => (
                    <label key={index} className="block rounded-xl border border-white/10 bg-black/20 p-2">
                      <span className="text-[9px] font-bold uppercase text-white/35">Frame {index + 1}</span>
                      <select value={layoutSlots[index] || cameras[index]?.slot || 1} onChange={event => updateLayoutSlot(index, Number(event.target.value))} className="mt-1 h-9 w-full rounded-lg border border-white/10 bg-background px-2 text-xs">
                        {cameras.map(camera => <option key={camera.id} value={camera.slot}>CAM {String(camera.slot).padStart(2, "0")} — {camera.name}</option>)}
                      </select>
                    </label>
                  ))}
                </div>
                <label className="block min-w-[150px]">
                  <span className="text-[9px] font-bold uppercase text-white/35">Audio camera</span>
                  <select value={layoutPrimary} onChange={event => setLayoutPrimary(Number(event.target.value))} className="mt-1 h-10 w-full rounded-lg border border-white/10 bg-background px-2 text-xs">
                    {layoutSlots.slice(0, layoutSize).map(slot => <option key={slot} value={slot}>CAM {String(slot).padStart(2, "0")}</option>)}
                  </select>
                </label>
                <div className="flex gap-2"><Button variant="outline" className="rounded-xl border-white/10" onClick={() => void prepareLayout()}>PREVIEW</Button><Button className="rounded-xl" onClick={() => void takeLayout()}><Zap className="mr-2 h-4 w-4" />TAKE LIVE</Button></div>
              </div>
              <p className="mt-3 text-xs text-white/40">Every selected camera remains visible. Only the chosen audio camera is heard to prevent echo.</p>
            </Card>
            <Card className="rounded-3xl border-white/10 bg-white/[.025] p-5"><div className="flex items-center justify-between"><div><p className="text-[10px] font-bold uppercase tracking-[.3em] text-white/40">Fast production</p><p className="mt-1 text-sm text-white/50">OBS handles cameras only; all graphics render on /tv.</p></div><div className="flex gap-2"><Button variant="outline" className="rounded-xl border-white/10" onClick={() => void patchBroadcastState(state, { blackout: !state.blackout }, email)}><Square className="mr-2 h-4 w-4" /> {state.blackout ? "Release Black" : "BLACK"}</Button><Button className="rounded-xl" onClick={() => void take(state.previewScene, state.previewCamera ?? undefined)}><Zap className="mr-2 h-4 w-4" /> TAKE PREVIEW</Button></div></div></Card>
          </TabsContent>

          <TabsContent value="graphics" className="space-y-5">
            <div className="grid gap-5 lg:grid-cols-2 xl:grid-cols-3">
              <Card className="rounded-3xl border-white/10 bg-white/[.025] p-5"><p className="text-[10px] font-bold uppercase tracking-[.3em] text-white/40">Lower third</p><div className="mt-4 space-y-3"><Input value={lowerName} onChange={e => setLowerName(e.target.value)} placeholder="Mr. Utsav Ratan" className="rounded-xl bg-black/20" /><Input value={lowerDesignation} onChange={e => setLowerDesignation(e.target.value)} placeholder="Organiser" className="rounded-xl bg-black/20" /><Input value={lowerOrg} onChange={e => setLowerOrg(e.target.value)} placeholder="Aarambhathon" className="rounded-xl bg-black/20" /><div className="flex gap-2"><Button onClick={() => void showGraphic("lowerThird", true)} className="rounded-xl">SHOW LIVE</Button><Button variant="outline" onClick={() => void showGraphic("lowerThird", false)} className="rounded-xl border-white/10">HIDE</Button></div></div></Card>
              <Card className="rounded-3xl border-white/10 bg-white/[.025] p-5"><p className="text-[10px] font-bold uppercase tracking-[.3em] text-white/40">Speaker</p><div className="mt-4 space-y-3"><Input value={speakerName} onChange={e => setSpeakerName(e.target.value)} placeholder="Speaker name" className="rounded-xl bg-black/20" /><Input value={speakerDesignation} onChange={e => setSpeakerDesignation(e.target.value)} placeholder="Designation" className="rounded-xl bg-black/20" /><Input value={speakerOrganization} onChange={e => setSpeakerOrganization(e.target.value)} placeholder="Organization" className="rounded-xl bg-black/20" /><Input value={speakerPhoto} onChange={e => setSpeakerPhoto(e.target.value)} placeholder="Profile image URL" className="rounded-xl bg-black/20" /><Button onClick={() => void showGraphic("speaker", true)} className="w-full rounded-xl">SHOW SPEAKER</Button><Button variant="outline" onClick={() => void showGraphic("speaker", false)} className="w-full rounded-xl border-white/10">HIDE</Button></div></Card>
              <Card className="rounded-3xl border-white/10 bg-white/[.025] p-5"><p className="text-[10px] font-bold uppercase tracking-[.3em] text-white/40">Announcement</p><Textarea value={announce} onChange={e => setAnnounce(e.target.value)} placeholder="Registrations close in 10 minutes" className="mt-4 min-h-28 rounded-xl bg-black/20" /><div className="mt-3 grid grid-cols-4 gap-1">{(["lower-third", "corner", "fullscreen", "ticker"] as const).map(style => <Button key={style} size="sm" variant={announcementStyle === style ? "default" : "outline"} className="h-8 rounded-lg px-1 text-[9px] uppercase" onClick={() => setAnnouncementStyle(style)}>{style.replace("lower-third", "Lower")}</Button>)}</div><div className="mt-3 flex gap-2"><Button onClick={() => void showGraphic("announcement", true)} className="rounded-xl">SHOW</Button><Button variant="outline" onClick={() => void showGraphic("announcement", false)} className="rounded-xl border-white/10">HIDE</Button></div></Card>
              <Card className="rounded-3xl border-white/10 bg-white/[.025] p-5"><p className="text-[10px] font-bold uppercase tracking-[.3em] text-white/40">QR broadcast</p><Input value={qrTitle} onChange={e => setQrTitle(e.target.value)} placeholder="SCAN TO REGISTER" className="mt-4 rounded-xl bg-black/20" /><Input value={qr} onChange={e => setQr(e.target.value)} placeholder="https://aarambhathon.in/register" className="mt-3 rounded-xl bg-black/20" /><div className="mt-3 flex gap-2"><Button onClick={() => void showGraphic("qr", true)} className="rounded-xl"><QrCode className="mr-2 h-4 w-4" />SHOW</Button><Button variant="outline" onClick={() => void showGraphic("qr", false)} className="rounded-xl border-white/10">HIDE</Button></div></Card>
              <Card className="rounded-3xl border-white/10 bg-white/[.025] p-5"><p className="text-[10px] font-bold uppercase tracking-[.3em] text-white/40">Ticker</p><Textarea value={ticker} onChange={e => setTicker(e.target.value)} className="mt-4 min-h-24 rounded-xl bg-black/20" /><div className="mt-3 flex items-center gap-2"><span className="text-[10px] uppercase tracking-wider text-white/40">Loop seconds</span><Input value={tickerSpeed} onChange={e => setTickerSpeed(e.target.value)} inputMode="numeric" className="h-9 w-24 rounded-xl bg-black/20" /><Button size="sm" variant="outline" className="rounded-xl border-white/10" onClick={() => void run("Ticker speed", () => patchBroadcastState(state, { ticker: { speedSec: Math.max(8, Number(tickerSpeed) || 30) } }, email).then(() => undefined))}>SET SPEED</Button><Button size="sm" variant="outline" className="rounded-xl border-white/10" onClick={() => void run("Ticker motion", () => patchBroadcastState(state, { ticker: { running: !state.ticker.running } }, email).then(() => undefined))}>{state.ticker.running ? "PAUSE" : "RESUME"}</Button></div><div className="mt-3 flex gap-2"><Button onClick={() => void showGraphic("ticker", true)} className="rounded-xl">SHOW</Button><Button variant="outline" onClick={() => void showGraphic("ticker", false)} className="rounded-xl border-white/10">HIDE</Button></div></Card>

              <Card className="rounded-3xl border-white/10 bg-white/[.025] p-5">
                <div className="flex items-center gap-2"><Clock className="h-4 w-4 text-primary" /><p className="text-[10px] font-bold uppercase tracking-[.3em] text-white/40">Countdown</p></div>
                <div className="mt-4 space-y-3">
                  <Input value={countdownLabel} onChange={e => setCountdownLabel(e.target.value)} placeholder="NEXT SESSION STARTS IN" className="rounded-xl bg-black/20" />
                  <div className="flex items-center gap-2">
                    <Input value={countdownMinutes} onChange={e => setCountdownMinutes(e.target.value)} inputMode="numeric" placeholder="5" className="h-10 w-24 rounded-xl bg-black/20" />
                    <span className="text-xs text-white/40">minutes</span>
                    <div className="ml-auto flex gap-1">{[1, 5, 10, 15].map(m => <Button key={m} size="sm" variant="outline" className="rounded-lg border-white/10 px-2 text-[10px]" onClick={() => setCountdownMinutes(String(m))}>{m}m</Button>)}</div>
                  </div>
                  <div className="flex gap-2">
                    <Button className="rounded-xl" onClick={() => void run("Countdown start", () => startCountdown(state, countdownLabel || "NEXT SESSION STARTS IN", Math.max(1, Math.round((Number(countdownMinutes) || 5) * 60)), email).then(() => undefined))}><Play className="mr-2 h-4 w-4" /> START</Button>
                    <Button variant="outline" className="rounded-xl border-white/10" onClick={() => void run("Countdown stop", () => stopCountdown(state, email).then(() => undefined))}>STOP</Button>
                  </div>
                </div>
              </Card>

              <Card className="rounded-3xl border-white/10 bg-white/[.025] p-5">
                <p className="text-[10px] font-bold uppercase tracking-[.3em] text-white/40">Session</p>
                <div className="mt-4 space-y-3">
                  <Input value={sessionTitle} onChange={e => setSessionTitle(e.target.value)} placeholder="Opening Keynote" className="rounded-xl bg-black/20" />
                  <Input value={sessionSubtitle} onChange={e => setSessionSubtitle(e.target.value)} placeholder="Building for Bharat" className="rounded-xl bg-black/20" />
                  <div className="grid grid-cols-2 gap-2">
                    <Input value={sessionTime} onChange={e => setSessionTime(e.target.value)} placeholder="10:30 AM" className="rounded-xl bg-black/20" />
                    <Input value={sessionRoom} onChange={e => setSessionRoom(e.target.value)} placeholder="Main Hall" className="rounded-xl bg-black/20" />
                  </div>
                  <div className="flex gap-2"><Button className="rounded-xl" onClick={() => void showGraphic("session", true)}>SHOW</Button><Button variant="outline" className="rounded-xl border-white/10" onClick={() => void showGraphic("session", false)}>HIDE</Button></div>
                </div>
              </Card>

              <Card className="rounded-3xl border-white/10 bg-white/[.025] p-5">
                <p className="text-[10px] font-bold uppercase tracking-[.3em] text-white/40">Sponsor</p>
                <div className="mt-4 space-y-3">
                  <Input value={sponsorTier} onChange={e => setSponsorTier(e.target.value)} placeholder="TITLE SPONSOR" className="rounded-xl bg-black/20" />
                  <Input value={sponsorName} onChange={e => setSponsorName(e.target.value)} placeholder="Sponsor name" className="rounded-xl bg-black/20" />
                  <Input value={sponsorLogo} onChange={e => setSponsorLogo(e.target.value)} placeholder="Logo image URL" className="rounded-xl bg-black/20" />
                  <Input value={sponsorMessage} onChange={e => setSponsorMessage(e.target.value)} placeholder="Powering Aarambhathon 2026" className="rounded-xl bg-black/20" />
                  <div className="flex gap-2"><Button className="rounded-xl" onClick={() => void showGraphic("sponsor", true)}>SHOW</Button><Button variant="outline" className="rounded-xl border-white/10" onClick={() => void showGraphic("sponsor", false)}>HIDE</Button></div>
                </div>
              </Card>

              <Card className="rounded-3xl border-white/10 bg-white/[.025] p-5">
                <p className="text-[10px] font-bold uppercase tracking-[.3em] text-white/40">Full screen title card</p>
                <div className="mt-4 space-y-3">
                  <Input value={cardTitle} onChange={e => setCardTitle(e.target.value)} placeholder="WELCOME TO AARAMBHATHON" className="rounded-xl bg-black/20" />
                  <Input value={cardSubtitle} onChange={e => setCardSubtitle(e.target.value)} placeholder="Season 2026" className="rounded-xl bg-black/20" />
                  <div className="flex gap-2"><Button className="rounded-xl" onClick={() => void showGraphic("fullscreen", true)}>SHOW</Button><Button variant="outline" className="rounded-xl border-white/10" onClick={() => void showGraphic("fullscreen", false)}>HIDE</Button></div>
                </div>
              </Card>

              <Card className="rounded-3xl border-white/10 bg-white/[.025] p-5"><p className="text-[10px] font-bold uppercase tracking-[.3em] text-white/40">Graphic layers</p><Input value={liveBugLabel} onChange={e => setLiveBugLabel(e.target.value)} placeholder="Live bug label" className="mt-4 rounded-xl bg-black/20" /><div className="mt-3 space-y-2">{GRAPHICS.filter(([key]) => key !== "countdown").map(([key, label]) => { const visible = Boolean((state as any)[key]?.visible); const suppressed = visible && (state.ranking.visible && key !== "ranking" || (state.fullscreen.visible || state.image.visible) && !["fullscreen", "ranking"].includes(key)); return <div key={key} className="flex items-center justify-between gap-2 rounded-xl border border-white/10 bg-black/10 p-3"><div><span className="text-xs font-semibold">{label}</span>{suppressed && <p className="mt-0.5 text-[9px] uppercase text-primary">On, hidden by takeover</p>}</div><Button size="sm" variant={visible ? "default" : "outline"} className="rounded-lg text-[10px]" onClick={() => void showGraphic(key, !visible)}>{visible ? "ON" : "OFF"}</Button></div>; })}</div></Card>
            </div>
          </TabsContent>

          <TabsContent value="data"><div className="grid gap-5 lg:grid-cols-2"><Card className="rounded-3xl border-white/10 bg-white/[.025] p-5"><div className="flex items-center gap-3"><BarChart3 className="h-5 w-5 text-primary" /><div><p className="font-black">Live statistics</p><p className="text-xs text-white/40">One metric per line: Label | Value | Unit</p></div></div><Textarea value={statText} onChange={e => setStatText(e.target.value)} className="mt-4 min-h-64 rounded-2xl bg-black/20 font-mono text-sm" /><div className="mt-3 flex gap-2"><Button onClick={() => void showGraphic("statistics", true)} className="rounded-xl">UPDATE & SHOW</Button><Button variant="outline" onClick={() => void showGraphic("statistics", false)} className="rounded-xl border-white/10">HIDE</Button></div></Card><Card className="rounded-3xl border-white/10 bg-white/[.025] p-5"><p className="text-[10px] font-bold uppercase tracking-widest text-white/40">Live data examples</p><div className="mt-4 space-y-2">{["Participants | 1,250 |", "Teams | 126 |", "Projects | 73 |"].map(x => <div key={x} className="rounded-xl border border-white/10 p-3 font-mono text-sm">{x}</div>)}</div></Card></div></TabsContent>

          <TabsContent value="assets"><div className="grid gap-5 lg:grid-cols-[.8fr_1.2fr]"><Card className="rounded-3xl border-white/10 bg-white/[.025] p-5"><div className="flex items-center gap-3"><ImagePlus className="h-5 w-5 text-primary" /><div><p className="font-black">Broadcast image</p><p className="text-xs text-white/40">Upload or use an existing hosted image.</p></div></div><label className="mt-5 flex cursor-pointer items-center justify-center rounded-2xl border border-dashed border-white/15 bg-white/[.02] p-7 text-sm text-white/55 hover:bg-white/[.04]"><input type="file" accept="image/png,image/jpeg,image/webp" className="hidden" onChange={async e => { const file = e.target.files?.[0]; if (!file) return; await run("Upload image", async () => { const url = await uploadToStorage(file, "broadcast"); setAssetUrl(url); await supabase.from("broadcast_assets" as any).insert({ title: file.name, url, kind: "image", mime_type: file.type, size_bytes: file.size, created_by: email }); }); }} /><span>Choose image from computer</span></label><Input value={assetUrl} onChange={e => setAssetUrl(e.target.value)} placeholder="https://…/image.png" className="mt-4 rounded-xl bg-black/20" /><div className="mt-3 flex gap-2"><Button className="flex-1 rounded-xl" onClick={() => void run("Image live", async () => { if (!assetUrl.trim()) throw new Error("Choose an image first"); await patchBroadcastState(state, { image: { url: assetUrl, visible: true, fit: "contain", title: "" } }, email); })}>SHOW LIVE</Button><Button variant="outline" className="rounded-xl border-white/10" onClick={() => void run("Hide image", () => patchBroadcastState(state, { image: { visible: false } }, email).then(() => undefined))}>HIDE</Button></div></Card><Card className="rounded-3xl border-white/10 bg-white/[.025] p-5"><p className="font-black">Asset library</p><p className="mt-2 text-sm leading-7 text-white/45">Uploaded broadcast assets remain separate from the public TV page and can be reused by authorized production staff.</p></Card></div></TabsContent>

          <TabsContent value="event"><div className="grid gap-5 lg:grid-cols-2"><Card className="rounded-3xl border-white/10 bg-white/[.025] p-5"><p className="font-black">YouTube / TV</p><p className="mt-1 text-xs text-white/40">Set the final YouTube video ID once. /tv only shows the public player.</p><Input value={youtubeId} onChange={e => setYoutubeId(e.target.value)} placeholder="YouTube live video ID" className="mt-4 rounded-xl bg-black/20" /><Button className="mt-3 rounded-xl" onClick={() => void run("YouTube ID", () => patchBroadcastState(state, { youtube: { ...state.youtube, videoId: youtubeId } }, email))}>SAVE VIDEO ID</Button></Card><Card className="rounded-3xl border-white/10 bg-white/[.025] p-5"><p className="font-black">Public TV</p><p className="mt-2 text-sm text-white/45">The public page is intentionally isolated from the control room.</p><Button variant="outline" className="mt-4 rounded-xl border-white/10" onClick={() => window.open("/tv", "_blank")}><MonitorPlay className="mr-2 h-4 w-4" /> OPEN /TV</Button></Card></div></TabsContent>

          <TabsContent value="rankings"><RankingsPanel state={state} email={email} /></TabsContent>

          {canCamera && <TabsContent value="cameras" className="space-y-5">
            <Card className="rounded-3xl border-primary/20 bg-primary/[.035] p-5"><div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between"><div><p className="text-[10px] font-bold uppercase tracking-[.3em] text-primary">Camera operations</p><h2 className="mt-1 text-xl font-black">Phone camera access & assignment</h2><p className="mt-1 text-sm text-white/45">Give each cameraman a private code. The code opens the branded camera page and registers the phone and connects its live WebRTC feed directly to the matching OBS Browser Source.</p></div><Button variant="outline" className="rounded-xl border-white/10" onClick={() => void loadCameraManagement()}><RefreshCw className="mr-2 h-4 w-4" /> Refresh</Button></div></Card>
            <div className="grid gap-5 lg:grid-cols-2 xl:grid-cols-3">{managedCameras.map(cam => { const online = isCameraOnline(cam); const claimed = Boolean(cam.claim_expires_at && new Date(cam.claim_expires_at).getTime() > Date.now()); const edit = cameraEdits[cam.id] || { name: "", email: "" }; return <Card key={cam.id} className="overflow-hidden rounded-3xl border-white/10 bg-white/[.025]"><div className="border-b border-white/10 bg-white/[.02] p-5"><div className="flex items-start justify-between gap-3"><div><div className="flex items-center gap-2"><span className="rounded-lg bg-primary/10 px-2 py-1 text-[10px] font-black text-primary">CAM {String(cam.slot).padStart(2, "0")}</span><span className={`rounded-full px-2 py-1 text-[9px] font-bold ${online ? "bg-emerald-400/10 text-emerald-300" : "bg-white/5 text-white/35"}`}>{online ? "ONLINE" : "OFFLINE"}</span></div><h3 className="mt-2 text-lg font-black">{cam.name}</h3><p className="mt-1 text-xs text-white/40">{cam.scene_name || "No OBS scene"}</p></div><Camera className="h-5 w-5 text-white/20" /></div></div><div className="space-y-4 p-5"><div className="rounded-2xl border border-primary/15 bg-primary/[.045] p-4"><div className="flex items-center justify-between"><div><p className="text-[9px] uppercase tracking-[.25em] text-white/35">Camera code</p><p className="mt-1 font-mono text-lg font-black tracking-wider text-primary">{cam.access_code}</p></div><Button size="icon" variant="ghost" onClick={() => void copyCode(cam.access_code)} aria-label="Copy camera code"><Copy className="h-4 w-4" /></Button></div><p className="mt-2 text-[10px] text-white/35">Share privately with the cameraman. Rotating invalidates the old code.</p></div><div className="grid grid-cols-2 gap-2 text-[10px]"><div className="rounded-xl border border-white/10 bg-black/10 p-3"><p className="text-white/30">Transport</p><p className="mt-1 truncate font-semibold">WebRTC → OBS</p></div><div className="rounded-xl border border-white/10 bg-black/10 p-3"><p className="text-white/30">Signal</p><p className="mt-1 font-semibold">{cam.resolution || "—"} • {cam.fps || "—"} FPS</p></div></div><div><p className="mb-2 text-[10px] font-bold uppercase tracking-wider text-white/40">Assign cameraman</p><Input value={edit.name} onChange={e => setCameraEdits(s => ({ ...s, [cam.id]: { ...edit, name: e.target.value } }))} placeholder="Cameraman name" className="rounded-xl bg-black/20" /><Input value={edit.email} onChange={e => setCameraEdits(s => ({ ...s, [cam.id]: { ...edit, email: e.target.value } }))} placeholder="Email (optional)" type="email" className="mt-2 rounded-xl bg-black/20" /><Button disabled={cameraBusy === cam.id} onClick={() => void updateCameraAssignment(cam)} className="mt-2 w-full rounded-xl">{cameraBusy === cam.id ? "Updating…" : "SAVE ASSIGNMENT"}</Button></div><div className="flex gap-2"><Button variant="outline" className="flex-1 rounded-xl border-white/10" onClick={() => void rotateCameraCode(cam)} disabled={cameraBusy === cam.id}><RotateCcw className="mr-2 h-4 w-4" /> ROTATE</Button><Button variant="outline" className="flex-1 rounded-xl border-white/10" onClick={() => void releaseCamera(cam)} disabled={cameraBusy === cam.id || !claimed}><X className="mr-2 h-4 w-4" /> RELEASE</Button></div><div className="rounded-2xl border border-emerald-400/15 bg-emerald-400/[.04] p-3"><div className="flex items-center justify-between gap-2"><div><p className="text-[9px] font-bold uppercase tracking-[.2em] text-emerald-300/70">OBS Browser Source</p><p className="mt-1 text-[10px] text-white/40">Use this exact URL in OBS → Sources → Browser.</p></div><div className="flex gap-2"><Button variant="outline" size="sm" className="rounded-lg border-white/10" onClick={() => void copyReceiverUrl(cam)}><Copy className="mr-1.5 h-3.5 w-3.5" /> COPY URL</Button><Button variant="outline" size="sm" className="rounded-lg border-white/10" onClick={() => window.open(getReceiverUrl(cam), "_blank", "noopener,noreferrer")}>OPEN</Button></div></div><input readOnly value={getReceiverUrl(cam)} onFocus={e => e.currentTarget.select()} onClick={e => e.currentTarget.select()} className="mt-2 w-full rounded-lg border border-white/10 bg-black/20 px-2.5 py-2 font-mono text-[10px] text-white/70 outline-none" aria-label={`OBS receiver URL for CAM ${String(cam.slot).padStart(2, "0")}`} /></div><div className="flex items-center justify-between text-[10px] text-white/35"><span>{claimed ? "Phone session active" : "No active phone claim"}</span><Button variant="ghost" size="sm" className="h-7 px-2 text-[10px]" onClick={() => window.open(`/presenter-cameraman?code=${encodeURIComponent(cam.access_code)}`, "_blank")}>OPEN CAMERA PAGE</Button></div></div></Card>; })}</div>
          </TabsContent>}

          {canStaff && <TabsContent value="staff"><Card className="rounded-3xl border-white/10 bg-white/[.025] p-5"><div className="flex flex-wrap items-end gap-3"><div className="min-w-[240px] flex-1"><p className="text-xs font-bold text-white/50">Staff email</p><Input value={newStaff} onChange={e => setNewStaff(e.target.value)} placeholder="graphics@aarambhathon.in" className="mt-2 rounded-xl bg-black/20" /></div><div><p className="text-xs font-bold text-white/50">Role</p><select value={selectedStaffRole} onChange={e => setSelectedStaffRole(e.target.value)} className="mt-2 h-10 rounded-xl border border-white/10 bg-black px-3 text-sm">{BROADCAST_ROLES.map(r => <option key={r.key} value={r.key}>{r.label}</option>)}</select></div><Button onClick={() => void addStaff()} disabled={busy === "Grant staff"} className="h-10 rounded-xl">{busy === "Grant staff" ? "Granting…" : "Grant access"}</Button></div><div className="mt-5 overflow-x-auto"><table className="w-full text-left text-sm"><thead className="text-xs uppercase tracking-widest text-white/35"><tr><th className="p-3">Staff</th><th className="p-3">Role</th><th className="p-3">Status</th><th className="p-3">Action</th></tr></thead><tbody>{staffRows.map(r => <tr key={r.id} className="border-t border-white/10"><td className="p-3"><div className="font-semibold">{r.label || r.email.split("@")[0]}</div><div className="text-xs text-white/35">{r.email}</div></td><td className="p-3"><select value={r.role} onChange={e => void updateStaff(r, e.target.value)} className="h-8 rounded-lg border border-white/10 bg-black px-2 text-xs">{BROADCAST_ROLES.map(x => <option key={x.key} value={x.key}>{x.label}</option>)}</select></td><td className="p-3">{r.enabled ? <span className="text-emerald-300">Enabled</span> : <span className="text-white/35">Disabled</span>}</td><td className="p-3"><Button size="sm" variant={r.enabled ? "outline" : "default"} onClick={() => void updateStaff(r, r.role, !r.enabled)} className="rounded-lg">{r.enabled ? "Disable" : "Enable"}</Button></td></tr>)}</tbody></table></div></Card></TabsContent>}
          <TabsContent value="log">
            <Card className="rounded-3xl border-white/10 bg-white/[.025] p-5">
              <div className="flex items-center gap-3"><ListChecks className="h-5 w-5 text-primary" /><div><p className="font-black">Activity log</p><p className="text-xs text-white/40">Every scene take, graphic and camera action, newest first.</p></div></div>
              <div className="mt-4 max-h-[560px] space-y-2 overflow-y-auto pr-1">
                {auditRows.length === 0 && <p className="rounded-xl border border-white/10 bg-black/10 p-4 text-sm text-white/40">No broadcast activity recorded yet.</p>}
                {auditRows.map(r => (
                  <div key={r.id} className="flex items-start gap-3 rounded-xl border border-white/10 bg-black/10 p-3">
                    <ChevronRight className="mt-0.5 h-4 w-4 shrink-0 text-primary/70" />
                    <div className="min-w-0 flex-1">
                      <p className="text-xs font-bold uppercase tracking-wider">{r.action}</p>
                      {r.detail && <p className="truncate text-xs text-white/45">{r.detail}</p>}
                    </div>
                    <div className="shrink-0 text-right text-[10px] text-white/35">
                      <p>{new Date(r.created_at).toLocaleTimeString("en-IN", { timeZone: "Asia/Kolkata" })}</p>
                      <p className="truncate max-w-[160px]">{r.actor || "system"}</p>
                    </div>
                  </div>
                ))}
              </div>
            </Card>
          </TabsContent>

          <TabsContent value="setup" className="space-y-5">
            <Card className="rounded-3xl border-primary/20 bg-primary/[.035] p-5">
              <p className="text-[10px] font-bold uppercase tracking-[.3em] text-primary">Show day setup</p>
              <h2 className="mt-1 text-xl font-black">OBS camera helper &amp; public TV</h2>
              <p className="mt-2 max-w-3xl text-sm leading-7 text-white/50">
                Run the Aarambhathon OBS helper on the production machine. It creates camera scenes and listens for this control room.
                OBS sends the clean camera program to YouTube; the public TV page adds every logo, title, score, QR and ticker.
              </p>
              <ol className="mt-4 max-w-3xl list-decimal space-y-2 pl-5 text-sm text-white/55">
                <li>OBS → Tools → WebSocket Server Settings → enable the server and set a password.</li>
                <li>On the production machine run <span className="font-mono text-primary">tools/aarambhathon-obs-helper/start-helper.command</span>.</li>
                <li>Wait for the OBS badge above to turn green, then take a scene to confirm the link.</li>
                <li>Hand each cameraman their camera code from the Cameras tab — their phone joins its own source automatically.</li>
                <li>Use 2-UP, 4-UP, or 5-CAM in Production to place several phone feeds together. Only the selected audio camera remains audible.</li>
                <li>Confirm OBS Program contains only the clean camera composition before starting the YouTube stream.</li>
                <li>Open <span className="font-semibold text-white/75">/tv</span> separately to confirm all site-rendered graphics.</li>
                <li>After adding or rotating a camera, press <span className="font-semibold text-white/75">Sync cameras into OBS</span> below.</li>
              </ol>
              <div className="mt-4 flex flex-wrap gap-2">
                <Button className="rounded-xl" onClick={() => void run("Sync cameras", () => obsControl.syncCameras(email))}>
                  <Camera className="mr-2 h-4 w-4" /> SYNC CAMERAS INTO OBS
                </Button>
                <Button variant="outline" className="rounded-xl border-white/10" onClick={() => window.open("/tv", "_blank", "noopener,noreferrer")}><MonitorPlay className="mr-2 h-4 w-4" /> OPEN PUBLIC TV</Button>
              </div>
            </Card>

            <Card className="rounded-3xl border-white/10 bg-white/[.025] p-5">
              <p className="font-black">Keyboard shortcuts</p>
              <div className="mt-4 grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
                {[["1 – 5", "Take camera 1 to 5"], ["Space", "Take the preview scene"], ["B", "Blackout / release"], ["L", "Lower third on / off"], ["Q", "QR graphic on / off"]].map(([k, v]) => (
                  <div key={k} className="flex items-center gap-3 rounded-xl border border-white/10 bg-black/10 p-3"><kbd className="rounded-md bg-white/10 px-2 py-1 text-[10px] font-black">{k}</kbd><span className="text-xs text-white/55">{v}</span></div>
                ))}
              </div>
            </Card>
          </TabsContent>
        </Tabs>
      </main>
    </div>
  );
}
