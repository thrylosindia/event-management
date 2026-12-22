import { useEffect, useMemo, useRef, useState } from "react";
import { ExternalLink, Maximize, Minimize, RefreshCw, Volume2, VolumeX } from "lucide-react";
import { Button } from "@/components/ui/button";
import { formatDuration, useBroadcastState } from "@/lib/broadcast";
import logo from "@/assets/aarambhathon-logo.png";
import TVGraphics from "@/components/broadcast/TVGraphics";

function extractYouTubeVideoId(value: string): string {
  const input = value.trim();
  if (!input) return "";
  if (/^[a-zA-Z0-9_-]{11}$/.test(input)) return input;

  try {
    const url = new URL(input);
    const watchId = url.searchParams.get("v");
    if (watchId) return watchId;
    const pathMatch = url.pathname.match(/\/(?:live|embed)\/([^/?]+)/);
    if (pathMatch?.[1]) return pathMatch[1];
    if (url.hostname.includes("youtu.be")) return url.pathname.split("/").filter(Boolean)[0] || "";
  } catch {
    return "";
  }
  return "";
}

export default function BroadcastTV() {
  const { state, connected } = useBroadcastState();
  const stageRef = useRef<HTMLDivElement>(null);
  const playerRef = useRef<HTMLIFrameElement>(null);
  const [muted, setMuted] = useState(true);
  const [fullscreen, setFullscreen] = useState(false);
  const [playerReady, setPlayerReady] = useState(false);

  const videoId = useMemo(() => extractYouTubeVideoId(state.youtube.videoId), [state.youtube.videoId]);
  const embedUrl = useMemo(() => {
    if (!videoId) return "";
    const params = new URLSearchParams({
      autoplay: "1", mute: "1", playsinline: "1", controls: "0", disablekb: "1",
      fs: "0", rel: "0", modestbranding: "1", iv_load_policy: "3", enablejsapi: "1",
      origin: window.location.origin,
    });
    return `https://www.youtube-nocookie.com/embed/${videoId}?${params.toString()}`;
  }, [videoId]);

  const announcementTicker = state.announcement.visible && state.announcement.style === "ticker" && state.announcement.message
    ? [state.announcement.message]
    : [];
  const tickerMessages = state.ticker.visible ? [...announcementTicker, ...state.ticker.messages.filter(Boolean)] : announcementTicker;
  const tickerLine = tickerMessages.length
    ? tickerMessages.join("     •     ")
    : "AARAMBHATHON 2026     •     OFFICIAL LIVE EVENT CHANNEL";

  useEffect(() => {
    document.title = "Aarambhathon TV — Live Event Broadcast";
    const onFullscreen = () => setFullscreen(Boolean(document.fullscreenElement));
    document.addEventListener("fullscreenchange", onFullscreen);
    return () => document.removeEventListener("fullscreenchange", onFullscreen);
  }, []);

  const sendPlayerCommand = (func: "mute" | "unMute") => {
    playerRef.current?.contentWindow?.postMessage(JSON.stringify({ event: "command", func, args: [] }), "*");
  };

  const toggleSound = () => {
    const nextMuted = !muted;
    sendPlayerCommand(nextMuted ? "mute" : "unMute");
    setMuted(nextMuted);
  };

  const toggleFullscreen = async () => {
    if (document.fullscreenElement) await document.exitFullscreen();
    else await stageRef.current?.requestFullscreen();
  };

  return (
    <main className="min-h-screen overflow-hidden bg-background text-foreground">
      <section className="mx-auto flex min-h-screen w-full max-w-[1920px] items-center p-0 sm:p-4 lg:p-7">
        <div
          ref={stageRef}
          className="tv-stage relative aspect-video w-full overflow-hidden border border-border bg-card shadow-[var(--tv-stage-shadow)] sm:rounded-md"
        >
          {videoId ? (
            <div className="absolute inset-0 overflow-hidden">
              <iframe
                ref={playerRef}
                key={videoId}
                title="Aarambhathon official live program"
                src={embedUrl}
                className="pointer-events-none absolute left-1/2 top-1/2 h-[112%] w-[112%] -translate-x-1/2 -translate-y-1/2 border-0"
                allow="autoplay; encrypted-media; picture-in-picture"
                referrerPolicy="strict-origin-when-cross-origin"
                onLoad={() => setPlayerReady(true)}
              />
            </div>
          ) : (
            <div className="absolute inset-0 grid place-items-center bg-[var(--tv-holding-background)]">
              <div className="max-w-xl px-8 text-center">
                <img src={logo} alt="Aarambhathon" className="mx-auto h-20 w-20 object-contain opacity-80 sm:h-28 sm:w-28" />
                <p className="mt-6 text-2xl font-black uppercase sm:text-5xl">{state.youtube.holdingMessage}</p>
                <p className="mt-3 text-xs uppercase tracking-[.3em] text-muted-foreground">Program feed standing by</p>
              </div>
            </div>
          )}

          <div className="pointer-events-none absolute inset-0 bg-[var(--tv-video-shade)]" />
          <div className="tv-scanlines pointer-events-none absolute inset-0 opacity-20" />

          {/* Opaque brand band: keeps external player chrome from ever showing. */}
          <div className="pointer-events-none absolute inset-x-0 top-0 z-10 h-16 border-b border-border bg-card sm:h-20 lg:h-24" />

          <header className="pointer-events-none absolute inset-x-0 top-0 z-20 flex items-start justify-between p-3 sm:p-4 lg:p-6">
            <div className="flex items-start gap-2 sm:gap-3">
              <img src={logo} alt="" className="h-9 w-9 object-contain drop-shadow-[var(--tv-logo-shadow)] sm:h-12 sm:w-12" />
              <div>
                <div className="flex items-center gap-2">
                  <span className={`inline-flex items-center gap-1.5 border px-2 py-1 text-[8px] font-black uppercase sm:text-[10px] ${state.youtube.live ? "border-destructive/60 bg-destructive text-destructive-foreground" : "border-border bg-card/80 text-muted-foreground"}`}>
                    <span className={`h-1.5 w-1.5 rounded-full ${state.youtube.live ? "animate-pulse bg-destructive-foreground" : "bg-muted-foreground"}`} />
                    {state.youtube.live ? "Live" : "Standby"}
                  </span>
                  <h1 className="text-sm font-black uppercase sm:text-xl lg:text-2xl">Aarambhathon <span className="font-normal text-primary">/ TV</span></h1>
                </div>
                <p className="mt-1 hidden text-[8px] font-semibold uppercase tracking-[.3em] text-primary/80 sm:block">Official event broadcast</p>
              </div>
            </div>

            <div className="hidden items-stretch border border-border bg-card/75 backdrop-blur-md sm:flex">
              <div className="px-3 py-2 lg:px-4">
                <p className="text-[8px] font-bold uppercase text-muted-foreground">Program</p>
                <p className="mt-0.5 max-w-44 truncate text-[10px] font-bold uppercase lg:text-xs">{state.programScene}</p>
              </div>
              <div className="border-l border-border px-3 py-2 lg:px-4">
                <p className="text-[8px] font-bold uppercase text-muted-foreground">On air</p>
                <p className="mt-0.5 text-[10px] font-bold tabular-nums lg:text-xs">{state.broadcastStartedAt ? formatDuration(state.broadcastStartedAt) : "STANDBY"}</p>
              </div>
              <div className="flex items-center border-l border-border px-2">
                <span className={`h-2 w-2 rounded-full ${connected ? "bg-primary" : "bg-destructive"}`} />
              </div>
            </div>
          </header>
          <TVGraphics state={state} />

          <div className="absolute inset-x-0 bottom-0 z-30 flex h-8 items-center overflow-hidden border-t border-border bg-card sm:h-10">
            <div className="z-10 flex h-full shrink-0 items-center bg-primary px-3 text-[8px] font-black uppercase text-primary-foreground sm:px-5 sm:text-[10px]">Aarambhathon Wire</div>
            <div className="min-w-0 flex-1 overflow-hidden">
               <div className="tv-ticker-track flex w-max whitespace-nowrap text-[8px] font-semibold uppercase text-foreground/70 sm:text-[10px]" style={{ animationDuration: `${Math.max(8, state.ticker.speedSec)}s`, animationPlayState: tickerMessages.length > 0 && state.ticker.running ? "running" : "paused" }}>
                <span className="px-8">{tickerLine}</span><span className="px-8" aria-hidden="true">{tickerLine}</span>
              </div>
            </div>
          </div>

          <div className="absolute bottom-12 right-3 z-40 flex gap-1.5 sm:bottom-14 sm:right-5">
            {videoId && !playerReady && <RefreshCw className="mr-1 h-4 w-4 animate-spin text-primary" aria-label="Loading broadcast" />}
            <Button size="icon" variant="outline" className="h-8 w-8 border-border bg-card/75 backdrop-blur sm:h-9 sm:w-9" onClick={toggleSound} aria-label={muted ? "Turn sound on" : "Mute sound"} title={muted ? "Turn sound on" : "Mute sound"}>
              {muted ? <VolumeX /> : <Volume2 />}
            </Button>
            <Button size="icon" variant="outline" className="h-8 w-8 border-border bg-card/75 backdrop-blur sm:h-9 sm:w-9" onClick={() => void toggleFullscreen()} aria-label={fullscreen ? "Exit full screen" : "Enter full screen"} title={fullscreen ? "Exit full screen" : "Enter full screen"}>
              {fullscreen ? <Minimize /> : <Maximize />}
            </Button>
          </div>

        </div>

        {videoId && (
          <a href={`https://www.youtube.com/watch?v=${videoId}`} target="_blank" rel="noopener noreferrer" className="sr-only focus:not-sr-only focus:fixed focus:bottom-4 focus:left-4 focus:z-[60] focus:inline-flex focus:items-center focus:gap-2 focus:bg-card focus:px-4 focus:py-2 focus:text-sm focus:text-foreground">
            Open backup player <ExternalLink className="h-4 w-4" />
          </a>
        )}
      </section>
    </main>
  );
}