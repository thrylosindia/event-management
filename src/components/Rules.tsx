import { snapshotRows, snapshotCounts } from "@/lib/snapshot";
import React, { useEffect, useState } from "react";
import { motion } from "framer-motion";
import { Button } from "@/components/ui/button";
import ScrollReveal from "./ScrollReveal";
import { supabase } from "@/integrations/supabase/client";
import { fileViewUrl } from "@/lib/file-link";

interface ResourceCard {
  id: string;
  title: string;
  description: string;
  button_label: string;
  file_url: string | null;
}

/**
 * Downloadable resource cards (Rules, PPT template, …) fully managed from the
 * coordinator dashboard. Falls back to the bundled /rules.pdf when nothing
 * has been configured yet.
 */
const Rules: React.FC = () => {
  const [cards, setCards] = useState<ResourceCard[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      const data = await snapshotRows<any>("site_resources", async () => ((await supabase
        .from("site_resources" as any)
        .select("id, title, description, button_label, file_url")
        .eq("active", true)
        .order("display_order")).data || []) as any[]);
      if (cancelled) return;
      const rows = ((data as any[]) || []).filter((r) => r.file_url);
      if (rows.length === 0) {
        try {
          const res = await fetch("/helpbook.pdf", { method: "HEAD" });
          if (res.ok && !cancelled) {
            setCards([
              {
                id: "fallback",
                title: "HelpBook & Guidelines",
                description: "Read the official HelpBook before finalizing your project for AARAMBHATHON 2.0",
                button_label: "View HelpBook",
                file_url: "/helpbook.pdf",
              },
            ]);
          }
        } catch {}
      } else {
        setCards(rows as ResourceCard[]);
      }
      if (!cancelled) setLoading(false);
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  const openHref = (url: string) => (url.startsWith("/") ? url : fileViewUrl(url));

  if (loading && cards.length === 0) return null;

  return (
    <section className="py-6 sm:py-8 px-4">
      <div className="container mx-auto max-w-4xl space-y-4">
        {cards.map((card) => (
          <ScrollReveal key={card.id}>
            <motion.div
              className="relative rounded-2xl p-5 sm:p-7 border border-accent/15 bg-card/30 backdrop-blur-sm overflow-hidden"
              whileHover={{ scale: 1.01 }}
              transition={{ type: "spring", stiffness: 300 }}
            >
              <div className="absolute top-0 left-0 w-full h-[2px] bg-gradient-to-r from-transparent via-accent/50 to-transparent" />
              <div className="relative z-10 flex flex-col sm:flex-row items-center justify-between gap-4">
                <div>
                  <h2 className="text-lg sm:text-2xl font-bold mb-1">{card.title}</h2>
                  <p className="text-xs sm:text-sm text-muted-foreground">{card.description}</p>
                </div>
                <div className="shrink-0">
                  <a href={openHref(card.file_url!)} target="_blank" rel="noreferrer">
                    <Button variant="hero" size="sm" className="text-sm uppercase tracking-wide">
                      {card.button_label || "Download"}
                    </Button>
                  </a>
                </div>
              </div>
            </motion.div>
          </ScrollReveal>
        ))}
      </div>
    </section>
  );
};

export default Rules;
