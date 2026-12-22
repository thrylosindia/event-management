import { useCallback, useEffect, useRef, useState } from "react";
import { AlertTriangle, CheckCircle2, Loader2, Radio, Wifi, WifiOff } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import {
  buildPeerConnection, cameraSignalTopic, closePeer, makePeerId, sendSignal,
  type SignalMessage,
} from "@/lib/broadcastWebRTC";

function params() {
  const p = new URLSearchParams(window.location.search);
  return {
    cameraId: p.get("cameraId") || "",
    code: (p.get("code") || "").toUpperCase(),
  };
}

/**
 * OBS Browser Source endpoint.
 *
 * Example:
 * /broadcast/camera-receiver?cameraId=<UUID>&code=CAM01-XXXXX
 *
 * It contains no production UI and outputs the actual WebRTC camera media.
 * Supabase Realtime is only the signalling transport.
 */
export default function BroadcastCameraReceiver() {
  const { cameraId, code } = params();
  const videoRef = useRef<HTMLVideoElement>(null);
  const pcRef = useRef<RTCPeerConnection | null>(null);
  const channelRef = useRef<ReturnType<typeof supabase.channel> | null>(null);
  const receiverIdRef = useRef(makePeerId("obs"));
  const cameraIdRef = useRef<string | null>(null);
  const pendingCandidatesRef = useRef<RTCIceCandidateInit[]>([]);
  const helloTimerRef = useRef<number | null>(null);

  const [status, setStatus] = useState<RTCPeerConnectionState>("new");
  const [hasVideo, setHasVideo] = useState(false);
  const [error, setError] = useState("");

  const sendHello = useCallback(() => {
    if (channelRef.current) {
      void sendSignal(channelRef.current, { type: "hello", from: receiverIdRef.current });
    }
  }, []);

  const cleanup = useCallback(() => {
    if (helloTimerRef.current) window.clearInterval(helloTimerRef.current);
    helloTimerRef.current = null;
    if (channelRef.current) {
      void sendSignal(channelRef.current, {
        type: "bye",
        from: receiverIdRef.current,
        to: cameraIdRef.current || undefined,
      });
      void supabase.removeChannel(channelRef.current);
    }
    channelRef.current = null;
    closePeer(pcRef.current);
    pcRef.current = null;
    cameraIdRef.current = null;
    pendingCandidatesRef.current = [];
  }, []);

  const createReceiverPeer = useCallback(async (
    cameraPeerId: string,
    offer: RTCSessionDescriptionInit,
  ) => {
    if (!channelRef.current) return;

    cameraIdRef.current = cameraPeerId;
    closePeer(pcRef.current);
    pendingCandidatesRef.current = [];

    const pc = buildPeerConnection(
      (candidate) => {
        if (channelRef.current) {
          void sendSignal(channelRef.current, {
            type: "candidate",
            from: receiverIdRef.current,
            to: cameraPeerId,
            candidate: candidate.toJSON(),
          });
        }
      },
      (next) => {
        setStatus(next);
        if (next === "connected" && helloTimerRef.current) {
          window.clearInterval(helloTimerRef.current);
          helloTimerRef.current = null;
        }
        if (next === "failed" || next === "disconnected" || next === "closed") {
          setHasVideo(false);
          if (!helloTimerRef.current) helloTimerRef.current = window.setInterval(sendHello, 2500);
          window.setTimeout(sendHello, 700);
        }
      },
    );

    pc.ontrack = async (event) => {
      const stream = event.streams[0] || new MediaStream([event.track]);
      if (videoRef.current) {
        videoRef.current.srcObject = stream;
        videoRef.current.muted = false;
        try { await videoRef.current.play(); } catch { /* OBS normally permits autoplay */ }
      }
      setHasVideo(true);
    };

    pcRef.current = pc;
    await pc.setRemoteDescription(offer);

    for (const candidate of pendingCandidatesRef.current) {
      try { await pc.addIceCandidate(candidate); } catch { /* stale candidate */ }
    }
    pendingCandidatesRef.current = [];

    const answer = await pc.createAnswer();
    await pc.setLocalDescription(answer);

    await sendSignal(channelRef.current, {
      type: "answer",
      from: receiverIdRef.current,
      to: cameraPeerId,
      sdp: pc.localDescription!,
    });
  }, [sendHello]);

  useEffect(() => {
    if (!cameraId || !code) {
      setError("Missing cameraId or camera code. Generate the OBS Receiver link from Broadcast Camera Control.");
      return;
    }

    let cancelled = false;
    const topic = cameraSignalTopic(cameraId, code);
    const channel = supabase.channel(topic, {
      config: { broadcast: { self: false } },
    });
    channelRef.current = channel;

    channel.on("broadcast", { event: "signal" }, async ({ payload }) => {
      if (cancelled) return;
      const message = payload as SignalMessage;
      if (!message || (message.to && message.to !== receiverIdRef.current)) return;

      if (message.type === "hello") {
        // A phone may send hello before it creates an offer. Answering hello
        // with our own hello makes either side restartable.
        sendHello();
        return;
      }

      if (message.type === "offer") {
        try {
          await createReceiverPeer(message.from, message.sdp);
        } catch (e: any) {
          setError(e?.message || "Could not establish the camera connection.");
        }
        return;
      }

      if (message.type === "candidate" && message.from === cameraIdRef.current) {
        const pc = pcRef.current;
        if (!pc || !pc.remoteDescription) {
          pendingCandidatesRef.current.push(message.candidate);
        } else {
          try { await pc.addIceCandidate(message.candidate); } catch { /* stale ICE */ }
        }
        return;
      }

      if (message.type === "bye" && message.from === cameraIdRef.current) {
        closePeer(pcRef.current);
        pcRef.current = null;
        cameraIdRef.current = null;
        setHasVideo(false);
        setStatus("disconnected");
        window.setTimeout(sendHello, 500);
      }
    });

    channel.subscribe((subscriptionStatus) => {
      if (subscriptionStatus === "SUBSCRIBED") {
        setError("");
        sendHello();
        helloTimerRef.current = window.setInterval(sendHello, 2500);
      } else if (subscriptionStatus === "CHANNEL_ERROR" || subscriptionStatus === "TIMED_OUT") {
        setError(`Signalling ${subscriptionStatus.toLowerCase().replace("_", " ")}.`);
      }
    });

    return () => {
      cancelled = true;
      cleanup();
    };
  }, [cameraId, code, cleanup, createReceiverPeer, sendHello]);

  const connected = status === "connected" && hasVideo;
  const connecting = ["new", "connecting", "checking"].includes(status);

  return (
    <div className="fixed inset-0 overflow-hidden bg-black text-white">
      <video
        ref={videoRef}
        autoPlay
        playsInline
        className="h-full w-full object-contain"
      />

      {/* OBS receives the full-screen video. This HUD is tiny and disappears
          when ?clean=1 is supplied, which is what the manager generates. */}
      <div className={`pointer-events-none absolute inset-0 transition-opacity ${new URLSearchParams(window.location.search).get("clean") === "1" ? "opacity-0" : "opacity-100"}`}>
        <div className="absolute left-4 top-4 rounded-full border border-white/10 bg-black/70 px-3 py-2 text-[11px] font-bold backdrop-blur">
          <span className={`mr-2 inline-block h-2 w-2 rounded-full ${connected ? "bg-emerald-400" : "bg-amber-400"}`} />
          CAM RECEIVER • {connected ? "LIVE" : connecting ? "CONNECTING" : status.toUpperCase()}
        </div>
        <div className="absolute bottom-4 left-4 max-w-md rounded-xl border border-white/10 bg-black/70 p-3 text-xs text-white/70 backdrop-blur">
          {error || (connected ? "WebRTC camera media received by OBS." : "Waiting for cameraman to press GO LIVE…")}
        </div>
      </div>

      {!hasVideo && !error && (
        <div className="absolute inset-0 grid place-items-center">
          <div className="text-center">
            <Loader2 className="mx-auto h-7 w-7 animate-spin text-white/40" />
            <p className="mt-3 text-xs font-bold uppercase tracking-[.25em] text-white/50">Waiting for camera</p>
          </div>
        </div>
      )}
      {error && (
        <div className="absolute inset-0 grid place-items-center p-6">
          <div className="max-w-lg rounded-2xl border border-red-400/20 bg-red-950/50 p-6 text-center backdrop-blur">
            <AlertTriangle className="mx-auto h-6 w-6 text-red-300" />
            <p className="mt-3 font-bold">Camera receiver error</p>
            <p className="mt-2 text-sm text-red-100/70">{error}</p>
          </div>
        </div>
      )}
    </div>
  );
}
