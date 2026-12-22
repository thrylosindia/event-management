/**
 * AARAMBHATHON LIVE — on-air graphics package.
 *
 * Each export below is a standalone route mounted as an OBS Browser Source at
 * 1920x1080 with a transparent background. Every graphic is driven purely by
 * the shared realtime broadcast state, so nothing has to be clicked twice:
 * the director toggles it in the control room, the graphic animates on air.
 */
import { useEffect, useMemo, useState } from "react";
import {
  BroadcastState,
  countdownRemaining,
  formatClock,
  useBroadcastState,
} from "@/lib/broadcast";
import { AccentBar, GfxIn, TransparentStage, glassPanel, panelStyle } from "@/components/broadcast/GraphicShell";
import logo from "@/assets/aarambhathon-logo.png";
import { QRCodeSVG } from "qrcode.react";

/* ------------------------------- shared bits ------------------------------ */

const useNow = (ms = 250) => {
  const [, set] = useState(0);
  useEffect(() => {
    const t = window.setInterval(() => set((n) => n + 1), ms);
    return () => window.clearInterval(t);
  }, [ms]);
};

/** Graphics hide themselves whenever the director hits BLACKOUT. */
function useGfx(): BroadcastState {
  const { state } = useBroadcastState();
  return state;
}

const Wordmark = ({ size = 46 }: { size?: number }) => (
  <img src={logo} alt="" style={{ height: size, width: size }} className="object-contain drop-shadow-[0_0_18px_hsl(var(--primary)/0.7)]" />
);

/* ------------------------------- lower third ------------------------------ */

export const LowerThirdGfx = () => {
  const s = useGfx();
  const lt = s.lowerThird;
  const show = lt.visible && !s.blackout && !!lt.name;

  return (
    <TransparentStage>
      <GfxIn show={show} from="left" className="absolute left-[70px] bottom-[120px]">
        <div className={`flex items-stretch gap-5 rounded-2xl px-7 py-5 pr-14 ${glassPanel}`} style={panelStyle}>
          <AccentBar className="w-[6px]" />
          <div>
            <p className="text-[46px] leading-[1.05] font-extrabold tracking-tight text-foreground">{lt.name}</p>
            {(lt.designation || lt.organization) && (
              <p className="mt-2 text-[22px] font-medium tracking-wide text-primary">
                {[lt.designation, lt.organization].filter(Boolean).join("  •  ")}
              </p>
            )}
          </div>
        </div>
      </GfxIn>
    </TransparentStage>
  );
};

/* --------------------------------- speaker -------------------------------- */

export const SpeakerGfx = () => {
  const s = useGfx();
  const sp = s.speaker;
  const show = sp.visible && !s.blackout && !!sp.name;

  return (
    <TransparentStage>
      <GfxIn show={show} from="bottom" className="absolute left-[70px] bottom-[110px]">
        <div className={`flex items-center gap-6 rounded-3xl p-6 pr-16 ${glassPanel}`} style={panelStyle}>
          {sp.photoUrl && (
            <img
              src={sp.photoUrl}
              alt=""
              className="h-[168px] w-[168px] rounded-2xl object-cover border-2 border-primary/50 shadow-[0_0_40px_-10px_hsl(var(--primary))]"
            />
          )}
          <div className="max-w-[900px]">
            <p className="text-[13px] font-bold uppercase tracking-[0.42em] text-primary">Speaker</p>
            <p className="mt-2 text-[54px] leading-[1.03] font-extrabold tracking-tight">{sp.name}</p>
            {(sp.designation || sp.organization) && (
              <p className="mt-2 text-[24px] text-muted-foreground">
                {[sp.designation, sp.organization].filter(Boolean).join("  •  ")}
              </p>
            )}
            {sp.sessionTitle && (
              <p className="mt-4 inline-block rounded-full border border-primary/40 bg-primary/10 px-5 py-2 text-[19px] font-semibold text-primary">
                {sp.sessionTitle}
              </p>
            )}
          </div>
        </div>
      </GfxIn>
    </TransparentStage>
  );
};

/* --------------------------------- session -------------------------------- */

export const SessionGfx = () => {
  const s = useGfx();
  const se = s.session;
  const show = se.visible && !s.blackout && !!se.title;

  return (
    <TransparentStage>
      <GfxIn show={show} from="right" className="absolute right-[70px] top-[110px]">
        <div className={`min-w-[520px] rounded-3xl p-8 ${glassPanel}`} style={panelStyle}>
          <p className="text-[13px] font-bold uppercase tracking-[0.42em] text-primary">Now in session</p>
          <p className="mt-3 text-[40px] leading-tight font-extrabold tracking-tight">{se.title}</p>
          {se.subtitle && <p className="mt-2 text-[22px] text-muted-foreground">{se.subtitle}</p>}
          <div className="mt-5 flex flex-wrap gap-3">
            {se.time && (
              <span className="rounded-full border border-primary/35 bg-primary/10 px-4 py-1.5 text-[18px] font-semibold text-primary">
                {se.time}
              </span>
            )}
            {se.room && (
              <span className="rounded-full border border-border bg-muted/40 px-4 py-1.5 text-[18px] font-semibold text-foreground">
                {se.room}
              </span>
            )}
          </div>
        </div>
      </GfxIn>
    </TransparentStage>
  );
};

/* -------------------------------- countdown ------------------------------- */

export const CountdownGfx = () => {
  const s = useGfx();
  useNow(200);
  const c = s.countdown;
  const ms = countdownRemaining(c);
  const show = c.visible && !s.blackout;
  const urgent = ms <= 10000;

  return (
    <TransparentStage>
      <GfxIn show={show} from="scale" className="absolute inset-0 grid place-items-center">
        <div className={`rounded-[40px] px-24 py-16 text-center ${glassPanel}`} style={panelStyle}>
          <div className="flex items-center justify-center gap-4">
            <Wordmark size={54} />
            <p className="text-[16px] font-bold uppercase tracking-[0.5em] text-primary">{c.label}</p>
          </div>
          <p
            className="mt-8 font-extrabold tabular-nums leading-none"
            style={{
              fontSize: 190,
              color: urgent ? "hsl(var(--destructive))" : "hsl(var(--primary))",
              textShadow: urgent
                ? "0 0 70px hsl(var(--destructive) / 0.65)"
                : "0 0 70px hsl(var(--primary) / 0.6)",
            }}
          >
            {formatClock(ms)}
          </p>
          {ms === 0 && <p className="mt-6 text-[30px] font-bold tracking-[0.3em] text-foreground">STARTING NOW</p>}
        </div>
      </GfxIn>
    </TransparentStage>
  );
};

/* ----------------------------------- QR ----------------------------------- */

export const QrGfx = () => {
  const s = useGfx();
  const q = s.qr;
  const show = q.visible && !s.blackout && !!q.url;
  return (
    <TransparentStage>
      <GfxIn show={show} from="right" className="absolute right-[70px] bottom-[120px]">
        <div className={`w-[430px] rounded-3xl p-8 text-center ${glassPanel}`} style={panelStyle}>
          <p className="text-[15px] font-bold uppercase tracking-[0.4em] text-primary">{q.title}</p>
          {q.subtitle && <p className="mt-2 text-[20px] text-muted-foreground">{q.subtitle}</p>}
          <div className="mt-6 rounded-2xl bg-white p-4">
            <QRCodeSVG value={q.url} size={340} level="H" includeMargin bgColor="#ffffff" fgColor="#000000" />
          </div>
          {q.cta && <p className="mt-5 text-[22px] font-bold text-foreground">{q.cta}</p>}
        </div>
      </GfxIn>
    </TransparentStage>
  );
};

/* -------------------------------- statistics ------------------------------ */

export const StatisticsGfx = () => {
  const s = useGfx();
  const st = s.statistics;
  const show = st.visible && !s.blackout && st.items.length > 0;
  const max = useMemo(
    () => Math.max(1, ...st.items.map((i) => Number(String(i.value).replace(/[^\d.]/g, "")) || 0)),
    [st.items],
  );

  return (
    <TransparentStage>
      <GfxIn show={show} from="bottom" className="absolute inset-x-0 bottom-[100px] flex justify-center">
        <div className={`rounded-[34px] px-14 py-10 ${glassPanel}`} style={panelStyle}>
          <p className="text-center text-[15px] font-bold uppercase tracking-[0.45em] text-primary">{st.title}</p>

          {st.mode === "bar" ? (
            <div className="mt-8 w-[1200px] space-y-5">
              {st.items.map((i, n) => {
                const v = Number(String(i.value).replace(/[^\d.]/g, "")) || 0;
                return (
                  <div key={n}>
                    <div className="flex justify-between text-[22px] font-semibold">
                      <span>{i.label}</span>
                      <span className="text-primary tabular-nums">
                        {i.value}
                        {i.unit}
                      </span>
                    </div>
                    <div className="mt-2 h-4 rounded-full bg-muted/50 overflow-hidden">
                      <div
                        className="h-full rounded-full transition-all duration-700"
                        style={{
                          width: `${Math.min(100, (v / (i.max || max)) * 100)}%`,
                          background: "linear-gradient(90deg, hsl(var(--primary)), hsl(var(--secondary)))",
                          boxShadow: "0 0 24px -4px hsl(var(--primary))",
                        }}
                      />
                    </div>
                  </div>
                );
              })}
            </div>
          ) : st.mode === "leaderboard" ? (
            <div className="mt-8 w-[1000px] space-y-3">
              {st.items.map((i, n) => (
                <div
                  key={n}
                  className="flex items-center gap-5 rounded-2xl border border-primary/20 bg-primary/[0.06] px-6 py-4"
                >
                  <span className="grid h-11 w-11 place-items-center rounded-xl bg-primary text-primary-foreground text-[22px] font-extrabold">
                    {n + 1}
                  </span>
                  <span className="flex-1 text-[26px] font-bold">{i.label}</span>
                  <span className="text-[28px] font-extrabold tabular-nums text-primary">
                    {i.value}
                    {i.unit}
                  </span>
                </div>
              ))}
            </div>
          ) : (
            <div className="mt-8 flex gap-12">
              {st.items.map((i, n) => (
                <div key={n} className="min-w-[210px] text-center">
                  <p
                    className="text-[76px] font-extrabold leading-none tabular-nums text-primary"
                    style={{ textShadow: "0 0 44px hsl(var(--primary) / 0.55)" }}
                  >
                    {i.value}
                    <span className="text-[38px]">{i.unit}</span>
                  </p>
                  <p className="mt-3 text-[19px] font-semibold uppercase tracking-[0.2em] text-muted-foreground">
                    {i.label}
                  </p>
                </div>
              ))}
            </div>
          )}
        </div>
      </GfxIn>
    </TransparentStage>
  );
};

/* ------------------------------ announcement ------------------------------ */

export const AnnouncementGfx = () => {
  const s = useGfx();
  const a = s.announcement;
  const show = a.visible && !s.blackout && !!a.message;

  const body = (
    <div className={`rounded-3xl p-8 ${glassPanel}`} style={panelStyle}>
      <p className="text-[14px] font-bold uppercase tracking-[0.45em] text-accent">{a.title}</p>
      <p className="mt-3 text-[38px] font-extrabold leading-tight">{a.message}</p>
    </div>
  );

  return (
    <TransparentStage>
      {a.style === "fullscreen" ? (
        <GfxIn show={show} from="scale" className="absolute inset-0 grid place-items-center px-24">
          <div
            className={`w-full max-w-[1500px] rounded-[40px] p-20 text-center ${glassPanel}`}
            style={panelStyle}
          >
            <p className="text-[18px] font-bold uppercase tracking-[0.5em] text-accent">{a.title}</p>
            <p className="mt-8 text-[74px] font-extrabold leading-[1.08]">{a.message}</p>
          </div>
        </GfxIn>
      ) : a.style === "corner" ? (
        <GfxIn show={show} from="right" className="absolute right-[70px] top-[110px] max-w-[620px]">
          {body}
        </GfxIn>
      ) : (
        <GfxIn show={show} from="bottom" className="absolute left-[70px] bottom-[130px] max-w-[1200px]">
          {body}
        </GfxIn>
      )}
    </TransparentStage>
  );
};

/* --------------------------------- sponsor -------------------------------- */

export const SponsorGfx = () => {
  const s = useGfx();
  const sp = s.sponsor;
  const show = sp.visible && !s.blackout && (!!sp.name || !!sp.logoUrl);

  return (
    <TransparentStage>
      <GfxIn show={show} from="bottom" className="absolute inset-x-0 bottom-[110px] flex justify-center">
        <div className={`flex items-center gap-9 rounded-[34px] px-14 py-8 ${glassPanel}`} style={panelStyle}>
          {sp.logoUrl && <img src={sp.logoUrl} alt="" className="h-[110px] max-w-[320px] object-contain" />}
          <div className="max-w-[820px]">
            <p className="text-[13px] font-bold uppercase tracking-[0.45em] text-accent">{sp.tier}</p>
            <p className="mt-2 text-[46px] font-extrabold leading-tight">{sp.name}</p>
            {sp.message && <p className="mt-2 text-[22px] text-muted-foreground">{sp.message}</p>}
            {sp.website && <p className="mt-2 text-[20px] font-semibold text-primary">{sp.website}</p>}
          </div>
        </div>
      </GfxIn>
    </TransparentStage>
  );
};

/* --------------------------------- ticker --------------------------------- */

export const TickerGfx = () => {
  const s = useGfx();
  const t = s.ticker;
  const messages = t.messages.filter(Boolean);
  const show = t.visible && !s.blackout && messages.length > 0;
  const line = messages.join("     •     ");

  return (
    <TransparentStage>
      <GfxIn show={show} from="bottom" className="absolute inset-x-0 bottom-0">
        <div
          className="flex items-center gap-6 border-t border-primary/30 py-4"
          style={{ background: "linear-gradient(90deg, hsl(var(--background) / 0.96), hsl(var(--background) / 0.86))" }}
        >
          <div className="flex shrink-0 items-center gap-3 bg-primary px-7 py-3">
            <Wordmark size={30} />
            <span className="text-[19px] font-extrabold uppercase tracking-[0.28em] text-primary-foreground">
              Aarambhathon
            </span>
          </div>
          <div className="relative flex-1 overflow-hidden">
            <div
              className="whitespace-nowrap text-[26px] font-semibold tracking-wide text-foreground"
              style={{
                animation: `bcast-marquee ${Math.max(8, t.speedSec)}s linear infinite`,
                animationPlayState: t.running ? "running" : "paused",
              }}
            >
              {line}
              <span className="px-12">•</span>
              {line}
            </div>
          </div>
        </div>
        <style>{`@keyframes bcast-marquee { from { transform: translateX(0); } to { transform: translateX(-50%); } }`}</style>
      </GfxIn>
    </TransparentStage>
  );
};

/* ------------------------------- fullscreen ------------------------------- */

export const FullscreenGfx = () => {
  const s = useGfx();
  const f = s.fullscreen;
  const img = s.image;
  const showImage = img.visible && !s.blackout && !!img.url;
  const show = f.visible && !s.blackout && (!!f.title || !!f.imageUrl);

  return (
    <TransparentStage>
      <GfxIn show={showImage} from="scale" className="absolute inset-0">
        <img src={img.url} alt="" className="h-full w-full" style={{ objectFit: img.fit === "cover" ? "cover" : "contain" }} />
        {img.title && (
          <p className="absolute inset-x-0 bottom-16 text-center text-[40px] font-extrabold drop-shadow-lg">
            {img.title}
          </p>
        )}
      </GfxIn>

      <GfxIn show={show} from="scale" className="absolute inset-0">
        <div
          className="absolute inset-0"
          style={{ background: "linear-gradient(140deg, hsl(var(--background) / 0.97), hsl(195 100% 8% / 0.95))" }}
        />
        {f.imageUrl && <img src={f.imageUrl} alt="" className="absolute inset-0 h-full w-full object-cover opacity-25" />}
        <div className="absolute inset-0 grid place-items-center px-28 text-center">
          <div>
            <div className="flex justify-center">
              <Wordmark size={110} />
            </div>
            <p className="mt-10 text-[104px] font-extrabold leading-[1.02] tracking-tight">{f.title}</p>
            {f.subtitle && <p className="mt-6 text-[38px] text-primary">{f.subtitle}</p>}
          </div>
        </div>
      </GfxIn>
    </TransparentStage>
  );
};

/* --------------------------------- live bug ------------------------------- */

export const LiveBugGfx = () => {
  const s = useGfx();
  const show = s.liveBug.visible && !s.blackout;

  return (
    <TransparentStage>
      <GfxIn show={show} from="top" className="absolute left-[64px] top-[56px]">
        <div className={`flex items-center gap-4 rounded-2xl px-6 py-3.5 ${glassPanel}`} style={panelStyle}>
          <Wordmark size={38} />
          <span className="flex items-center gap-2 rounded-full bg-destructive px-4 py-1.5">
            <span className="h-2.5 w-2.5 animate-pulse rounded-full bg-destructive-foreground" />
            <span className="text-[16px] font-extrabold tracking-[0.3em] text-destructive-foreground">LIVE</span>
          </span>
          <span className="text-[20px] font-bold tracking-[0.18em] text-foreground">{s.liveBug.label}</span>
        </div>
      </GfxIn>
    </TransparentStage>
  );
};

/* ------------------------- all-in-one overlay source ---------------------- */

/**
 * `/broadcast/overlay` renders every graphic at once. This is the recommended
 * OBS setup: one Browser Source per scene, zero source juggling on show day.
 */
export const OverlayGfx = () => (
  <>
    <LiveBugGfx />
    <LowerThirdGfx />
    <SpeakerGfx />
    <SessionGfx />
    <StatisticsGfx />
    <QrGfx />
    <SponsorGfx />
    <AnnouncementGfx />
    <CountdownGfx />
    <FullscreenGfx />
    <TickerGfx />
  </>
);
