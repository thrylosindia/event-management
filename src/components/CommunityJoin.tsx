import { ArrowUpRight } from "lucide-react";
import { motion, useReducedMotion } from "framer-motion";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { COMMUNITY_ITEMS } from "@/lib/community-links";
import WhatsAppIcon from "@/components/WhatsAppIcon";

interface Props {
  /** "buttons" = compact row of join buttons, "cards" = descriptive cards. */
  variant?: "buttons" | "cards";
  className?: string;
  size?: "sm" | "lg" | "default";
}

const CommunityJoin = ({ variant = "buttons", className = "", size = "default" }: Props) => {
  const reducedMotion = useReducedMotion();
  const [openingKey, setOpeningKey] = useState<string | null>(null);

  const openCommunity = (key: string, href: string) => {
    setOpeningKey(key);
    const opened = window.open(href, "_blank", "noopener,noreferrer");
    if (!opened) setOpeningKey(null);
    else window.setTimeout(() => setOpeningKey(null), 700);
  };

  if (variant === "cards") {
    return (
      <>
        <style>{`
          @keyframes community-border-sweep {
            0% { background-position: 0% 50%; }
            100% { background-position: 200% 50%; }
          }
          @keyframes community-card-glow {
            0%, 100% { transform: translate3d(-3%, -2%, 0); opacity: .22; }
            50% { transform: translate3d(3%, 2%, 0); opacity: .42; }
          }
          .community-card {
            position: relative;
            isolation: isolate;
            min-width: 0;
            overflow: hidden;
            border: 1px solid hsl(var(--border) / .72);
            background: hsl(var(--card) / .34);
            transition: border-color .3s ease, box-shadow .3s ease, background .3s ease;
          }
          .community-card::before {
            content: "";
            position: absolute;
            inset: 0;
            z-index: 2;
            padding: 1px;
            border-radius: inherit;
            pointer-events: none;
            background: linear-gradient(115deg,
              transparent 0%,
              hsl(var(--primary) / .08) 18%,
              hsl(var(--primary) / .48) 34%,
              transparent 49%,
              hsl(var(--primary) / .12) 66%,
              hsl(var(--primary) / .40) 82%,
              transparent 100%
            );
            background-size: 240% 100%;
            animation: community-border-sweep 12s linear infinite;
            opacity: .58;
            -webkit-mask: linear-gradient(#fff 0 0) content-box, linear-gradient(#fff 0 0);
            -webkit-mask-composite: xor;
            mask-composite: exclude;
          }
          .community-card:hover {
            border-color: hsl(var(--primary) / .38);
            background: hsl(var(--card) / .48);
            box-shadow: 0 8px 28px rgba(0,0,0,.12), 0 0 22px hsl(var(--primary) / .055);
          }
          .community-card-glow {
            position: absolute;
            z-index: -1;
            inset: -35%;
            pointer-events: none;
            background: radial-gradient(ellipse at 30% 25%, hsl(var(--primary) / .085), transparent 56%);
            animation: community-card-glow 11s ease-in-out infinite;
          }
          .community-card:nth-child(3n + 2)::before { animation-delay: -4s; }
          .community-card:nth-child(3n)::before { animation-delay: -8s; }
          .community-card:nth-child(3n + 2) .community-card-glow { animation-delay: -3s; }
          .community-card:nth-child(3n) .community-card-glow { animation-delay: -6s; }
          @media (prefers-reduced-motion: reduce) {
            .community-card::before, .community-card-glow { animation: none !important; }
          }
        `}</style>

        <div className={`grid grid-cols-1 gap-3 sm:grid-cols-2 sm:gap-4 lg:grid-cols-3 ${className}`}>
          {COMMUNITY_ITEMS.map((item, index) => (
            <motion.article
              key={item.key}
              initial={reducedMotion ? false : { opacity: 0, y: 12 }}
              whileInView={reducedMotion ? undefined : { opacity: 1, y: 0 }}
              viewport={{ once: true, amount: 0.12 }}
              transition={{ duration: 0.4, delay: reducedMotion ? 0 : index * 0.06, ease: "easeOut" }}
              className="community-card group flex h-full flex-col rounded-2xl p-4 sm:p-5"
            >
              <div className="community-card-glow" />

              <div className="relative z-[1] flex h-full flex-col">
                <div className="mb-5 h-1 w-10 rounded-full bg-primary/75 transition-all duration-300 group-hover:w-14 group-hover:bg-primary" />

                <div className="flex min-w-0 items-start gap-3.5">
                  <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl border border-primary/20 bg-primary/[0.055] text-primary transition-colors duration-300 group-hover:border-primary/35 group-hover:bg-primary/[0.09]">
                    <WhatsAppIcon className="h-7 w-7" />
                  </div>

                  <div className="min-w-0 flex-1 pt-0.5">
                    <h3 className="break-words text-base font-bold leading-snug text-foreground transition-colors duration-300 group-hover:text-primary sm:text-[17px]">
                      {item.label}
                    </h3>
                    <p className="mt-1.5 text-xs leading-relaxed text-muted-foreground sm:text-[13px]">{item.hint}</p>
                  </div>
                </div>

                <div className="mt-auto pt-6">
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    className="group/join h-11 w-full justify-center rounded-xl border-primary/25 bg-primary/[0.035] px-4 text-center text-foreground transition-all duration-300 hover:border-primary/50 hover:bg-primary/[0.08] hover:text-foreground focus-visible:ring-primary/50"
                    disabled={openingKey === item.key}
                    onClick={() => openCommunity(item.key, item.href)}
                  >
                    <span className="text-sm font-semibold">{openingKey === item.key ? "Opening…" : "Join Now"}</span>
                  </Button>
                </div>
              </div>
            </motion.article>
          ))}
        </div>
      </>
    );
  }

  return (
    <div className={`flex flex-wrap justify-center gap-2 ${className}`}>
      {COMMUNITY_ITEMS.map((item) => (
        <Button
          key={item.key}
          variant="neon"
          size={size}
          disabled={openingKey === item.key}
          onClick={() => openCommunity(item.key, item.href)}
        >
          <WhatsAppIcon className="mr-2 h-4 w-4" />
          {openingKey === item.key ? "Opening…" : `Join ${item.label}`}
          <ArrowUpRight className="ml-1 h-3.5 w-3.5" />
        </Button>
      ))}
    </div>
  );
};

export default CommunityJoin;
