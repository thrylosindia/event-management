import { useCallback, useEffect, useRef, useState } from "react";
import {
  Camera, CameraOff, CheckCircle2, FlipHorizontal2, Loader2, Mic, MicOff,
  Radio, RotateCcw, ShieldCheck, Wifi, WifiOff,
} from "lucide-react";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { supabase } from "@/integrations/supabase/client";
import { useToast } from "@/hooks/use-toast";
import logo from "@/assets/aarambhathon-logo.png";
import {
  buildPeerConnection, cameraSignalTopic, closePeer, makePeerId, sendSignal,
  type SignalMessage,
} from "@/lib/broadcastWebRTC";

type Cam = {
  id: string;
  slot: number;
  name: string;
  scene_name: string | null;
  assigned_operator_name: string | null;
  assigned_operator_email: string | null;
};

const TOKEN_KEY = "aarambhathon.camera.claim";

function getInitialCode() {
  try {
    return new URLSearchParams(window.location.search).get("code")?.toUpperCase() || "";
  } catch { return ""; }
}

export default function PresenterCameraman() {
  const videoRef = useRef<HTMLVideoElement>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const pcRef = useRef<RTCPeerConnection | null>(null);
  const channelRef = useRef<ReturnType<typeof supabase.channel> | null>(null);
  const peerIdRef = useRef(makePeerId("camera"));
  const receiverIdRef = useRef<string | null>(null);
  const pendingCandidatesRef = useRef<RTCIceCandidateInit[]>([]);
  const helloTimerRef = useRef<number | null>(null);
  const batteryRef = useRef<number | null>(null);

  const [code, setCode] = useState(getInitialCode);
  const [operator, setOperator] = useState("");
  const [camera, setCamera] = useState<Cam | null>(null);
  const [claimToken, setClaimToken] = useState<string | null>(() => sessionStorage.getItem(TOKEN_KEY));
  const [ready, setReady] = useState(false);
  const [live, setLive] = useState(false);
  const [connectionState, setConnectionState] = useState<RTCPeerConnectionState>("new");
  const [micMuted, setMicMuted] = useState(false);
  const [facing, setFacing] = useState<"environment" | "user">("environment");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const { toast } = useToast();

  const stopTransport = useCallback(() => {
    if (helloTimerRef.current) window.clearInterval(helloTimerRef.current);
    helloTimerRef.current = null;
    if (channelRef.current) {
      void sendSignal(channelRef.current, { type: "bye", from: peerIdRef.current, to: receiverIdRef.current || undefined });
      void supabase.removeChannel(channelRef.current);
    }
    channelRef.current = null;
    closePeer(pcRef.current);
    pcRef.current = null;
    receiverIdRef.current = null;
    pendingCandidatesRef.current = [];
    setConnectionState("new");
  }, []);

  const startPreview = useCallback(async (mode = facing) => {
    setError("");
    try {
      streamRef.current?.getTracks().forEach(t => t.stop());
      const stream = await navigator.mediaDevices.getUserMedia({
        video: {
          facingMode: { ideal: mode },
          width: { ideal: 1920 },
          height: { ideal: 1080 },
          frameRate: { ideal: 30, max: 30 },
        },
        audio: {
          echoCancellation: true,
          noiseSuppression: true,
          autoGainControl: true,
        },
      });
      streamRef.current = stream;
      if (videoRef.current) {
        videoRef.current.srcObject = stream;
        await videoRef.current.play();
      }
      setReady(true);
    } catch (e: any) {
      setError(e?.message || "Camera permission was denied.");
      setReady(false);
    }
  }, [facing]);

  useEffect(() => () => {
    stopTransport();
    streamRef.current?.getTracks().forEach(t => t.stop());
  }, [stopTransport]);

  const readBattery = useCallback(async () => {
    try {
      const nav = navigator as Navigator & { getBattery?: () => Promise<{ level: number }> };
      if (nav.getBattery) {
        const battery = await nav.getBattery();
        batteryRef.current = Math.round(battery.level * 100);
      }
    } catch { batteryRef.current = null; }
  }, []);

  const heartbeat = useCallback(async () => {
    if (!camera || !claimToken) return;
    const track = streamRef.current?.getVideoTracks()[0];
    const settings = track?.getSettings() as MediaTrackSettings | undefined;
    try {
      const { data, error: rpcError } = await supabase.rpc("camera_heartbeat" as any, {
        _token: claimToken,
        _telemetry: {
          streaming: live,
          mic_muted: micMuted,
          fps: settings?.frameRate ? Math.round(Number(settings.frameRate)) : 30,
          resolution: `${settings?.width || 1920}x${settings?.height || 1080}`,
          battery: batteryRef.current,
          network: navigator.onLine ? "online" : "offline",
          facing,
          device_name: navigator.userAgent.slice(0, 120),
          transport: "webrtc",
          peer_state: connectionState,
        },
      } as any);
      if (rpcError) throw rpcError;
      if ((data as any)?.ok === false) {
        stopTransport();
        sessionStorage.removeItem(TOKEN_KEY);
        setClaimToken(null);
        setCamera(null);
        setLive(false);
        setError((data as any)?.error || "Camera session expired. Re-enter the camera code.");
      }
    } catch (e: any) {
      if (String(e?.message || "").toLowerCase().includes("expired")) {
        stopTransport();
        sessionStorage.removeItem(TOKEN_KEY);
        setClaimToken(null);
        setCamera(null);
        setLive(false);
        setError("Camera session expired. Re-enter the camera code.");
      }
    }
  }, [camera, claimToken, connectionState, facing, live, micMuted, stopTransport]);

  useEffect(() => {
    if (!camera || !claimToken) return;
    void heartbeat();
    const id = window.setInterval(() => { void heartbeat(); void readBattery(); }, 5000);
    return () => window.clearInterval(id);
  }, [camera, claimToken, heartbeat, readBattery]);

  const createOfferForReceiver = useCallback(async (receiverId: string) => {
    if (!streamRef.current || !channelRef.current) return;

    receiverIdRef.current = receiverId;
    closePeer(pcRef.current);
    pendingCandidatesRef.current = [];

    const pc = buildPeerConnection(
      (candidate) => {
        const channel = channelRef.current;
        if (channel) {
          void sendSignal(channel, {
            type: "candidate",
            from: peerIdRef.current,
            to: receiverId,
            candidate: candidate.toJSON(),
          });
        }
      },
      (state) => {
        setConnectionState(state);
        if (state === "connected" && helloTimerRef.current) {
          window.clearInterval(helloTimerRef.current);
          helloTimerRef.current = null;
        }
      },
    );

    streamRef.current.getTracks().forEach(track => pc.addTrack(track, streamRef.current!));
    pcRef.current = pc;

    const offer = await pc.createOffer({
      offerToReceiveAudio: false,
      offerToReceiveVideo: false,
    });
    await pc.setLocalDescription(offer);

    await sendSignal(channelRef.current, {
      type: "offer",
      from: peerIdRef.current,
      to: receiverId,
      sdp: pc.localDescription!,
    });
  }, []);

  const startTransport = useCallback(async () => {
    if (!camera || !claimToken || !streamRef.current) return;
    stopTransport();
    setConnectionState("connecting");

    const topic = cameraSignalTopic(camera.id, code.trim());
    const channel = supabase.channel(topic, {
      config: { broadcast: { self: false } },
    });
    channelRef.current = channel;

    channel.on("broadcast", { event: "signal" }, async ({ payload }) => {
      const message = payload as SignalMessage;
      if (!message || message.to && message.to !== peerIdRef.current) return;

      if (message.type === "hello") {
        const existing = pcRef.current;
        if (receiverIdRef.current === message.from && existing &&
            ["new", "connecting", "connected"].includes(existing.connectionState)) {
          return;
        }
        await createOfferForReceiver(message.from);
        return;
      }

      if (message.type === "answer" && message.from === receiverIdRef.current) {
        const pc = pcRef.current;
        if (!pc) return;
        await pc.setRemoteDescription(message.sdp);
        for (const candidate of pendingCandidatesRef.current) {
          try { await pc.addIceCandidate(candidate); } catch { /* candidate may be stale */ }
        }
        pendingCandidatesRef.current = [];
        return;
      }

      if (message.type === "candidate" && message.from === receiverIdRef.current) {
        const pc = pcRef.current;
        if (!pc || !pc.remoteDescription) {
          pendingCandidatesRef.current.push(message.candidate);
        } else {
          try { await pc.addIceCandidate(message.candidate); } catch { /* ignore stale ICE */ }
        }
        return;
      }

      if (message.type === "bye" && message.from === receiverIdRef.current) {
        closePeer(pcRef.current);
        pcRef.current = null;
        receiverIdRef.current = null;
        setConnectionState("disconnected");
      }
    });

    await new Promise<void>((resolve, reject) => {
      channel.subscribe(status => {
        if (status === "SUBSCRIBED") resolve();
        if (status === "CHANNEL_ERROR" || status === "TIMED_OUT") reject(new Error(`WebRTC signalling ${status.toLowerCase().replace("_", " ")}`));
      });
    });

    // Receiver sends hello on connection. This extra hello also recovers if the
    // OBS Browser Source is restarted while the phone remains live.
    await sendSignal(channel, { type: "hello", from: peerIdRef.current });

    helloTimerRef.current = window.setInterval(() => {
      if (channelRef.current) {
        void sendSignal(channelRef.current, { type: "hello", from: peerIdRef.current });
      }
    }, 3000);
  }, [camera, claimToken, code, createOfferForReceiver, stopTransport]);

  const claim = async () => {
    if (!code.trim()) return;
    setBusy(true); setError("");
    try {
      const { data, error: rpcError } = await supabase.rpc("camera_claim" as any, {
        _code: code.trim(),
        _operator: operator.trim() || null,
      } as any);
      if (rpcError) throw rpcError;
      if (!(data as any)?.ok) throw new Error((data as any)?.error || "Invalid camera code");
      const token = String((data as any).token || "");
      if (!token) throw new Error("Camera session could not be created. Ask the coordinator to rotate the code and try again.");
      sessionStorage.setItem(TOKEN_KEY, token);
      setClaimToken(token);
      setCamera((data as any).camera as Cam);
      await readBattery();
      await startPreview();
      toast({
        title: "Camera assigned",
        description: `CAM ${String((data as any).camera.slot).padStart(2, "0")} — ${(data as any).camera.name}`,
      });
    } catch (e: any) {
      setError(e?.message || "Unable to claim camera");
    } finally { setBusy(false); }
  };

  useEffect(() => {
    if (!claimToken || camera) return;
    let cancelled = false;
    (async () => {
      try {
        const { data, error: sessionError } = await supabase.rpc("camera_session" as any, { _token: claimToken } as any);
        if (sessionError) throw sessionError;
        if (cancelled) return;
        if ((data as any)?.ok) {
          const restored = (data as any).camera as Cam;
          setCamera(restored);
          // The original access code is not returned by camera_session. A
          // live receiver must use the same private signalling topic, so for
          // restored sessions the code is recovered from the query string.
          const restoredCode = code.trim();
          if (restoredCode) await startPreview();
          else setError("Refresh recovery needs the camera link with its code. Re-open the camera link supplied by the coordinator.");
        } else {
          sessionStorage.removeItem(TOKEN_KEY);
          setClaimToken(null);
        }
      } catch {
        sessionStorage.removeItem(TOKEN_KEY);
        setClaimToken(null);
      }
    })();
    return () => { cancelled = true; };
  }, [claimToken, camera, code, startPreview]);

  const toggleLive = async () => {
    if (!ready) { setError("Start the camera preview before going live."); return; }
    if (live) {
      stopTransport();
      setLive(false);
      return;
    }
    setError("");
    try {
      setBusy(true);
      await startTransport();
      setLive(true);
    } catch (e: any) {
      stopTransport();
      setLive(false);
      setError(e?.message || "Unable to start the live WebRTC connection.");
    } finally { setBusy(false); }
  };

  const flip = async () => {
    const wasLive = live;
    if (wasLive) stopTransport();
    const next = facing === "environment" ? "user" : "environment";
    setFacing(next);
    await startPreview(next);
    if (wasLive) {
      try { await startTransport(); } catch (e: any) { setError(e?.message || "Camera transport could not restart."); }
    }
  };

  const toggleMic = () => {
    const next = !micMuted;
    streamRef.current?.getAudioTracks().forEach(t => { t.enabled = !next; });
    setMicMuted(next);
  };

  const release = async () => {
    stopTransport();
    if (claimToken) {
      try { await supabase.rpc("camera_release" as any, { _token: claimToken } as any); } catch { /* best effort */ }
    }
    sessionStorage.removeItem(TOKEN_KEY);
    setClaimToken(null); setCamera(null); setLive(false); setReady(false);
    streamRef.current?.getTracks().forEach(t => t.stop());
    streamRef.current = null;
  };

  if (!camera) return (
    <div className="min-h-screen bg-background text-foreground flex items-center justify-center p-5">
      <Card className="w-full max-w-md rounded-3xl border-border/70 bg-card/80 p-7 shadow-2xl">
        <div className="flex items-center gap-3">
          <img src={logo} className="h-11 w-11 object-contain" alt="Aarambhathon" />
          <div><p className="font-black tracking-[.18em]">AARAMBHATHON</p><p className="text-[10px] tracking-[.3em] text-muted-foreground">LIVE CAMERA</p></div>
        </div>
        <div className="mt-9">
          <p className="text-xs font-bold uppercase tracking-[.28em] text-primary">Presenter / Cameraman</p>
          <h1 className="mt-2 text-3xl font-black tracking-tight">Join your camera</h1>
          <p className="mt-2 text-sm text-muted-foreground">
            Connect your phone to the production system. Your camera and microphone are sent live over a direct WebRTC connection to the OBS receiver.
          </p>
          <label className="mt-7 block text-xs font-semibold text-muted-foreground">Camera code</label>
          <Input value={code} onChange={e => setCode(e.target.value.toUpperCase())} placeholder="CAM01-ABC123" className="mt-2 h-12 rounded-xl" autoCapitalize="characters" />
          <label className="mt-4 block text-xs font-semibold text-muted-foreground">Your name</label>
          <Input value={operator} onChange={e => setOperator(e.target.value)} placeholder="Cameraman name" className="mt-2 h-12 rounded-xl" />
          {error && <div className="mt-4 rounded-xl border border-destructive/30 bg-destructive/10 p-3 text-sm text-destructive">{error}</div>}
          <Button onClick={() => void claim()} disabled={busy || !code.trim()} className="mt-6 h-12 w-full rounded-xl font-bold">
            {busy ? <><Loader2 className="mr-2 h-4 w-4 animate-spin" /> Connecting…</> : <><ShieldCheck className="mr-2 h-4 w-4" /> Connect Camera</>}
          </Button>
        </div>
      </Card>
    </div>
  );

  const connected = connectionState === "connected";
  const connecting = ["connecting", "new"].includes(connectionState) && live;

  return (
    <div className="min-h-screen bg-black text-white">
      <div className="mx-auto flex min-h-screen max-w-5xl flex-col">
        <header className="flex items-center justify-between border-b border-white/10 px-4 py-4">
          <div className="flex items-center gap-3">
            <img src={logo} className="h-9 w-9 object-contain" alt="" />
            <div><p className="text-sm font-black tracking-[.2em]">AARAMBHATHON LIVE</p><p className="text-[10px] text-white/50">CAM {String(camera.slot).padStart(2, "0")} • {camera.name}</p></div>
          </div>
          <span className={`rounded-full px-3 py-1 text-xs font-bold ${connected ? "bg-red-500/20 text-red-300" : live ? "bg-amber-500/20 text-amber-300" : "bg-white/10 text-white/60"}`}>
            {connected ? "● LIVE" : live ? "● CONNECTING" : "STANDBY"}
          </span>
        </header>

        <main className="flex-1 p-4">
          <div className="relative mx-auto aspect-[9/16] max-h-[76vh] overflow-hidden rounded-[28px] border border-white/10 bg-zinc-950 shadow-2xl sm:aspect-video">
            <video ref={videoRef} muted playsInline className="h-full w-full object-cover" />
            {!ready && <div className="absolute inset-0 grid place-items-center text-white/50"><CameraOff className="mr-2 inline h-5 w-5" /> Camera unavailable</div>}
            <div className="absolute left-4 top-4 flex items-center gap-2 rounded-full bg-black/60 px-3 py-2 text-xs">
              <span className={`h-2 w-2 rounded-full ${navigator.onLine ? "bg-emerald-400" : "bg-red-400"}`} />
              {navigator.onLine ? "NETWORK OK" : "OFFLINE"}
            </div>
            <div className="absolute right-4 top-4 rounded-full bg-black/60 px-3 py-2 text-xs font-semibold">1080p • 30 FPS</div>
            {live && <div className="absolute bottom-4 left-4 rounded-full bg-black/70 px-3 py-2 text-[10px] font-bold uppercase tracking-wider">
              WebRTC: {connected ? "CONNECTED" : connecting ? "WAITING FOR OBS" : connectionState.toUpperCase()}
            </div>}
          </div>

          <div className="mx-auto mt-4 grid max-w-2xl grid-cols-3 gap-3">
            <Button variant="outline" onClick={() => void flip()} disabled={busy} className="h-14 rounded-2xl border-white/15 bg-white/5 text-white hover:bg-white/10">
              <FlipHorizontal2 className="mr-2 h-5 w-5" /> Flip
            </Button>
            <Button onClick={() => void toggleLive()} disabled={busy} className={`h-14 rounded-2xl font-black ${live ? "bg-red-600 hover:bg-red-700" : ""}`}>
              <Radio className="mr-2 h-5 w-5" />{live ? "STOP LIVE" : "GO LIVE"}
            </Button>
            <Button variant="outline" onClick={toggleMic} className="h-14 rounded-2xl border-white/15 bg-white/5 text-white hover:bg-white/10">
              {micMuted ? <MicOff className="mr-2 h-5 w-5" /> : <Mic className="mr-2 h-5 w-5" />}{micMuted ? "Muted" : "Mic"}
            </Button>
          </div>

          <div className="mx-auto mt-4 grid max-w-2xl gap-3 sm:grid-cols-2">
            <div className="flex items-center justify-between rounded-2xl border border-white/10 bg-white/[.04] px-4 py-3 text-xs text-white/60">
              <span className="flex items-center gap-2">{navigator.onLine ? <Wifi className="h-4 w-4" /> : <WifiOff className="h-4 w-4" />} WebRTC {live ? (connected ? "LIVE" : "CONNECTING") : "READY"}</span>
              <span className="flex items-center gap-2"><CheckCircle2 className="h-4 w-4 text-emerald-400" /> Assigned</span>
            </div>
            <div className="rounded-2xl border border-white/10 bg-white/[.04] px-4 py-3 text-xs text-white/60">
              <p className="text-[9px] uppercase tracking-[.2em] text-white/30">OBS production source</p>
              <p className="mt-1 font-semibold text-white/80">CAM {String(camera.slot).padStart(2, "0")} • WebRTC</p>
              <p className="mt-1 text-[10px] text-white/35">Direct camera → OBS Browser Source</p>
            </div>
          </div>

          {error && <p className="mx-auto mt-3 max-w-2xl text-sm text-red-300">{error}</p>}
          <div className="mx-auto mt-4 flex max-w-2xl justify-end">
            <Button variant="ghost" onClick={() => void release()} className="text-white/45 hover:text-white">
              <RotateCcw className="mr-2 h-4 w-4" /> Release camera
            </Button>
          </div>
        </main>
      </div>
    </div>
  );
}
