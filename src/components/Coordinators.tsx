import ResilientImage from "@/components/ResilientImage";
import { snapshotRows } from "@/lib/snapshot";
import { useQuery } from "@tanstack/react-query";
import { Phone, Mail, User } from "lucide-react";
import { motion, useReducedMotion } from "framer-motion";
import { supabase } from "@/integrations/supabase/client";

export type EventCoordinator = {
  id: string;
  name: string;
  role: string | null;
  phone: string | null;
  email: string | null;
  photo_url: string | null;
  display_order: number;
};

export const useEventCoordinators = (fromCopy = false) =>
  useQuery({
    queryKey: [fromCopy ? "event_coordinators-copy" : "event_coordinators"],
    queryFn: async () => {
      if (fromCopy) {
        const rows = await snapshotRows<EventCoordinator>("event_coordinators", async () => []);
        if (rows.length) return rows;
      }
      const { data, error } = await supabase
        .from("event_coordinators" as any)
        .select("*")
        .order("display_order")
        .order("created_at");

      if (error) throw error;
      return (data || []) as unknown as EventCoordinator[];
    },
    staleTime: 60_000,
  });

const CoordinatorCard = ({
  coordinator,
  index,
  reducedMotion,
}: {
  coordinator: EventCoordinator;
  index: number;
  reducedMotion: boolean | null;
}) => {

  return (
    <motion.article
      initial={reducedMotion ? false : { opacity: 0, y: 14 }}
      whileInView={reducedMotion ? undefined : { opacity: 1, y: 0 }}
      viewport={{ once: true, amount: 0.12 }}
      transition={{
        duration: 0.4,
        delay: reducedMotion ? 0 : (index % 3) * 0.07,
        ease: "easeOut",
      }}
      className="group h-full min-w-0"
    >
      <div className="coordinator-card relative flex h-full min-h-[218px] flex-col overflow-hidden rounded-xl border border-border bg-card/30 p-5 backdrop-blur-sm transition-all duration-300 hover:border-primary/40 sm:p-6">
        {/* Subtle primary-colour light */}
        <div aria-hidden="true" className="coordinator-card-glow pointer-events-none absolute inset-0" />

        {/* Animated border highlight */}
        <div aria-hidden="true" className="coordinator-card-border pointer-events-none absolute inset-0 rounded-xl" />

        <div className="relative z-[1] flex h-full flex-col">
          {/* Accent line */}
          <div className="mb-5 h-1 w-10 rounded-full bg-primary/80 transition-all duration-300 group-hover:w-14 group-hover:bg-primary" />

          {/* Profile */}
          <div className="flex items-center gap-3.5">
            <div className="relative h-[58px] w-[58px] shrink-0 rounded-full p-[1.5px]">
              <div className="absolute inset-0 rounded-full bg-primary/45 transition-colors duration-300 group-hover:bg-primary/80" />

              <div className="relative h-full w-full overflow-hidden rounded-full border-2 border-card bg-card">
                {coordinator.photo_url ? (
                  <ResilientImage
                    src={coordinator.photo_url}
                    alt={coordinator.name}
                    loading="lazy"
                    className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-105"
                  />
                ) : (
                  <div className="flex h-full w-full items-center justify-center bg-primary/[0.06]">
                    <User className="h-6 w-6 text-primary/75" strokeWidth={1.5} />
                  </div>
                )}
              </div>
            </div>

            <div className="min-w-0 flex-1">
              <h3 className="break-words text-base font-bold leading-snug text-foreground transition-colors duration-300 group-hover:text-primary">
                {coordinator.name}
              </h3>

              {coordinator.role && (
                <p className="mt-1 line-clamp-2 text-[11px] leading-relaxed text-muted-foreground">
                  {coordinator.role}
                </p>
              )}
            </div>
          </div>

          {/* Contact details */}
          {(coordinator.phone || coordinator.email) && (
            <div className="mt-auto space-y-2.5 border-t border-border/60 pt-4 mt-5">
              {coordinator.phone && (
                <a
                  href={`tel:${coordinator.phone.replace(/\s/g, "")}`}
                  className="flex min-w-0 items-center gap-2.5 rounded-md text-xs text-muted-foreground transition-colors duration-200 hover:text-primary focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-primary"
                >
                  <Phone className="h-3.5 w-3.5 shrink-0 text-primary/75" />
                  <span className="min-w-0 truncate">{coordinator.phone}</span>
                </a>
              )}

              {coordinator.email && (
                <a
                  href={`mailto:${coordinator.email}`}
                  className="flex min-w-0 items-center gap-2.5 rounded-md text-xs text-muted-foreground transition-colors duration-200 hover:text-primary focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-primary"
                >
                  <Mail className="h-3.5 w-3.5 shrink-0 text-primary/75" />
                  <span className="min-w-0 truncate">{coordinator.email}</span>
                </a>
              )}
            </div>
          )}
        </div>
      </div>
    </motion.article>
  );
};

const Coordinators = () => {
  const { data: list = [], isLoading } = useEventCoordinators(true);
  const reducedMotion = useReducedMotion();

  if (!isLoading && list.length === 0) return null;

  return (
    <section id="coordinators" className="px-4 py-16">
      <style>{`
        @keyframes coordinator-border-sweep {
          0% {
            background-position: 0% 50%;
            opacity: .35;
          }
          50% {
            opacity: .8;
          }
          100% {
            background-position: 200% 50%;
            opacity: .35;
          }
        }

        @keyframes coordinator-glow-drift {
          0%, 100% {
            transform: translate(-4%, -3%);
            opacity: .3;
          }
          50% {
            transform: translate(4%, 3%);
            opacity: .6;
          }
        }

        .coordinator-card {
          isolation: isolate;
          box-shadow: 0 2px 12px rgba(0,0,0,.04);
        }

        .coordinator-card-glow {
          z-index: -1;
          background: radial-gradient(
            ellipse at 50% 0%,
            hsl(var(--primary) / .075),
            transparent 68%
          );
          animation: coordinator-glow-drift 10s ease-in-out infinite;
        }

        .coordinator-card-border {
          z-index: 0;
          padding: 1px;
          background: linear-gradient(
            110deg,
            transparent 0%,
            hsl(var(--primary) / .08) 20%,
            hsl(var(--primary) / .58) 38%,
            transparent 48%,
            hsl(var(--primary) / .12) 65%,
            hsl(var(--primary) / .45) 82%,
            transparent 100%
          );
          background-size: 240% 100%;
          animation: coordinator-border-sweep 10s linear infinite;
          opacity: .55;
          -webkit-mask:
            linear-gradient(#fff 0 0) content-box,
            linear-gradient(#fff 0 0);
          -webkit-mask-composite: xor;
          mask-composite: exclude;
        }

        .coordinator-card:hover .coordinator-card-border {
          opacity: .9;
        }

        .coordinator-card:nth-child(3n + 2) .coordinator-card-border {
          animation-delay: -3.3s;
        }

        .coordinator-card:nth-child(3n) .coordinator-card-border {
          animation-delay: -6.6s;
        }

        .coordinator-card:nth-child(3n + 2) .coordinator-card-glow {
          animation-delay: -3s;
        }

        .coordinator-card:nth-child(3n) .coordinator-card-glow {
          animation-delay: -6s;
        }

        @media (prefers-reduced-motion: reduce) {
          .coordinator-card-border,
          .coordinator-card-glow {
            animation: none !important;
          }
        }
      `}</style>

      <div className="container mx-auto max-w-5xl">
        <h2 className="glow-text-primary mb-2 text-center text-3xl font-bold md:text-4xl">Coordinators</h2>

        <p className="mb-10 text-center text-muted-foreground">Reach out for any help with the event.</p>

        <div className="grid grid-cols-1 items-stretch gap-4 sm:grid-cols-2 sm:gap-5 lg:grid-cols-3">
          {isLoading
            ? Array.from({ length: 3 }).map((_, index) => (
                <div key={index} className="h-[218px] animate-pulse rounded-xl border border-border bg-card/30" />
              ))
            : list.map((coordinator, index) => (
                <CoordinatorCard
                  key={coordinator.id}
                  coordinator={coordinator}
                  index={index}
                  reducedMotion={reducedMotion}
                />
              ))}
        </div>
      </div>
    </section>
  );
};

export default Coordinators;
