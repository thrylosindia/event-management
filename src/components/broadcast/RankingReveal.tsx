/**
 * AARAMBHATHON — cinematic rankings reveal.
 *
 * One renderer shared by the OBS browser source (/broadcast/rankings) and the
 * public full-screen page (/rankings). It is driven entirely by the shared
 * realtime broadcast state, so the director's "reveal next" click plays the
 * same animation everywhere at once.
 *
 * Reveal order is last place first: 10th → 9th → … → 1st.
 */
import { useEffect, useRef, useState } from "react";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import {
  BroadcastState,
  currentRankingEntry,
  nextRankingEntry,
  RankingEntry,
  settledRankingEntries,
} from "@/lib/broadcast";

const ordinal = (n: number) => {
  const rest = n % 100;
  if (rest >= 11 && rest <= 13) return `${n}th`;
  return `${n}${["th", "st", "nd", "rd"][n % 10] ?? "th"}`;
};

const cardShell =
  "rounded-[28px] border border-primary/30 backdrop-blur-xl shadow-[0_40px_120px_-40px_rgba(0,0,0,0.95)]";

const cardStyle: React.CSSProperties = {
  background: "linear-gradient(130deg, hsl(var(--background) / 0.96), hsl(var(--background) / 0.7))",
};

function RankRow({ entry, compact }: { entry: RankingEntry; compact: boolean }) {
  const top3 = entry.position <= 3;
  return (
    <motion.div
      layoutId={`rank-${entry.teamId}`}
      layout
      transition={{ type: "spring", stiffness: 190, damping: 26 }}
      className={`flex items-center gap-4 ${cardShell} ${compact ? "px-4 py-2.5" : "px-6 py-4"} ${
        top3 ? "border-primary/60" : ""
      }`}
      style={{
        ...cardStyle,
        boxShadow: top3 ? "0 0 46px -14px hsl(var(--primary))" : cardStyle.boxShadow,
      }}
    >
      <span
        className={`font-black tabular-nums text-primary ${compact ? "text-2xl w-14" : "text-4xl w-20"}`}
        style={{ textShadow: "0 0 24px hsl(var(--primary) / 0.7)" }}
      >
        {entry.position}
      </span>
      <span className="h-8 w-px shrink-0 bg-primary/30" />
      <div className="min-w-0 flex-1">
        <p
          className={`truncate font-extrabold uppercase tracking-wide text-foreground ${
            compact ? "text-base" : "text-2xl"
          }`}
        >
          {entry.teamName}
        </p>
        <p className={`font-mono tracking-[0.3em] text-primary/70 ${compact ? "text-[10px]" : "text-xs"}`}>
          {entry.teamId}
        </p>
      </div>
    </motion.div>
  );
}

export default function RankingReveal({
  state,
  variant = "obs",
}: {
  state: BroadcastState;
  variant?: "obs" | "page";
}) {
  const r = state.ranking;
  const reduce = useReducedMotion();
  const settled = settledRankingEntries(r);
  const current = currentRankingEntry(r);
  const upcoming = nextRankingEntry(r);

  // Local cinematic timing: the shared state only says *what* is revealed, each
  // screen plays the hero card for the same duration and then settles it.
  const [spotlight, setSpotlight] = useState<RankingEntry | null>(null);
  const prevRevealed = useRef(r.revealed);
  const holdMs = reduce ? 900 : 3200;

  useEffect(() => {
    if (r.revealed > prevRevealed.current && current) {
      setSpotlight(current);
      const t = window.setTimeout(() => setSpotlight(null), holdMs);
      prevRevealed.current = r.revealed;
      return () => window.clearTimeout(t);
    }
    prevRevealed.current = r.revealed;
    setSpotlight(null);
  }, [r.revealed, r.cue, current, holdMs]);

  const show = r.visible && !state.blackout && r.entries.length > 0;
  const compact = settled.length > 10;
  const visibleRows = settled.slice(0, compact ? 24 : 10);
  const hidden = settled.length - visibleRows.length;

  return (
    <div className={`relative h-full w-full ${variant === "page" ? "overflow-hidden" : ""}`}>
      <AnimatePresence>
        {show && (
          <motion.div
            key="rankings"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.4 }}
            className="absolute inset-0 flex flex-col items-center px-[4vw] py-[4vh]"
          >
            {/* heading */}
            <div className="text-center">
              <p className="text-[0.7vw] min-text-xs font-black uppercase tracking-[0.55em] text-primary/70">
                {r.subtitle}
              </p>
              <h2 className="mt-2 text-[3vw] font-black uppercase leading-none tracking-tight text-foreground md:text-[2.6vw]">
                {r.title}
              </h2>
              <div className="mx-auto mt-3 h-[3px] w-[16vw] rounded-full bg-gradient-to-r from-transparent via-primary to-transparent" />
            </div>

            {/* settled leaderboard */}
            <motion.div
              layout
              className={`mt-[3vh] grid w-full max-w-[1500px] gap-2.5 ${
                compact ? "grid-cols-2" : "grid-cols-1 max-w-[900px]"
              }`}
            >
              <AnimatePresence initial={false}>
                {visibleRows.map((entry) =>
                  spotlight && spotlight.teamId === entry.teamId ? null : (
                    <RankRow key={entry.teamId} entry={entry} compact={compact} />
                  ),
                )}
              </AnimatePresence>
            </motion.div>
            {hidden > 0 && (
              <p className="mt-3 text-xs font-semibold uppercase tracking-[0.3em] text-primary/60">
                + {hidden} more places
              </p>
            )}
          </motion.div>
        )}
      </AnimatePresence>

      {/* suspense screen — announces the position without exposing the team */}
      <AnimatePresence>
        {show && !spotlight && upcoming && r.phase === "running" && (
          <motion.div
            key={`suspense-${upcoming.position}`}
            initial={{ opacity: 0, scale: reduce ? 1 : 0.94 }}
            animate={{ opacity: 1, scale: 1 }}
            exit={{ opacity: 0, scale: reduce ? 1 : 1.04 }}
            transition={{ duration: 0.45 }}
            className="pointer-events-none absolute inset-x-0 bottom-[6vh] flex justify-center"
          >
            <div className={`${cardShell} px-10 py-5 text-center`} style={cardStyle}>
              <p className="text-[11px] font-black uppercase tracking-[0.5em] text-primary/70">Coming up</p>
              <motion.p
                animate={reduce ? undefined : { opacity: [1, 0.55, 1] }}
                transition={{ duration: 1.6, repeat: Infinity }}
                className="mt-1 text-[2.4vw] font-black uppercase leading-none text-foreground"
              >
                {ordinal(upcoming.position)} Place
              </motion.p>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* hero reveal card — shrinks into its row when the hold ends */}
      <AnimatePresence>
        {show && spotlight && (
          <motion.div
            key="spotlight-backdrop"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="absolute inset-0 bg-black/70 backdrop-blur-[2px]"
          />
        )}
        {show && spotlight && (
          <div key="spotlight" className="absolute inset-0 flex items-center justify-center px-[6vw]">
            <motion.div
              layoutId={`rank-${spotlight.teamId}`}
              layout
              initial={reduce ? { opacity: 0 } : { opacity: 0, scale: 0.7, y: 40 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              transition={{ type: "spring", stiffness: 160, damping: 22 }}
              className={`${cardShell} w-full max-w-[1100px] px-[5vw] py-[6vh] text-center`}
              style={{ ...cardStyle, boxShadow: "0 0 130px -30px hsl(var(--primary))" }}
            >
              <p className="text-[1vw] font-black uppercase tracking-[0.55em] text-primary">
                {ordinal(spotlight.position)} Place
              </p>
              <p
                className="mt-[2vh] text-[7vw] font-black leading-none tabular-nums text-primary"
                style={{ textShadow: "0 0 70px hsl(var(--primary) / 0.8)" }}
              >
                {spotlight.position}
              </p>
              <p className="mt-[3vh] text-[3.4vw] font-black uppercase leading-none tracking-tight text-foreground">
                {spotlight.teamName}
              </p>
              <p className="mt-[1.5vh] font-mono text-[1.2vw] tracking-[0.45em] text-primary/80">{spotlight.teamId}</p>
            </motion.div>
          </div>
        )}
      </AnimatePresence>
    </div>
  );
}
