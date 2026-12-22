import { confirmDialog, promptDialog } from "@/lib/dialogs";
import { useCallback, useEffect, useMemo, useState } from "react";
import {
  BarChart3, Camera, Check, ChevronRight, Copy, Eye, ImagePlus, LogOut, MonitorPlay,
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
  BROADCAST_ROLES, BroadcastState, SCENES,
  isCameraOnline, patchBroadcastState, setGraphicVisible, takeScene,
  useBroadcastState, useCameras, useObs,
} from "@/lib/broadcast";
import logo from "@/assets/aarambhathon-logo.png";

const GRAPHICS = [
  ["liveBug", "LIVE BUG"], ["lowerThird", "LOWER THIRD"], ["speaker", "SPEAKER"], ["session", "SESSION"],
  ["countdown", "COUNTDOWN"], ["qr", "QR"], ["statistics", "STATISTICS"], ["announcement", "ANNOUNCEMENT"],
  ["sponsor", "SPONSOR"], ["ticker", "TICKER"], ["fullscreen", "FULLSCREEN"],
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
  const [busy, setBusy] = useState<string | null>(null);
  const [staffRows, setStaffRows] = useState<any[]>([]);
  const [newStaff, setNewStaff] = useState("");
  const [selectedStaffRole, setSelectedStaffRole] = useState("director");
  const [assetUrl, setAssetUrl] = useState("");
  const [statText, setStatText] = useState(state.statistics.items.map(i => `${i.label}|${i.value}|${i.unit || ""}`).join("\n"));
  const [managedCameras, setManagedCameras] = useState<ManagedCamera[]>([]);
  const [cameraEdits, setCameraEdits] = useState<Record<string, { name: string; email: string }>>({});
  const [cameraBusy, setCameraBusy] = useState<string | null>(null);

  const canCamera = ["super", "director", "camera", "coordinator"].includes(role);
  const canStaff = role === "super";

  useEffect(() => {
    setLowerName(state.lowerThird.name); setLowerDesignation(state.lowerThird.designation); setLowerOrg(state.lowerThird.organization);
    setAnnounce(state.announcement.message); setQr(state.qr.url); setQrTitle(state.qr.title); setYoutubeId(state.youtube.videoId);
    setTicker(state.ticker.messages.join("\n")); setSpeakerName(state.speaker.name); setSpeakerPhoto(state.speaker.photoUrl);
    setStatText(state.statistics.items.map(i => `${i.label}|${i.value}|${i.unit || ""}`).join("\n"));
  }, [state.lowerThird, state.announcement.message, state.qr.url, state.qr.title, state.youtube.videoId, state.ticker.messages, state.speaker.name, state.speaker.photoUrl, state.statistics.items]);

  const run = async (key: string, fn: () => Promise<any>) => {
    setBusy(key);
    try { await fn(); toast({ title: "Broadcast updated", description: key }); }
    catch (e: any) { toast({ title: "Broadcast action failed", description: e?.message || "Try again", variant: "destructive" }); }
    finally { setBusy(null); }
  };

  const take = (scene: string, camera?: number) => run(`Take ${scene}`, () => takeScene(state, scene, { camera: camera ?? undefined, actor: email }).then(() => undefined));

  const showGraphic = (key: any, visible: boolean) => run(`${visible ? "Show" : "Hide"} ${key}`, async () => {
    const patch: any = {};
    if (key === "lowerThird") patch.lowerThird = { name: lowerName, designation: lowerDesignation, organization: lowerOrg };
    if (key === "announcement") patch.announcement = { message: announce, title: "ANNOUNCEMENT", style: "lower-third" };
    if (key === "qr") patch.qr = { url: qr, title: qrTitle, subtitle: state.qr.subtitle, cta: state.qr.cta };
    if (key === "ticker") patch.ticker = { messages: ticker.split("\n").map(x => x.trim()).filter(Boolean) };
    if (key === "speaker") patch.speaker = { name: speakerName, photoUrl: speakerPhoto };
    if (key === "statistics") patch.statistics = {
      title: state.statistics.title, mode: state.statistics.mode,
      items: statText.split("\n").map(line => { const [label, value, unit] = line.split("|"); return { label: label?.trim() || "Metric", value: value?.trim() || "0", unit: unit?.trim() || "" }; }).filter(x => x.label),
    };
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

    // Clipboard API when available.
    try {
      if (navigator.clipboard?.writeText && window.isSecureContext) {
        await navigator.clipboard.writeText(text);
        return true;
      }
    } catch {
      // Continue with the synchronous fallback.
    }

    // Synchronous fallback. This is particularly useful on Safari.
    try {
      const textarea = document.createElement("textarea");
      textarea.value = text;
      textarea.setAttribute("readonly", "");
      textarea.style.position = "fixed";
      textarea.style.left = "-10000px";
      textarea.style.top = "0";
      textarea.style.width = "1px";
      textarea.style.height = "1px";
      textarea.style.opacity = "0";
      document.body.appendChild(textarea);
      textarea.focus();
      textarea.select();
      textarea.setSelectionRange(0, text.length);
      const copied = document.execCommand("copy");
      textarea.remove();
      if (copied) return true;
    } catch {
      // Manual fallback below.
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

    // Never pretend copying succeeded. Give the operator the exact URL.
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
      if (e.key.toLowerCase() === "b") void run("Blackout", () => patchBroadcastState(state, { blackout: !state.blackout }, email));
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

        <Tabs value={tab} onValueChange={setTab} className="space-y-5">
          <TabsList className="h-auto w-full justify-start gap-1 overflow-x-auto rounded-2xl border border-white/10 bg-white/[.025] p-1">
            <TabsTrigger value="production" className="rounded-xl px-4 py-2.5">Production</TabsTrigger>
            <TabsTrigger value="graphics" className="rounded-xl px-4 py-2.5">Graphics</TabsTrigger>
            <TabsTrigger value="data" className="rounded-xl px-4 py-2.5">Live Data</TabsTrigger>
            <TabsTrigger value="assets" className="rounded-xl px-4 py-2.5">Assets</TabsTrigger>
            <TabsTrigger value="event" className="rounded-xl px-4 py-2.5">Event / TV</TabsTrigger>
            {canCamera && <TabsTrigger value="cameras" className="rounded-xl px-4 py-2.5"><Camera className="mr-1.5 h-4 w-4" /> Cameras</TabsTrigger>}
            {canStaff && <TabsTrigger value="staff" className="rounded-xl px-4 py-2.5"><Users className="mr-1.5 h-4 w-4" /> Staff</TabsTrigger>}
          </TabsList>

          <TabsContent value="production" className="space-y-5">
            <div className="grid gap-5 xl:grid-cols-[1.35fr_.65fr]">
              <Card className="rounded-3xl border-white/10 bg-white/[.025] p-5">
                <div className="flex items-center justify-between"><div><p className="text-[10px] font-bold uppercase tracking-[.3em] text-white/40">Camera switcher</p><h2 className="mt-1 text-xl font-black">Take a shot</h2></div><span className="rounded-full bg-white/5 px-3 py-1 text-[10px] text-white/45">1–5 keyboard shortcuts</span></div>
                <div className="mt-5 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">{cameras.map(cam => <button key={cam.id} type="button" onClick={() => void take(cam.scene_name || `0${cam.slot} — ${cam.name}`, cam.slot)} className={`group overflow-hidden rounded-2xl border p-0 text-left transition ${state.programCamera === cam.slot ? "border-primary/60 bg-primary/10" : "border-white/10 bg-black/20 hover:border-white/20 hover:bg-white/[.04]"}`}><div className="relative aspect-video bg-zinc-950"><div className="absolute left-2 top-2 z-10 rounded-full bg-black/70 px-2 py-1 text-[9px] font-bold">CAM {String(cam.slot).padStart(2, "0")}</div><div className={`absolute right-2 top-2 z-10 h-2 w-2 rounded-full ${isCameraOnline(cam) ? "bg-emerald-400" : "bg-white/20"}`} /><div className="grid h-full place-items-center text-white/15"><Camera className="h-8 w-8" /></div></div><div className="p-3"><p className="text-xs font-black">{cam.name}</p><p className="mt-1 text-[10px] text-white/40">{isCameraOnline(cam) ? "ONLINE" : "OFFLINE"} • {cam.resolution || "—"}</p></div></button>)}</div>
              </Card>
              <Card className="rounded-3xl border-white/10 bg-white/[.025] p-5"><p className="text-[10px] font-bold uppercase tracking-[.3em] text-white/40">Scenes</p><div className="mt-4 space-y-2">{SCENES.map((scene, i) => <div key={scene} className="flex items-center gap-2"><button type="button" onClick={() => void take(scene)} className={`flex-1 rounded-xl border px-3 py-2.5 text-left text-xs font-semibold transition ${state.programScene === scene ? "border-primary/50 bg-primary/10" : "border-white/10 bg-black/10 hover:bg-white/[.04]"}`}><span className="mr-2 text-white/25">{String(i + 1).padStart(2, "0")}</span>{scene.replace(/^\d+ — /, "")}</button><Button size="sm" variant="outline" className="rounded-xl border-white/10" onClick={() => void patchBroadcastState(state, { previewScene: scene }, email)}>NEXT</Button></div>)}</div></Card>
            </div>
            <Card className="rounded-3xl border-white/10 bg-white/[.025] p-5"><div className="flex items-center justify-between"><div><p className="text-[10px] font-bold uppercase tracking-[.3em] text-white/40">Fast production</p><p className="mt-1 text-sm text-white/50">OBS remains the final video compositor.</p></div><div className="flex gap-2"><Button variant="outline" className="rounded-xl border-white/10" onClick={() => void patchBroadcastState(state, { blackout: !state.blackout }, email)}><Square className="mr-2 h-4 w-4" /> {state.blackout ? "Release Black" : "BLACK"}</Button><Button className="rounded-xl" onClick={() => void take(state.previewScene, state.previewCamera ?? undefined)}><Zap className="mr-2 h-4 w-4" /> TAKE PREVIEW</Button></div></div></Card>
          </TabsContent>

          <TabsContent value="graphics" className="space-y-5">
            <div className="grid gap-5 lg:grid-cols-2 xl:grid-cols-3">
              <Card className="rounded-3xl border-white/10 bg-white/[.025] p-5"><p className="text-[10px] font-bold uppercase tracking-[.3em] text-white/40">Lower third</p><div className="mt-4 space-y-3"><Input value={lowerName} onChange={e => setLowerName(e.target.value)} placeholder="Mr. Utsav Ratan" className="rounded-xl bg-black/20" /><Input value={lowerDesignation} onChange={e => setLowerDesignation(e.target.value)} placeholder="Organiser" className="rounded-xl bg-black/20" /><Input value={lowerOrg} onChange={e => setLowerOrg(e.target.value)} placeholder="Aarambhathon" className="rounded-xl bg-black/20" /><div className="flex gap-2"><Button onClick={() => void showGraphic("lowerThird", true)} className="rounded-xl">SHOW LIVE</Button><Button variant="outline" onClick={() => void showGraphic("lowerThird", false)} className="rounded-xl border-white/10">HIDE</Button></div></div></Card>
              <Card className="rounded-3xl border-white/10 bg-white/[.025] p-5"><p className="text-[10px] font-bold uppercase tracking-[.3em] text-white/40">Speaker</p><div className="mt-4 space-y-3"><Input value={speakerName} onChange={e => setSpeakerName(e.target.value)} placeholder="Speaker name" className="rounded-xl bg-black/20" /><Input value={speakerPhoto} onChange={e => setSpeakerPhoto(e.target.value)} placeholder="Profile image URL" className="rounded-xl bg-black/20" /><Button onClick={() => void showGraphic("speaker", true)} className="w-full rounded-xl">SHOW SPEAKER</Button><Button variant="outline" onClick={() => void showGraphic("speaker", false)} className="w-full rounded-xl border-white/10">HIDE</Button></div></Card>
              <Card className="rounded-3xl border-white/10 bg-white/[.025] p-5"><p className="text-[10px] font-bold uppercase tracking-[.3em] text-white/40">Announcement</p><Textarea value={announce} onChange={e => setAnnounce(e.target.value)} placeholder="Registrations close in 10 minutes" className="mt-4 min-h-28 rounded-xl bg-black/20" /><div className="mt-3 flex gap-2"><Button onClick={() => void showGraphic("announcement", true)} className="rounded-xl">SHOW</Button><Button variant="outline" onClick={() => void showGraphic("announcement", false)} className="rounded-xl border-white/10">HIDE</Button></div></Card>
              <Card className="rounded-3xl border-white/10 bg-white/[.025] p-5"><p className="text-[10px] font-bold uppercase tracking-[.3em] text-white/40">QR broadcast</p><Input value={qrTitle} onChange={e => setQrTitle(e.target.value)} placeholder="SCAN TO REGISTER" className="mt-4 rounded-xl bg-black/20" /><Input value={qr} onChange={e => setQr(e.target.value)} placeholder="https://aarambhathon.in/register" className="mt-3 rounded-xl bg-black/20" /><div className="mt-3 flex gap-2"><Button onClick={() => void showGraphic("qr", true)} className="rounded-xl"><QrCode className="mr-2 h-4 w-4" />SHOW</Button><Button variant="outline" onClick={() => void showGraphic("qr", false)} className="rounded-xl border-white/10">HIDE</Button></div></Card>
              <Card className="rounded-3xl border-white/10 bg-white/[.025] p-5"><p className="text-[10px] font-bold uppercase tracking-[.3em] text-white/40">Ticker</p><Textarea value={ticker} onChange={e => setTicker(e.target.value)} className="mt-4 min-h-24 rounded-xl bg-black/20" /><div className="mt-3 flex gap-2"><Button onClick={() => void showGraphic("ticker", true)} className="rounded-xl">SHOW</Button><Button variant="outline" onClick={() => void showGraphic("ticker", false)} className="rounded-xl border-white/10">HIDE</Button></div></Card>
              <Card className="rounded-3xl border-white/10 bg-white/[.025] p-5"><p className="text-[10px] font-bold uppercase tracking-[.3em] text-white/40">Graphic layers</p><div className="mt-4 space-y-2">{GRAPHICS.map(([key, label]) => { const visible = Boolean((state as any)[key]?.visible); return <div key={key} className="flex items-center justify-between rounded-xl border border-white/10 bg-black/10 p-3"><span className="text-xs font-semibold">{label}</span><Button size="sm" variant={visible ? "default" : "outline"} className="rounded-lg text-[10px]" onClick={() => void showGraphic(key, !visible)}>{visible ? "ON" : "OFF"}</Button></div>; })}</div></Card>
            </div>
          </TabsContent>

          <TabsContent value="data"><div className="grid gap-5 lg:grid-cols-2"><Card className="rounded-3xl border-white/10 bg-white/[.025] p-5"><div className="flex items-center gap-3"><BarChart3 className="h-5 w-5 text-primary" /><div><p className="font-black">Live statistics</p><p className="text-xs text-white/40">One metric per line: Label | Value | Unit</p></div></div><Textarea value={statText} onChange={e => setStatText(e.target.value)} className="mt-4 min-h-64 rounded-2xl bg-black/20 font-mono text-sm" /><div className="mt-3 flex gap-2"><Button onClick={() => void showGraphic("statistics", true)} className="rounded-xl">UPDATE & SHOW</Button><Button variant="outline" onClick={() => void showGraphic("statistics", false)} className="rounded-xl border-white/10">HIDE</Button></div></Card><Card className="rounded-3xl border-white/10 bg-white/[.025] p-5"><p className="text-[10px] font-bold uppercase tracking-widest text-white/40">Live data examples</p><div className="mt-4 space-y-2">{["Participants | 1,250 |", "Teams | 126 |", "Projects | 73 |"].map(x => <div key={x} className="rounded-xl border border-white/10 p-3 font-mono text-sm">{x}</div>)}</div></Card></div></TabsContent>

          <TabsContent value="assets"><div className="grid gap-5 lg:grid-cols-[.8fr_1.2fr]"><Card className="rounded-3xl border-white/10 bg-white/[.025] p-5"><div className="flex items-center gap-3"><ImagePlus className="h-5 w-5 text-primary" /><div><p className="font-black">Broadcast image</p><p className="text-xs text-white/40">Upload or use an existing hosted image.</p></div></div><label className="mt-5 flex cursor-pointer items-center justify-center rounded-2xl border border-dashed border-white/15 bg-white/[.02] p-7 text-sm text-white/55 hover:bg-white/[.04]"><input type="file" accept="image/png,image/jpeg,image/webp" className="hidden" onChange={async e => { const file = e.target.files?.[0]; if (!file) return; await run("Upload image", async () => { const url = await uploadToStorage(file, "broadcast"); setAssetUrl(url); await supabase.from("broadcast_assets" as any).insert({ title: file.name, url, kind: "image", mime_type: file.type, size_bytes: file.size, created_by: email }); }); }} /><span>Choose image from computer</span></label><Input value={assetUrl} onChange={e => setAssetUrl(e.target.value)} placeholder="https://…/image.png" className="mt-4 rounded-xl bg-black/20" /><div className="mt-3 flex gap-2"><Button className="flex-1 rounded-xl" onClick={() => void run("Image live", async () => { if (!assetUrl.trim()) throw new Error("Choose an image first"); await patchBroadcastState(state, { image: { url: assetUrl, visible: true, fit: "contain", title: "" } }, email); await supabase.from("broadcast_obs_commands" as any).insert({ command: "set_source_visible", payload: { source: "GFX — FULLSCREEN", visible: true }, issued_by: email }); })}>SHOW LIVE</Button><Button variant="outline" className="rounded-xl border-white/10" onClick={() => void showGraphic("fullscreen", false)}>HIDE</Button></div></Card><Card className="rounded-3xl border-white/10 bg-white/[.025] p-5"><p className="font-black">Asset library</p><p className="mt-2 text-sm leading-7 text-white/45">Uploaded broadcast assets remain separate from the public TV page and can be reused by authorized production staff.</p></Card></div></TabsContent>

          <TabsContent value="event"><div className="grid gap-5 lg:grid-cols-2"><Card className="rounded-3xl border-white/10 bg-white/[.025] p-5"><p className="font-black">YouTube / TV</p><p className="mt-1 text-xs text-white/40">Set the final YouTube video ID once. /tv only shows the public player.</p><Input value={youtubeId} onChange={e => setYoutubeId(e.target.value)} placeholder="YouTube live video ID" className="mt-4 rounded-xl bg-black/20" /><Button className="mt-3 rounded-xl" onClick={() => void run("YouTube ID", () => patchBroadcastState(state, { youtube: { ...state.youtube, videoId: youtubeId } }, email))}>SAVE VIDEO ID</Button></Card><Card className="rounded-3xl border-white/10 bg-white/[.025] p-5"><p className="font-black">Public TV</p><p className="mt-2 text-sm text-white/45">The public page is intentionally isolated from the control room.</p><Button variant="outline" className="mt-4 rounded-xl border-white/10" onClick={() => window.open("/tv", "_blank")}><MonitorPlay className="mr-2 h-4 w-4" /> OPEN /TV</Button></Card></div></TabsContent>

          {canCamera && <TabsContent value="cameras" className="space-y-5">
            <Card className="rounded-3xl border-primary/20 bg-primary/[.035] p-5"><div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between"><div><p className="text-[10px] font-bold uppercase tracking-[.3em] text-primary">Camera operations</p><h2 className="mt-1 text-xl font-black">Phone camera access & assignment</h2><p className="mt-1 text-sm text-white/45">Give each cameraman a private code. The code opens the branded camera page and registers the phone and connects its live WebRTC feed directly to the matching OBS Browser Source.</p></div><Button variant="outline" className="rounded-xl border-white/10" onClick={() => void loadCameraManagement()}><RefreshCw className="mr-2 h-4 w-4" /> Refresh</Button></div></Card>
            <div className="grid gap-5 lg:grid-cols-2 xl:grid-cols-3">{managedCameras.map(cam => { const online = isCameraOnline(cam); const claimed = Boolean(cam.claim_expires_at && new Date(cam.claim_expires_at).getTime() > Date.now()); const edit = cameraEdits[cam.id] || { name: "", email: "" }; return <Card key={cam.id} className="overflow-hidden rounded-3xl border-white/10 bg-white/[.025]"><div className="border-b border-white/10 bg-white/[.02] p-5"><div className="flex items-start justify-between gap-3"><div><div className="flex items-center gap-2"><span className="rounded-lg bg-primary/10 px-2 py-1 text-[10px] font-black text-primary">CAM {String(cam.slot).padStart(2, "0")}</span><span className={`rounded-full px-2 py-1 text-[9px] font-bold ${online ? "bg-emerald-400/10 text-emerald-300" : "bg-white/5 text-white/35"}`}>{online ? "ONLINE" : "OFFLINE"}</span></div><h3 className="mt-2 text-lg font-black">{cam.name}</h3><p className="mt-1 text-xs text-white/40">{cam.scene_name || "No OBS scene"}</p></div><Camera className="h-5 w-5 text-white/20" /></div></div><div className="space-y-4 p-5"><div className="rounded-2xl border border-primary/15 bg-primary/[.045] p-4"><div className="flex items-center justify-between"><div><p className="text-[9px] uppercase tracking-[.25em] text-white/35">Camera code</p><p className="mt-1 font-mono text-lg font-black tracking-wider text-primary">{cam.access_code}</p></div><Button size="icon" variant="ghost" onClick={() => void copyCode(cam.access_code)} aria-label="Copy camera code"><Copy className="h-4 w-4" /></Button></div><p className="mt-2 text-[10px] text-white/35">Share privately with the cameraman. Rotating invalidates the old code.</p></div><div className="grid grid-cols-2 gap-2 text-[10px]"><div className="rounded-xl border border-white/10 bg-black/10 p-3"><p className="text-white/30">Transport</p><p className="mt-1 truncate font-semibold">WebRTC → OBS</p></div><div className="rounded-xl border border-white/10 bg-black/10 p-3"><p className="text-white/30">Signal</p><p className="mt-1 font-semibold">{cam.resolution || "—"} • {cam.fps || "—"} FPS</p></div></div><div><p className="mb-2 text-[10px] font-bold uppercase tracking-wider text-white/40">Assign cameraman</p><Input value={edit.name} onChange={e => setCameraEdits(s => ({ ...s, [cam.id]: { ...edit, name: e.target.value } }))} placeholder="Cameraman name" className="rounded-xl bg-black/20" /><Input value={edit.email} onChange={e => setCameraEdits(s => ({ ...s, [cam.id]: { ...edit, email: e.target.value } }))} placeholder="Email (optional)" type="email" className="mt-2 rounded-xl bg-black/20" /><Button disabled={cameraBusy === cam.id} onClick={() => void updateCameraAssignment(cam)} className="mt-2 w-full rounded-xl">{cameraBusy === cam.id ? "Updating…" : "SAVE ASSIGNMENT"}</Button></div><div className="flex gap-2"><Button variant="outline" className="flex-1 rounded-xl border-white/10" onClick={() => void rotateCameraCode(cam)} disabled={cameraBusy === cam.id}><RotateCcw className="mr-2 h-4 w-4" /> ROTATE</Button><Button variant="outline" className="flex-1 rounded-xl border-white/10" onClick={() => void releaseCamera(cam)} disabled={cameraBusy === cam.id || !claimed}><X className="mr-2 h-4 w-4" /> RELEASE</Button></div><div className="rounded-2xl border border-emerald-400/15 bg-emerald-400/[.04] p-3"><div className="flex items-center justify-between gap-2"><div><p className="text-[9px] font-bold uppercase tracking-[.2em] text-emerald-300/70">OBS Browser Source</p><p className="mt-1 text-[10px] text-white/40">Use the generated receiver URL as this camera's OBS Browser Source.</p></div><Button variant="outline" size="sm" className="rounded-lg border-white/10" onClick={() => void copyReceiverUrl(cam)}><Copy className="mr-1.5 h-3.5 w-3.5" /> COPY URL</Button></div></div><div className="flex items-center justify-between text-[10px] text-white/35"><span>{claimed ? "Phone session active" : "No active phone claim"}</span><Button variant="ghost" size="sm" className="h-7 px-2 text-[10px]" onClick={() => window.open(`/presenter-cameraman?code=${encodeURIComponent(cam.access_code)}`, "_blank")}>OPEN CAMERA PAGE</Button></div></div></Card>; })}</div>
          </TabsContent>}

          {canStaff && <TabsContent value="staff"><Card className="rounded-3xl border-white/10 bg-white/[.025] p-5"><div className="flex flex-wrap items-end gap-3"><div className="min-w-[240px] flex-1"><p className="text-xs font-bold text-white/50">Staff email</p><Input value={newStaff} onChange={e => setNewStaff(e.target.value)} placeholder="graphics@aarambhathon.in" className="mt-2 rounded-xl bg-black/20" /></div><div><p className="text-xs font-bold text-white/50">Role</p><select value={selectedStaffRole} onChange={e => setSelectedStaffRole(e.target.value)} className="mt-2 h-10 rounded-xl border border-white/10 bg-black px-3 text-sm">{BROADCAST_ROLES.map(r => <option key={r.key} value={r.key}>{r.label}</option>)}</select></div><Button onClick={() => void addStaff()} disabled={busy === "Grant staff"} className="h-10 rounded-xl">{busy === "Grant staff" ? "Granting…" : "Grant access"}</Button></div><div className="mt-5 overflow-x-auto"><table className="w-full text-left text-sm"><thead className="text-xs uppercase tracking-widest text-white/35"><tr><th className="p-3">Staff</th><th className="p-3">Role</th><th className="p-3">Status</th><th className="p-3">Action</th></tr></thead><tbody>{staffRows.map(r => <tr key={r.id} className="border-t border-white/10"><td className="p-3"><div className="font-semibold">{r.label || r.email.split("@")[0]}</div><div className="text-xs text-white/35">{r.email}</div></td><td className="p-3"><select value={r.role} onChange={e => void updateStaff(r, e.target.value)} className="h-8 rounded-lg border border-white/10 bg-black px-2 text-xs">{BROADCAST_ROLES.map(x => <option key={x.key} value={x.key}>{x.label}</option>)}</select></td><td className="p-3">{r.enabled ? <span className="text-emerald-300">Enabled</span> : <span className="text-white/35">Disabled</span>}</td><td className="p-3"><Button size="sm" variant={r.enabled ? "outline" : "default"} onClick={() => void updateStaff(r, r.role, !r.enabled)} className="rounded-lg">{r.enabled ? "Disable" : "Enable"}</Button></td></tr>)}</tbody></table></div></Card></TabsContent>}
        </Tabs>
      </main>
    </div>
  );
}
