/**
 * Aarambhathon Live — browser-to-browser WebRTC transport.
 *
 * Supabase Realtime is used ONLY for WebRTC signalling (offer/answer/ICE).
 * Camera media never passes through Supabase.
 *
 * This is intentionally serverless: the cameraman phone and the OBS Browser
 * Source establish a direct RTCPeerConnection. On the same venue LAN this
 * normally uses local host candidates and keeps latency very low.
 *
 * For cameras outside the venue/NATs that block direct connectivity, a TURN
 * server must be supplied through VITE_WEBRTC_TURN_URL / credentials.
 */

import { supabase } from "@/integrations/supabase/client";

export type SignalMessage =
  | { type: "hello"; from: string; to?: string }
  | { type: "offer"; from: string; to?: string; sdp: RTCSessionDescriptionInit }
  | { type: "answer"; from: string; to?: string; sdp: RTCSessionDescriptionInit }
  | { type: "candidate"; from: string; to?: string; candidate: RTCIceCandidateInit }
  | { type: "bye"; from: string; to?: string };

export const WEBRTC_ICE_SERVERS: RTCIceServer[] = [
  { urls: ["stun:stun.l.google.com:19302", "stun:stun1.l.google.com:19302"] },
  ...(import.meta.env.VITE_WEBRTC_TURN_URL
    ? [{
        urls: import.meta.env.VITE_WEBRTC_TURN_URL,
        username: import.meta.env.VITE_WEBRTC_TURN_USERNAME || undefined,
        credential: import.meta.env.VITE_WEBRTC_TURN_CREDENTIAL || undefined,
      }]
    : []),
];

export function makePeerId(prefix: string) {
  return `${prefix}-${crypto.randomUUID()}`;
}

export function cameraSignalTopic(cameraId: string, accessCode: string) {
  // The access code is deliberately part of the topic. It prevents somebody
  // who only knows a public camera UUID from joining the signalling room.
  return `aarambhathon-webrtc-${cameraId}-${accessCode.toUpperCase()}`;
}

export function sendSignal(
  channel: ReturnType<typeof supabase.channel>,
  payload: SignalMessage,
) {
  return channel.send({ type: "broadcast", event: "signal", payload });
}

export function buildPeerConnection(
  onIceCandidate: (candidate: RTCIceCandidate) => void,
  onConnectionState: (state: RTCPeerConnectionState) => void,
) {
  const pc = new RTCPeerConnection({
    iceServers: WEBRTC_ICE_SERVERS,
    bundlePolicy: "max-bundle",
    rtcpMuxPolicy: "require",
  });

  pc.onicecandidate = (event) => {
    if (event.candidate) onIceCandidate(event.candidate);
  };
  pc.onconnectionstatechange = () => onConnectionState(pc.connectionState);
  return pc;
}

export function closePeer(pc: RTCPeerConnection | null) {
  if (!pc) return;
  try { pc.ontrack = null; pc.onicecandidate = null; pc.close(); } catch { /* noop */ }
}
