import { ArrowUpRight, CalendarDays, Sparkles } from "lucide-react";
import { motion, useReducedMotion } from "framer-motion";
import CommunityJoin from "@/components/CommunityJoin";
import ScrollReveal from "./ScrollReveal";

const REGISTRATION_URL = "https://www.aarambhathon.in";

const Announcements = () => {
  const reducedMotion = useReducedMotion();

  return (
    <section className="relative isolate overflow-hidden py-12 sm:py-16 lg:py-20">
      <style>{`
        @keyframes announcement-border-flow {
          from { background-position: 0% 50%; }
          to { background-position: 200% 50%; }
        }

        @keyframes announcement-light-drift {
          0%, 100% {
            transform: translate3d(-2%, -2%, 0);
            opacity: .25;
          }
          50% {
            transform: translate3d(2%, 2%, 0);
            opacity: .45;
          }
        }

        .announcement-card {
          position: relative;
          isolation: isolate;
          overflow: hidden;
          background: hsl(var(--card) / .38);
          border: 1px solid hsl(var(--border) / .75);
          box-shadow: 0 8px 30px rgba(0,0,0,.08);
          transition: border-color .3s ease, box-shadow .3s ease;
        }

        .announcement-card::before {
          content: "";
          position: absolute;
          inset: 0;
          z-index: 2;
          padding: 1px;
          border-radius: inherit;
          pointer-events: none;
          background: linear-gradient(
            110deg,
            transparent 0%,
            hsl(var(--primary) / .42) 22%,
            transparent 38%,
            hsl(var(--accent) / .32) 58%,
            transparent 74%,
            hsl(var(--primary) / .30) 92%,
            transparent 100%
          );
          background-size: 240% 100%;
          animation: announcement-border-flow 14s linear infinite;
          opacity: .6;
          -webkit-mask:
            linear-gradient(#fff 0 0) content-box,
            linear-gradient(#fff 0 0);
          -webkit-mask-composite: xor;
          mask-composite: exclude;
        }

        .announcement-card:hover {
          border-color: hsl(var(--primary) / .35);
          box-shadow:
            0 10px 34px rgba(0,0,0,.12),
            0 0 22px hsl(var(--primary) / .045);
        }

        .announcement-card-light {
          position: absolute;
          z-index: -1;
          inset: -40%;
          pointer-events: none;
          background:
            radial-gradient(
              ellipse at 24% 30%,
              hsl(var(--primary) / .075),
              transparent 48%
            ),
            radial-gradient(
              ellipse at 78% 70%,
              hsl(var(--accent) / .045),
              transparent 45%
            );
          animation: announcement-light-drift 12s ease-in-out infinite;
        }

        @media (prefers-reduced-motion: reduce) {
          .announcement-card::before,
          .announcement-card-light {
            animation: none !important;
          }
        }
      `}</style>

      {/* Subtle ambient lighting */}
      <div aria-hidden="true" className="pointer-events-none absolute inset-0 -z-10 overflow-hidden">
        <div className="absolute -top-32 left-1/2 h-64 w-96 -translate-x-1/2 rounded-full bg-primary/[0.035] blur-[100px]" />
      </div>

      <div className="container relative z-10 mx-auto px-4">
        {/* Compact section heading */}
        <ScrollReveal>
          <div className="mb-8 text-center sm:mb-10">
            <p className="mb-2 text-[10px] font-semibold uppercase tracking-[0.22em] text-accent sm:text-xs">Updates</p>

            <h2 className="glow-text-accent text-3xl font-bold tracking-tight sm:text-4xl md:text-5xl">
              Announcements
            </h2>

            <div className="mx-auto mt-4 h-[3px] w-12 rounded-full bg-gradient-to-r from-primary to-accent opacity-80" />
          </div>
        </ScrollReveal>

        {/* Registration announcement card */}
        <div className="mx-auto max-w-3xl">
          <ScrollReveal>
            <motion.article
              initial={reducedMotion ? false : { opacity: 0, y: 12 }}
              whileInView={reducedMotion ? undefined : { opacity: 1, y: 0 }}
              viewport={{ once: true, amount: 0.15 }}
              transition={{ duration: 0.45, ease: "easeOut" }}
              className="announcement-card group rounded-2xl"
            >
              <div className="announcement-card-light" />

              <div className="relative z-[1] p-4 sm:p-5 md:p-6">
                {/* Event label and date */}
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div className="flex items-center gap-2">
                    <div>
                      <p className="text-xs font-bold tracking-wide text-foreground sm:text-sm">AARAMBHATHON 2.0</p>
                      <p className="mt-0.5 text-[10px] text-muted-foreground">Official announcement</p>
                    </div>
                  </div>

                  <span className="inline-flex items-center gap-1.5 rounded-full border border-border/80 bg-background/40 px-2.5 py-1.5 text-[10px] font-medium text-muted-foreground">
                    <CalendarDays className="h-3 w-3 text-accent" />
                    October 2026
                  </span>
                </div>

                <div className="my-4 h-px bg-gradient-to-r from-primary/25 via-border/70 to-transparent" />

                {/* Main announcement */}
                <div className="flex flex-col gap-5 sm:flex-row sm:items-center sm:justify-between">
                  <div className="min-w-0">
                    <div className="mb-2 inline-flex items-center gap-1.5 rounded-full border border-primary/20 bg-primary/[0.06] px-2 py-1 text-[9px] font-semibold uppercase tracking-[0.12em] text-primary">
                      <span className="relative flex h-1.5 w-1.5">
                        <span className="absolute inset-0 animate-ping rounded-full bg-primary/40" />
                        <span className="relative m-auto h-1 w-1 rounded-full bg-primary" />
                      </span>
                      Registrations open
                    </div>

                    <h3 className="text-lg font-bold leading-snug tracking-tight text-foreground sm:text-xl md:text-2xl">
                      Registrations are open
                    </h3>

                    <p className="mt-1.5 max-w-lg text-xs leading-relaxed text-muted-foreground sm:text-sm">
                      Bring your team, turn your ideas into working solutions, and get ready for AARAMBHATHON 2.0.
                    </p>
                  </div>

                  <motion.a
                    href={REGISTRATION_URL}
                    target="_blank"
                    rel="noopener noreferrer"
                    whileHover={reducedMotion ? undefined : { y: -1 }}
                    whileTap={reducedMotion ? undefined : { scale: 0.98 }}
                    className="inline-flex min-h-10 shrink-0 items-center justify-center gap-2 rounded-lg border border-primary/25 bg-primary px-4 py-2.5 text-xs font-semibold text-primary-foreground shadow-[0_0_16px_hsl(var(--primary)/0.08)] transition-shadow hover:shadow-[0_0_22px_hsl(var(--primary)/0.16)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2 focus-visible:ring-offset-background sm:min-w-[140px] sm:text-sm"
                  >
                    Register now
                  </motion.a>
                </div>

                <div className="pointer-events-none absolute bottom-0 left-5 right-5 h-px bg-gradient-to-r from-transparent via-primary/35 to-transparent sm:left-6 sm:right-6" />
              </div>
            </motion.article>
          </ScrollReveal>
        </div>

        {/* Community cards */}
        <div className="mx-auto mt-9 max-w-4xl sm:mt-12">
          <ScrollReveal>
            <div className="mb-5 flex items-center justify-center gap-2">
              <span className="h-px w-6 bg-primary/30" />
              <h3 className="text-sm font-semibold tracking-tight text-foreground sm:text-base">Join the community</h3>
              <span className="h-px w-6 bg-primary/30" />
            </div>
          </ScrollReveal>

          <CommunityJoin variant="cards" className="mx-auto" />
        </div>
      </div>
    </section>
  );
};

export default Announcements;
