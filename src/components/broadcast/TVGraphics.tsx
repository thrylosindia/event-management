import { AnimatePresence, motion } from "framer-motion";
import { QRCodeSVG } from "qrcode.react";
import RankingReveal from "@/components/broadcast/RankingReveal";
import { BroadcastState, countdownRemaining, formatClock, useTick } from "@/lib/broadcast";

const panel = "border border-primary/25 bg-card/90 shadow-[0_16px_48px_-24px_hsl(var(--background))] backdrop-blur-xl";

export default function TVGraphics({ state }: { state: BroadcastState }) {
  useTick(250);
  const announcementFullscreen = state.announcement.visible && state.announcement.style === "fullscreen" && Boolean(state.announcement.message);
  const fullScreen = state.fullscreen.visible || state.image.visible || announcementFullscreen;
  const ranking = state.ranking.visible && state.ranking.entries.length > 0;
  const announcementLower = state.announcement.visible && state.announcement.style === "lower-third";
  const lowerVisible = !fullScreen && !ranking && (announcementLower || state.speaker.visible || state.lowerThird.visible);
  const lowerTitle = announcementLower
    ? state.announcement.message
    : state.speaker.visible
      ? state.speaker.name
      : state.lowerThird.name;
  const lowerContext = announcementLower
    ? state.announcement.title
    : state.speaker.visible
      ? [state.speaker.designation, state.speaker.organization].filter(Boolean).join(" • ")
      : [state.lowerThird.designation, state.lowerThird.organization].filter(Boolean).join(" • ");
  const stats = state.statistics.items.filter((item) => item.label.trim()).slice(0, 4);

  return (
    <div className="pointer-events-none absolute inset-0 z-20 overflow-hidden" aria-live="polite">
      <AnimatePresence>
        {state.liveBug.visible && !fullScreen && !ranking && (
          <motion.div initial={{ opacity: 0, y: -12 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }} className="absolute left-3 top-[4.5rem] flex items-center gap-2 border border-destructive/50 bg-card/90 px-2.5 py-1.5 sm:left-5 sm:top-[5.75rem]">
            <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-destructive" />
            <span className="text-[8px] font-black uppercase sm:text-[10px]">{state.liveBug.label}</span>
          </motion.div>
        )}

        {state.session.visible && state.session.title && !fullScreen && !ranking && (
          <motion.div initial={{ opacity: 0, x: 24 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: 24 }} className={`absolute right-3 top-[4.5rem] max-w-[48%] border-l-2 border-primary p-2 sm:right-5 sm:top-[5.75rem] sm:max-w-[38%] sm:p-3 ${panel}`}>
            <p className="text-[8px] font-black uppercase text-primary">Now in session</p>
            <p className="mt-1 truncate text-xs font-black uppercase lg:text-base">{state.session.title}</p>
            {state.session.subtitle && <p className="mt-1 line-clamp-2 text-[9px] text-foreground/80 lg:text-xs">{state.session.subtitle}</p>}
            <p className="mt-1 truncate text-[9px] text-muted-foreground lg:text-xs">{[state.session.time, state.session.room].filter(Boolean).join(" • ")}</p>
          </motion.div>
        )}

        {state.announcement.visible && state.announcement.style === "corner" && state.announcement.message && !fullScreen && !ranking && (
          <motion.div initial={{ opacity: 0, x: -24 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: -24 }} className={`absolute left-3 top-28 max-w-[48%] border-l-2 border-primary p-3 sm:left-5 lg:max-w-[34%] ${panel}`}>
            <p className="text-[8px] font-black uppercase text-primary">{state.announcement.title}</p>
            <p className="mt-1 line-clamp-3 text-xs font-black uppercase leading-tight sm:text-base">{state.announcement.message}</p>
          </motion.div>
        )}

        {!fullScreen && !ranking && state.qr.visible && state.qr.url && (
          <motion.div initial={{ opacity: 0, scale: 0.9 }} animate={{ opacity: 1, scale: 1 }} exit={{ opacity: 0 }} className={`absolute right-3 bottom-20 w-20 p-1.5 text-center sm:bottom-24 sm:w-28 sm:p-2 lg:w-36 ${panel}`}>
            <p className="mb-2 truncate text-[7px] font-black uppercase text-primary lg:text-[9px]">{state.qr.title}</p>
            <div className="bg-foreground p-1.5"><QRCodeSVG value={state.qr.url} size={112} level="H" className="h-auto w-full" /></div>
            {state.qr.cta && <p className="mt-1.5 truncate text-[7px] font-bold lg:text-[9px]">{state.qr.cta}</p>}
          </motion.div>
        )}

        {!fullScreen && !ranking && (state.statistics.visible || state.countdown.visible || state.sponsor.visible) && (
          <motion.aside initial={{ opacity: 0, x: 24 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0 }} className="absolute right-3 top-28 w-36 space-y-2 sm:w-44 lg:w-48">
            {state.statistics.visible && stats.length > 0 && (
              <div className={`${panel} border-l-2 border-l-primary p-3`}>
                <p className="truncate text-[8px] font-black uppercase text-primary">{state.statistics.title}</p>
                <div className="mt-2 space-y-1.5">{stats.map((item, index) => <div key={`${item.label}-${index}`} className="flex justify-between gap-2 text-[10px]"><span className="truncate text-foreground/70">{item.label}</span><b className="shrink-0 text-primary">{item.value}{item.unit}</b></div>)}</div>
              </div>
            )}
            {state.countdown.visible && <div className={`${panel} p-3`}><p className="truncate text-[8px] font-bold uppercase text-muted-foreground">{state.countdown.label}</p><p className="mt-1 text-2xl font-black tabular-nums text-primary">{formatClock(countdownRemaining(state.countdown))}</p></div>}
            {state.sponsor.visible && (state.sponsor.name || state.sponsor.logoUrl) && <div className={`${panel} p-3`}><p className="text-[8px] font-bold uppercase text-muted-foreground">{state.sponsor.tier}</p>{state.sponsor.logoUrl ? <img src={state.sponsor.logoUrl} alt={state.sponsor.name} className="mt-2 h-8 max-w-full object-contain object-left" /> : <p className="mt-1 truncate text-xs font-black">{state.sponsor.name}</p>}</div>}
          </motion.aside>
        )}

        {lowerVisible && lowerTitle && (
          <motion.div initial={{ opacity: 0, x: -32 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: -32 }} className="absolute inset-x-0 bottom-8 px-3 sm:bottom-10 sm:px-5 lg:px-7">
            <div className="max-w-[62%] sm:max-w-[68%] lg:max-w-[64%]">
              <div className="inline-flex bg-primary px-2.5 py-1 text-[7px] font-black uppercase text-primary-foreground sm:text-[9px]">{announcementLower ? "Event update" : state.speaker.visible ? "Speaker" : "Now on stage"}</div>
              <div className="flex items-center gap-3 border-l-4 border-primary bg-card/90 px-3 py-2 backdrop-blur-xl sm:gap-4 sm:px-5 sm:py-3">
                {state.speaker.visible && state.speaker.photoUrl && !announcementLower && <img src={state.speaker.photoUrl} alt="" className="h-12 w-12 shrink-0 object-cover sm:h-20 sm:w-20" />}
                <div className="min-w-0"><p className="line-clamp-2 text-sm font-black uppercase leading-tight sm:text-2xl lg:text-3xl">{lowerTitle}</p>
                {lowerContext && <p className="mt-1 truncate text-[8px] font-semibold uppercase text-foreground/70 sm:text-xs">{lowerContext}</p>}</div>
              </div>
            </div>
          </motion.div>
        )}

        {fullScreen && !ranking && (
          <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} className="absolute inset-0 grid place-items-center bg-background">
            {state.image.visible && state.image.url && <img src={state.image.url} alt={state.image.title} className={`absolute inset-0 h-full w-full ${state.image.fit === "cover" ? "object-cover" : "object-contain"}`} />}
            {state.fullscreen.visible && <div className="relative max-w-[80%] text-center"><p className="text-3xl font-black uppercase sm:text-6xl lg:text-8xl">{state.fullscreen.title}</p>{state.fullscreen.subtitle && <p className="mt-4 text-sm font-bold uppercase text-primary sm:text-2xl">{state.fullscreen.subtitle}</p>}</div>}
            {announcementFullscreen && <div className="relative max-w-[82%] border-y border-primary/40 py-8 text-center sm:py-14"><p className="text-xs font-black uppercase text-primary sm:text-base">{state.announcement.title}</p><p className="mt-4 text-3xl font-black uppercase leading-tight sm:text-6xl lg:text-8xl">{state.announcement.message}</p></div>}
          </motion.div>
        )}
      </AnimatePresence>

      {ranking && <div className="absolute inset-0 bg-background"><RankingReveal state={state} variant="page" /></div>}
      {state.blackout && <div className="absolute inset-0 z-50 bg-background" />}
    </div>
  );
}