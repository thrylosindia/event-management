import { useEffect, useMemo, useState } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import { motion, useReducedMotion } from "framer-motion";
import aarambhLogo from "@/assets/aarambhathon-logo.png";

const NotFound = () => {
  const navigate = useNavigate();
  const location = useLocation();
  const reduceMotion = useReducedMotion();
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    setMounted(true);
    console.error("404 Error: User attempted to access non-existent route:", location.pathname);

    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") navigate("/");
    };

    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [location.pathname, navigate]);

  const particles = useMemo(
    () =>
      Array.from({ length: 32 }, (_, index) => ({
        id: index,
        left: `${(index * 31.73) % 100}%`,
        top: `${(index * 57.19) % 100}%`,
        delay: (index % 9) * 0.55,
        duration: 5 + (index % 6),
        distance: 18 + (index % 5) * 8,
        size: index % 7 === 0 ? 2 : 1,
      })),
    [],
  );

  return (
    <main className="not-found-page relative min-h-screen overflow-hidden bg-background text-foreground">
      <style>{`
        .not-found-page {
          --nf-glow: hsl(var(--primary));
          --nf-soft: hsl(var(--primary) / .12);
          --nf-faint: hsl(var(--primary) / .055);
        }

        .nf-noise {
          background-image: url("data:image/svg+xml,%3Csvg viewBox='0 0 160 160' xmlns='http://www.w3.org/2000/svg'%3E%3Cfilter id='n'%3E%3CfeTurbulence type='fractalNoise' baseFrequency='.85' numOctaves='3' stitchTiles='stitch'/%3E%3C/filter%3E%3Crect width='100%25' height='100%25' filter='url(%23n)' opacity='.45'/%3E%3C/svg%3E");
        }

        .nf-orbit {
          border: 1px solid hsl(var(--primary) / .085);
          box-shadow: inset 0 0 30px hsl(var(--primary) / .025), 0 0 35px hsl(var(--primary) / .025);
        }

        .nf-orbit::before {
          content: "";
          position: absolute;
          left: 50%;
          top: -3px;
          width: 7px;
          height: 7px;
          transform: translateX(-50%);
          border-radius: 999px;
          background: hsl(var(--primary));
          box-shadow: 0 0 12px hsl(var(--primary) / .95), 0 0 28px hsl(var(--primary) / .4);
        }

        .nf-orbit-dashed {
          border: 1px dashed hsl(var(--primary) / .055);
        }

        .nf-404 {
          font-family: 'Orbitron', sans-serif;
          font-weight: 900;
          letter-spacing: -.12em;
          line-height: .78;
        }

        /* Custom 404 mark inspired by the Aarambhathon logo language. */
        .nf-code-404 {
          filter: drop-shadow(0 16px 35px hsl(var(--primary) / .055));
        }

        .nf-code-digit {
          position: absolute;
          top: 50%;
          transform: translateY(-50%);
          font-family: Arial, Helvetica, sans-serif;
          font-size: clamp(8.8rem, 18vw, 14rem);
          font-weight: 900;
          line-height: .72;
          letter-spacing: -.16em;
          user-select: none;
        }

        .nf-code-white {
          color: hsl(var(--foreground));
          text-shadow: 0 0 28px hsl(var(--foreground) / .045);
        }

        .nf-code-first { left: 5%; }
        .nf-code-zero { left: 34%; }
        .nf-code-last { left: 66%; }

        .nf-code-red-bar {
          position: absolute;
          z-index: 4;
          left: 10%;
          right: 3%;
          top: 50%;
          height: 28px;
          transform: translateY(-50%);
          display: flex;
          align-items: stretch;
          gap: 7px;
          overflow: hidden;
          pointer-events: none;
        }

        .nf-code-red-segment {
          display: block;
          height: 100%;
          background: hsl(var(--primary));
          box-shadow: 0 0 20px hsl(var(--primary) / .18);
        }

        .nf-red-1 { width: 27%; transform: skewX(-20deg) translateX(-5px); }
        .nf-red-2 { width: 24%; transform: skewX(0deg); }
        .nf-red-3 { width: 31%; transform: skewX(18deg) translateX(4px); }

        .nf-code-cut {
          position: absolute;
          z-index: 5;
          left: 12%;
          right: 1%;
          top: calc(50% + 14px);
          height: 3px;
          background: hsl(var(--background) / .82);
          pointer-events: none;
        }

        @media (min-width: 640px) {
          .nf-code-red-bar { height: 37px; gap: 9px; }
          .nf-code-cut { top: calc(50% + 18px); }
        }

        @media (max-width: 639px) {
          .nf-code-first { left: 3%; }
          .nf-code-zero { left: 31%; }
          .nf-code-last { left: 63%; }
          .nf-code-red-bar { left: 8%; right: 1%; }
        }

        @media (prefers-reduced-motion: reduce) {
          .nf-code-404 { filter: none; }
        }

        .nf-button-primary {
          position: relative;
          isolation: isolate;
          overflow: hidden;
          border: 1px solid hsl(var(--primary) / .34);
          background: linear-gradient(135deg, hsl(var(--primary) / .12), hsl(var(--primary) / .035));
          box-shadow: 0 0 30px hsl(var(--primary) / .055);
        }

        .nf-button-primary::before {
          content: "";
          position: absolute;
          inset: 0;
          z-index: -1;
          transform: translateX(-120%) skewX(-20deg);
          width: 55%;
          background: linear-gradient(90deg, transparent, hsl(var(--foreground) / .09), transparent);
          transition: transform .8s cubic-bezier(.22,1,.36,1);
        }

        .nf-button-primary:hover::before {
          transform: translateX(300%) skewX(-20deg);
        }

        .nf-button-secondary {
          border: 1px solid hsl(var(--border));
          background: hsl(var(--card) / .22);
        }

        .nf-button-primary,
        .nf-button-secondary {
          transition: border-color .3s ease, background .3s ease, box-shadow .3s ease, transform .3s ease;
        }

        .nf-button-primary:hover {
          border-color: hsl(var(--primary) / .62);
          background: linear-gradient(135deg, hsl(var(--primary) / .16), hsl(var(--primary) / .055));
          box-shadow: 0 0 45px hsl(var(--primary) / .13);
          transform: translateY(-2px);
        }

        .nf-button-secondary:hover {
          border-color: hsl(var(--primary) / .22);
          background: hsl(var(--card) / .42);
          transform: translateY(-2px);
        }

        .nf-shimmer {
          background: linear-gradient(100deg, transparent 20%, hsl(var(--primary) / .65) 48%, transparent 75%);
          background-size: 220% 100%;
          animation: nfShimmer 3.6s ease-in-out infinite;
        }

        @keyframes nfShimmer {
          0%, 100% { background-position: 120% 0; opacity: .2; }
          45%, 60% { background-position: -20% 0; opacity: .9; }
        }

        @keyframes nfFloat {
          0%, 100% { transform: translateY(0); opacity: .12; }
          50% { transform: translateY(-22px); opacity: .65; }
        }

        @keyframes nfPulse {
          0%, 100% { opacity: .45; transform: scale(.94); }
          50% { opacity: .9; transform: scale(1.05); }
        }

        @keyframes nfScan {
          0% { transform: translateY(-120%); opacity: 0; }
          12% { opacity: .5; }
          88% { opacity: .5; }
          100% { transform: translateY(620%); opacity: 0; }
        }

        @keyframes nfRotate {
          to { transform: rotate(360deg); }
        }

        .nf-float {
          animation: nfFloat 6s ease-in-out infinite;
        }

        .nf-pulse {
          animation: nfPulse 4.5s ease-in-out infinite;
        }

        .nf-rotate {
          animation: nfRotate 28s linear infinite;
        }

        .nf-scan {
          animation: nfScan 4.5s ease-in-out infinite;
        }

        @media (prefers-reduced-motion: reduce) {
          .nf-float,
          .nf-pulse,
          .nf-rotate,
          .nf-scan,
          .nf-shimmer {
            animation: none !important;
          }
        }
      `}</style>

      {/* Background atmosphere */}
      <div className="pointer-events-none absolute inset-0">
        <div
          className="absolute inset-0"
          style={{
            background:
              "radial-gradient(circle at 50% 42%, hsl(var(--primary) / .085), transparent 34%), radial-gradient(circle at 12% 20%, hsl(var(--secondary) / .035), transparent 25%), radial-gradient(circle at 88% 78%, hsl(var(--accent) / .03), transparent 25%)",
          }}
        />

        <motion.div
          className="absolute left-1/2 top-[44%] h-[580px] w-[580px] -translate-x-1/2 -translate-y-1/2 rounded-full"
          style={{
            background:
              "radial-gradient(circle, hsl(var(--primary) / .105), hsl(var(--primary) / .025) 42%, transparent 70%)",
            filter: "blur(18px)",
          }}
          animate={reduceMotion ? {} : { scale: [0.92, 1.08, 0.92], opacity: [0.45, 0.8, 0.45] }}
          transition={{ duration: 6, repeat: Infinity, ease: "easeInOut" }}
        />

        {/* Minimal light trails — deliberately no grid */}
        {[0, 1, 2, 3].map((index) => (
          <motion.span
            key={index}
            className="absolute h-px w-[240px] sm:w-[360px]"
            style={{
              left: `${-18 + index * 32}%`,
              top: `${28 + index * 14}%`,
              transform: "rotate(-14deg)",
              background: "linear-gradient(90deg, transparent, hsl(var(--primary) / .12), transparent)",
            }}
            animate={reduceMotion ? {} : { x: ["-20vw", "125vw"], opacity: [0, 0.65, 0] }}
            transition={{
              duration: 8 + index,
              delay: index * 1.7,
              repeat: Infinity,
              ease: "linear",
            }}
          />
        ))}

        {particles.map((particle) => (
          <span
            key={particle.id}
            className="nf-float absolute rounded-full bg-primary"
            style={{
              left: particle.left,
              top: particle.top,
              width: particle.size,
              height: particle.size,
              animationDelay: `${particle.delay}s`,
              animationDuration: `${particle.duration}s`,
              boxShadow: "0 0 8px hsl(var(--primary) / .8)",
            }}
          />
        ))}

        <div className="nf-noise absolute inset-0 opacity-[0.012]" />

        <div
          className="absolute inset-0"
          style={{
            background: "radial-gradient(circle at center, transparent 25%, hsl(var(--background) / .68) 100%)",
          }}
        />
      </div>

      {/* Top brand */}
      <motion.header
        initial={{ opacity: 0, y: -16 }}
        animate={{ opacity: mounted ? 1 : 0, y: mounted ? 0 : -16 }}
        transition={{ duration: 0.7, ease: [0.22, 1, 0.36, 1] }}
        className="absolute inset-x-0 top-0 z-30"
      >
        <div className="mx-auto flex max-w-7xl items-center justify-between px-5 py-6 sm:px-8 lg:px-10">
          <button
            type="button"
            onClick={() => navigate("/")}
            aria-label="Go to Aarambhathon home"
            className="group rounded-lg outline-none focus-visible:ring-2 focus-visible:ring-primary/50"
          >
            <img
              src={aarambhLogo}
              alt="Aarambhathon"
              className="h-10 w-auto object-contain transition-all duration-500 group-hover:brightness-125 sm:h-12"
            />
          </button>

          <div className="flex items-center gap-2.5 rounded-full px-2 py-1">
            <span className="relative flex h-1.5 w-1.5">
              <motion.span
                className="absolute inset-0 rounded-full bg-secondary"
                animate={reduceMotion ? {} : { scale: [1, 2.2, 1], opacity: [0.8, 0, 0.8] }}
                transition={{ duration: 1.8, repeat: Infinity }}
              />
              <span className="relative h-1.5 w-1.5 rounded-full bg-secondary" />
            </span>
            <span className="font-['Orbitron'] text-[8px] font-bold tracking-[0.24em] text-muted-foreground/55">
              AARAMBHATHON 2.0
            </span>
          </div>
        </div>
      </motion.header>

      {/* Main */}
      <section className="relative z-10 flex min-h-screen items-center justify-center px-5 pb-10 pt-28 sm:px-8">
        <div className="mx-auto w-full max-w-4xl text-center">
          {/* Eyebrow */}
          <motion.div
            initial={{ opacity: 0, y: 14 }}
            animate={{ opacity: mounted ? 1 : 0, y: mounted ? 0 : 14 }}
            transition={{ duration: 0.7, delay: 0.08 }}
            className="mb-7 flex items-center justify-center gap-3"
          >
            <span className="h-px w-8 bg-gradient-to-r from-transparent to-primary/30 sm:w-16" />
            <span className="font-['Orbitron'] text-[9px] font-semibold uppercase tracking-[0.38em] text-primary/65 sm:text-[10px]">
              Page not found
            </span>
            <span className="h-px w-8 bg-gradient-to-l from-transparent to-primary/30 sm:w-16" />
          </motion.div>

          {/* Hero visual */}
          <motion.div
            initial={{ opacity: 0, scale: 0.94 }}
            animate={{ opacity: mounted ? 1 : 0, scale: mounted ? 1 : 0.94 }}
            transition={{ duration: 1, delay: 0.16, ease: [0.16, 1, 0.3, 1] }}
            className="relative mx-auto flex h-[285px] items-center justify-center sm:h-[360px]"
          >
            {/* Outer orbit */}
            <div className={`nf-orbit nf-rotate absolute h-[255px] w-[255px] rounded-full sm:h-[335px] sm:w-[335px]`} />

            {/* Second orbit */}
            <div
              className={`nf-orbit-dashed absolute h-[215px] w-[215px] rounded-full sm:h-[285px] sm:w-[285px]`}
              style={{ animation: reduceMotion ? "none" : "nfRotate 38s linear infinite reverse" }}
            />

            {/* Inner halo */}
            <motion.div
              className="nf-pulse absolute h-[175px] w-[175px] rounded-full sm:h-[230px] sm:w-[230px]"
              style={{
                background: "radial-gradient(circle, hsl(var(--primary) / .12), transparent 68%)",
                filter: "blur(7px)",
              }}
            />

            {/* Logo centerpiece */}
            <motion.div
              className="relative z-10 flex h-[145px] w-[145px] items-center justify-center rounded-full sm:h-[185px] sm:w-[185px]"
              animate={reduceMotion ? {} : { opacity: [0.88, 1, 0.88] }}
              transition={{ duration: 4, repeat: Infinity, ease: "easeInOut" }}
            >
              <div
                className="absolute inset-0 rounded-full"
                style={{
                  background: "radial-gradient(circle, hsl(var(--primary) / .075), transparent 65%)",
                  boxShadow: "0 0 45px hsl(var(--primary) / .08), inset 0 0 30px hsl(var(--primary) / .035)",
                }}
              />

              <img
                src={aarambhLogo}
                alt=""
                aria-hidden="true"
                className="relative h-[82px] w-auto object-contain sm:h-[108px]"
                style={{
                  filter: "drop-shadow(0 0 18px hsl(var(--primary) / .22))",
                }}
              />
            </motion.div>

            {/* Orbit accent */}
            <motion.span
              className="absolute left-1/2 top-[calc(50%-167px)] h-1.5 w-1.5 -translate-x-1/2 rounded-full bg-primary sm:top-[calc(50%-168px)]"
              animate={reduceMotion ? {} : { opacity: [0.35, 1, 0.35], scale: [0.7, 1.4, 0.7] }}
              transition={{ duration: 2, repeat: Infinity }}
              style={{ boxShadow: "0 0 14px hsl(var(--primary) / .95)" }}
            />

            {/* Moving scan beam */}
            <div className="absolute left-1/2 top-1/2 h-[210px] w-[220px] -translate-x-1/2 -translate-y-1/2 overflow-hidden rounded-full sm:h-[280px] sm:w-[280px]">
              {!reduceMotion && (
                <span className="nf-scan absolute left-0 right-0 top-0 h-10 bg-gradient-to-b from-transparent via-primary/10 to-transparent blur-sm" />
              )}
            </div>
          </motion.div>

          {/* 404 — custom Aarambhathon mark */}
          <motion.div
            initial={{ opacity: 0, y: 24 }}
            animate={{ opacity: mounted ? 1 : 0, y: mounted ? 0 : 24 }}
            transition={{ duration: 0.85, delay: 0.34, ease: [0.22, 1, 0.36, 1] }}
            className="relative mx-auto -mt-2 flex justify-center"
          >
            <div
              className="nf-code-404 relative h-[150px] w-[310px] sm:h-[205px] sm:w-[420px] md:h-[235px] md:w-[480px]"
              aria-label="404"
            >
              {/* Solid white numeral layer */}
              <span className="nf-code-digit nf-code-first nf-code-white">4</span>
              <span className="nf-code-digit nf-code-zero nf-code-white">0</span>
              <span className="nf-code-digit nf-code-last nf-code-white">4</span>

              {/* Signature Aarambhathon red interruption */}
              <span className="nf-code-red-bar" aria-hidden="true">
                <span className="nf-code-red-segment nf-red-1" />
                <span className="nf-code-red-segment nf-red-2" />
                <span className="nf-code-red-segment nf-red-3" />
              </span>

              {/* Slightly darker lower slice gives the mark its cut/glitch character */}
              <span className="nf-code-cut" aria-hidden="true" />
            </div>
          </motion.div>

          <motion.div
            initial={{ opacity: 0, scaleX: 0.65 }}
            animate={{ opacity: mounted ? 1 : 0, scaleX: mounted ? 1 : 0.65 }}
            transition={{ duration: 0.7, delay: 0.47, ease: [0.22, 1, 0.36, 1] }}
            className="mx-auto mt-1 h-px w-28 overflow-hidden bg-border/40 sm:w-40"
          >
            <span className="nf-shimmer block h-full w-full" />
          </motion.div>

          {/* Copy */}
          <motion.div
            initial={{ opacity: 0, y: 22 }}
            animate={{ opacity: mounted ? 1 : 0, y: mounted ? 0 : 22 }}
            transition={{ duration: 0.8, delay: 0.52, ease: [0.22, 1, 0.36, 1] }}
            className="mx-auto mt-7 max-w-2xl"
          >
            <h1 className="font-['Orbitron'] text-xl font-bold tracking-tight sm:text-2xl md:text-3xl">
              Looks like this path took a <span className="text-primary">wrong turn.</span>
            </h1>

            <p className="mx-auto mt-4 max-w-xl text-sm leading-7 text-muted-foreground sm:text-base">
              The page you're looking for isn't here anymore. Let's take you back to Aarambhathon and continue the
              journey.
            </p>
          </motion.div>

          {/* Requested route */}
          <motion.div
            initial={{ opacity: 0, y: 14 }}
            animate={{ opacity: mounted ? 1 : 0, y: mounted ? 0 : 14 }}
            transition={{ duration: 0.7, delay: 0.67 }}
            className="mx-auto mt-6 flex max-w-lg items-center justify-center gap-3"
          >
            <span className="h-px flex-1 bg-gradient-to-r from-transparent to-border/60" />
            <span className="max-w-[70vw] truncate rounded-full bg-card/25 px-3 py-1.5 font-mono text-[9px] text-muted-foreground/45 backdrop-blur-sm sm:max-w-md sm:text-[10px]">
              {location.pathname || "/"}
            </span>
            <span className="h-px flex-1 bg-gradient-to-l from-transparent to-border/60" />
          </motion.div>

          {/* Single clear action */}
          <motion.div
            initial={{ opacity: 0, y: 18 }}
            animate={{ opacity: mounted ? 1 : 0, y: mounted ? 0 : 18 }}
            transition={{ duration: 0.75, delay: 0.78 }}
            className="mt-8 flex items-center justify-center"
          >
            <button
              type="button"
              onClick={() => navigate("/")}
              className="nf-button-primary group flex min-w-[210px] items-center justify-center gap-2.5 rounded-xl px-7 py-3.5 text-sm font-semibold text-foreground outline-none focus-visible:ring-2 focus-visible:ring-primary/50"
            >
              <svg
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="1.8"
                className="h-4 w-4 text-primary"
                aria-hidden="true"
              >
                <path d="M3 10.8 12 3l9 7.8" />
                <path d="M5.5 9.2V21h13V9.2" />
                <path d="M9.2 21v-6.3h5.6V21" />
              </svg>
              <span className="relative z-10">Back to Aarambhathon</span>
              <span className="relative z-10 text-primary transition-transform duration-300 group-hover:translate-x-1">
                →
              </span>
            </button>
          </motion.div>

          {/* Closing brand line */}
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: mounted ? 1 : 0 }}
            transition={{ duration: 1, delay: 1.02 }}
            className="mt-9"
          >
            <span className="font-['Orbitron'] text-[7px] font-semibold uppercase tracking-[0.42em] text-muted-foreground/25 sm:text-[8px]">
              Dream • Build • Begin Again
            </span>
          </motion.div>
        </div>
      </section>

      {/* Very subtle corner accents */}
      <span className="pointer-events-none absolute left-5 top-24 h-8 w-8 border-l border-t border-primary/[0.07] sm:left-8" />
      <span className="pointer-events-none absolute right-5 top-24 h-8 w-8 border-r border-t border-primary/[0.07] sm:right-8" />
      <span className="pointer-events-none absolute bottom-7 left-5 h-8 w-8 border-b border-l border-primary/[0.05] sm:left-8" />
      <span className="pointer-events-none absolute bottom-7 right-5 h-8 w-8 border-b border-r border-primary/[0.05] sm:right-8" />

      <div className="pointer-events-none absolute bottom-7 left-1/2 hidden -translate-x-1/2 md:block">
        <span className="font-['Orbitron'] text-[7px] font-semibold tracking-[0.22em] text-muted-foreground/20">
          ESC · RETURN HOME
        </span>
      </div>
    </main>
  );
};

export default NotFound;
