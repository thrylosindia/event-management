import { useEffect, useState } from "react";
import { motion } from "framer-motion";
import { supabase } from "@/integrations/supabase/client";
import ScrollReveal from "./ScrollReveal";
import { Users, GalleryHorizontal, MessagesSquare, Sparkles } from "lucide-react";

const metricMeta = [
  { key: "teams", label: "Registered Teams", icon: Users, tone: "text-primary" },
  { key: "matches", label: "Open Team Finder Posts", icon: Sparkles, tone: "text-secondary" },
  { key: "messages", label: "Community Posts", icon: MessagesSquare, tone: "text-accent" },
  { key: "gallery", label: "Gallery Moments", icon: GalleryHorizontal, tone: "text-primary" },
] as const;

const EventPulse = () => {
  const [counts, setCounts] = useState({ teams: 0, matches: 0, messages: 0, gallery: 0 });

  useEffect(() => {
    const fetchCounts = async () => {
      const [teamsRes, matchesRes, messagesRes, galleryRes] = await Promise.all([
        supabase.from("teams").select("id", { count: "exact", head: true }),
        supabase.from("team_finder_posts" as any).select("id", { count: "exact", head: true }),
        supabase.from("community_messages" as any).select("id", { count: "exact", head: true }),
        supabase.from("gallery_images").select("id", { count: "exact", head: true }),
      ]);

      setCounts({
        teams: teamsRes.count || 0,
        matches: matchesRes.count || 0,
        messages: messagesRes.count || 0,
        gallery: galleryRes.count || 0,
      });
    };

    fetchCounts();
  }, []);

  return (
    <section className="relative overflow-hidden py-8 sm:py-10">
      <div className="container mx-auto px-4">
        <ScrollReveal>
          <div className="mb-6 flex flex-col items-start justify-between gap-3 sm:mb-8 sm:flex-row sm:items-end">
            <div>
              <p className="mb-2 text-xs font-semibold uppercase tracking-[0.25em] text-primary">Event Pulse</p>
              <h2 className="text-2xl font-bold text-foreground sm:text-4xl">Live momentum across the campus build</h2>
            </div>
            <p className="max-w-xl text-sm text-muted-foreground sm:text-right">
              See the energy building in real time — registrations, matchmaking, discussions, and gallery activity.
            </p>
          </div>
        </ScrollReveal>

        <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
          {metricMeta.map((item, index) => {
            const Icon = item.icon;
            return (
              <ScrollReveal key={item.key} delay={index * 0.08}>
                <motion.div
                  whileHover={{ y: -6 }}
                  className="rounded-2xl border border-border bg-card/50 p-4 backdrop-blur-sm sm:p-5"
                >
                  <div className="mb-4 flex items-center justify-between">
                    <div className="rounded-full border border-primary/20 bg-primary/10 p-2">
                      <Icon className={`h-4 w-4 ${item.tone}`} />
                    </div>
                    <span className="text-[10px] uppercase tracking-[0.25em] text-muted-foreground">Live</span>
                  </div>
                  <div className={`text-2xl font-black sm:text-4xl ${item.tone}`}>
                    {counts[item.key].toString().padStart(2, "0")}
                  </div>
                  <p className="mt-2 text-xs text-muted-foreground sm:text-sm">{item.label}</p>
                </motion.div>
              </ScrollReveal>
            );
          })}
        </div>
      </div>
    </section>
  );
};

export default EventPulse;
