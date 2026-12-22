import { useEffect } from "react";
import RankingReveal from "@/components/broadcast/RankingReveal";
import { useBroadcastState } from "@/lib/broadcast";

/** Public full-screen rankings presentation (projector / second screen / phone). */
export default function Rankings() {
  const { state, loading } = useBroadcastState();

  useEffect(() => {
    document.title = "Aarambhathon — Live Rankings";
    return () => { document.title = "Aarambhathon"; };
  }, []);

  const live = state.ranking.visible && state.ranking.entries.length > 0 && !state.blackout;

  return (
    <main className="relative min-h-screen overflow-hidden bg-background text-foreground">
      <div className="pointer-events-none absolute inset-0 opacity-70" style={{ background: "radial-gradient(70% 55% at 50% 0%, hsl(var(--primary) / 0.16), transparent 70%)" }} />
      <div className="relative h-screen w-full">
        {live ? (
          <RankingReveal state={state} variant="page" />
        ) : (
          <div className="flex h-full flex-col items-center justify-center px-6 text-center">
            <p className="text-xs font-black uppercase tracking-[0.55em] text-primary/70">Aarambhathon 2.0</p>
            <h1 className="mt-4 text-4xl font-black uppercase tracking-tight md:text-6xl">Rankings reveal</h1>
            <p className="mt-4 max-w-xl text-muted-foreground">
              {loading ? "Connecting to the live show…" : "The standings will appear here the moment the reveal begins."}
            </p>
          </div>
        )}
      </div>
    </main>
  );
}
