import { snapshotRows, snapshotCounts } from "@/lib/snapshot";
import { useQuery } from "@tanstack/react-query";
import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { motion, AnimatePresence } from "framer-motion";
import { Star } from "lucide-react";
import ScrollReveal from "./ScrollReveal";

const goldTrophy = "/medal-2.webp";
const silverTrophy = "/medal.webp";
const bronzeTrophy = "/medal-3.webp";

const Winners = () => {
  // Winners are static after announcement: fetch ONCE via the privacy-safe
  // public view (only rendered columns), then serve from cache. No polling.
  const { data: winners = [], isLoading } = useQuery({
    queryKey: ["winners"],
    queryFn: async () => {
      const settings = await snapshotRows<any>("site_settings", async () => {
        const { data } = await supabase.from("site_settings" as any).select("key, value").eq("key", "winners");
        return (data || []) as any[];
      });
      if (settings.find((s) => s.key === "winners")?.value?.published === false) return [];
      return (await snapshotRows<any>("public_teams", async () => {
      const { data, error } = await supabase
        .from("public_teams" as any)
        .select("team_id, team_name, team_leader, team_members, marks, winner_rank, winner_photo_url")
        .eq("is_winner", true)
        .order("winner_rank", { ascending: true });
      if (error) throw error;
      return (data || []) as any[];
    }, (t) => t.is_winner === true)).slice().sort((a: any, b: any) => (a.winner_rank ?? 99) - (b.winner_rank ?? 99));
    },
    staleTime: 5 * 60_000,
    gcTime: 30 * 60_000,
  });

  const podiumOrder = [1, 0, 2];
  const trophyIcons: Record<number, string> = { 1: goldTrophy, 2: silverTrophy, 3: bronzeTrophy };
  const rankLabels: Record<number, string> = { 1: "🥇 1st Place", 2: "🥈 2nd Place", 3: "🥉 3rd Place" };
  const colors: Record<number, { border: string; text: string; glow: string; bg: string; ring: string }> = {
    1: { border: "border-yellow-400/60", text: "text-yellow-400", glow: "shadow-[0_0_40px_hsl(45_90%_50%/0.3)]", bg: "from-yellow-400/15 via-yellow-500/5", ring: "ring-yellow-400/30" },
    2: { border: "border-gray-300/60", text: "text-gray-300", glow: "shadow-[0_0_30px_hsl(0_0%_80%/0.25)]", bg: "from-gray-300/10 via-gray-400/5", ring: "ring-gray-300/30" },
    3: { border: "border-orange-400/60", text: "text-orange-400", glow: "shadow-[0_0_30px_hsl(25_80%_50%/0.25)]", bg: "from-orange-400/10 via-orange-500/5", ring: "ring-orange-400/30" },
  };

  return (
    <section className="py-20 px-4 relative overflow-hidden">
      <div className="absolute inset-0 gradient-animated opacity-20" />
      <div className="absolute top-0 left-1/2 -translate-x-1/2 w-96 h-96 rounded-full bg-yellow-400/10 blur-3xl pointer-events-none" />

      <div className="container mx-auto max-w-6xl text-center relative z-10">
        <ScrollReveal>
          <h2 className="text-4xl md:text-6xl font-bold mb-4 glow-text-primary">
            Winners
          </h2>
          <motion.div className="flex justify-center mb-10" initial={{ scaleX: 0 }} whileInView={{ scaleX: 1 }} viewport={{ once: true }}>
            <div className="w-40 h-[3px] rounded-full bg-gradient-to-r from-transparent via-primary to-transparent relative overflow-hidden">
              <motion.div className="absolute left-0 top-0 h-full w-1/4 bg-foreground/50 rounded-full blur-sm" animate={{ x: ["0%", "400%"] }} transition={{ duration: 2.2, repeat: Infinity, ease: "linear" }} />
            </div>
          </motion.div>
        </ScrollReveal>

        {isLoading ? (
          <div className="flex justify-center gap-8 animate-pulse">
            {[...Array(3)].map((_, i) => <div key={i} className="w-64 h-80 bg-card/30 rounded-3xl" />)}
          </div>
        ) : winners.length === 0 ? (
          <ScrollReveal>
            <div className="py-16">
              <p className="text-2xl text-muted-foreground">Winners will be announced soon! 🎉</p>
            </div>
          </ScrollReveal>
        ) : (
          <div className="flex flex-col md:flex-row justify-center items-center md:items-end gap-8 md:gap-10 mb-16">
            {podiumOrder.map((pos, i) => {
              const entry = winners[pos];
              if (!entry) return null;
              const rank = entry.winner_rank as 1 | 2 | 3;
              const color = colors[rank];
              const isGold = rank === 1;
              const teamPhoto = (entry as any).winner_photo_url || null;

              return (
                <motion.div
                  key={entry.team_id}
                  className={`${color.glow} border-2 ${color.border} bg-gradient-to-b ${color.bg} to-transparent rounded-3xl backdrop-blur-xl overflow-hidden flex flex-col items-center relative ring-1 ${color.ring}`}
                  style={{ width: isGold ? '22rem' : '18rem', transform: isGold ? 'translateY(-30px)' : 'translateY(0)' }}
                  initial={{ opacity: 0, y: 60 }}
                  whileInView={{ opacity: 1, y: 0 }}
                  viewport={{ once: true }}
                  transition={{ delay: i * 0.25, duration: 0.5 }}
                  whileHover={{ scale: 1.05, y: isGold ? -40 : -10 }}
                >
                  <div className={`absolute top-4 left-4 z-20 ${color.text} text-sm font-black tracking-wide`}>{rankLabels[rank]}</div>
                  <div className="mt-12 mb-3">
                    <motion.img src={trophyIcons[rank]} alt="Trophy" className={`object-contain mx-auto ${isGold ? 'w-20 h-20' : 'w-14 h-14'}`} animate={{ y: [0, -8, 0] }} transition={{ duration: 2, repeat: Infinity, ease: "easeInOut", delay: i * 0.3 }} />
                  </div>
                  {teamPhoto ? (
                    <div className="w-full aspect-video bg-black/30 border-y border-white/10 overflow-hidden">
                      <img src={teamPhoto} alt={entry.team_name} loading="lazy" decoding="async" className="w-full h-full object-cover" />
                    </div>
                  ) : (
                    <div className="w-full aspect-video bg-gradient-to-br from-card/80 to-card/20 border-y border-white/10 flex items-center justify-center">
                      <p className="text-muted-foreground text-sm">Photo coming soon</p>
                    </div>
                  )}
                  <div className="p-5 text-center w-full">
                    <h3 className={`text-xl font-black mb-1 ${color.text}`}>{entry.team_name}</h3>
                    <p className="text-sm text-foreground/50 mb-4 font-mono">{entry.team_id}</p>
                    <div className="space-y-1.5 mb-4">
                      {entry.team_leader && (
                        <div className="flex items-center justify-center gap-1.5">
                          <span className="font-bold text-foreground text-sm">{entry.team_leader}</span>
                        </div>
                      )}
                      {entry.team_members?.filter((m: string) => m !== entry.team_leader && m.trim()).map((m: string, idx: number) => (
                        <span key={idx} className="text-xs text-foreground/60 block">{m}</span>
                      ))}
                    </div>
                    {entry.marks != null && (
                      <div className="flex items-center justify-center gap-1.5 mb-3">
                        <Star className="h-4 w-4 fill-accent text-accent" />
                        <span className={`text-lg font-bold ${color.text}`}>{entry.marks} pts</span>
                      </div>
                    )}
                  </div>
                </motion.div>
              );
            })}
          </div>
        )}

        <ScrollReveal>
          <motion.div
            className="mt-10 bg-card/60 backdrop-blur-lg rounded-2xl p-6 inline-block shadow-2xl border border-accent/30 relative overflow-hidden"
            initial={{ opacity: 0, scale: 0.95, y: 30 }}
            whileInView={{ opacity: 1, scale: 1, y: 0 }}
            viewport={{ once: true }}
            transition={{ type: "spring", stiffness: 120, damping: 12, delay: 0.5 }}
          >
            <p className="text-sm text-muted-foreground mb-2 relative z-10">Winner Announcement</p>
            <Countdown targetDate={new Date(2026, 10, 13, 16, 0, 0)} />
          </motion.div>
        </ScrollReveal>
      </div>
    </section>
  );
};

const Countdown: React.FC<{ targetDate: Date }> = ({ targetDate }) => {
  const [timeLeft, setTimeLeft] = useState<number>(Math.max(0, targetDate.getTime() - Date.now()));
  useEffect(() => {
    const timer = setInterval(() => setTimeLeft(Math.max(0, targetDate.getTime() - Date.now())), 1000);
    return () => clearInterval(timer);
  }, [targetDate]);

  if (timeLeft <= 0) return (
    <motion.p className="text-xl font-bold text-accent" initial={{ scale: 0.8, opacity: 0 }} animate={{ scale: [1.1, 1], opacity: 1 }}>
      Winners have been announced 🎉
    </motion.p>
  );

  const secs = Math.floor(timeLeft / 1000);
  const days = Math.floor(secs / (24 * 3600));
  const hours = Math.floor((secs % (24 * 3600)) / 3600);
  const minutes = Math.floor((secs % 3600) / 60);
  const seconds = secs % 60;

  return (
    <div className="flex flex-wrap items-center justify-center gap-3 text-center relative z-10">
      {[{ label: "Days", value: days }, { label: "Hours", value: hours }, { label: "Minutes", value: minutes }, { label: "Seconds", value: seconds }].map((t, i) => (
        <div key={t.label} className="w-20 h-16 sm:w-24 sm:h-20 bg-black/40 rounded-xl flex flex-col items-center justify-center shadow-lg border border-white/10 backdrop-blur">
          <AnimatePresence mode="wait">
            <motion.div key={t.value} className="text-lg sm:text-2xl font-bold text-foreground" initial={{ y: -20, opacity: 0 }} animate={{ y: 0, opacity: 1 }} exit={{ y: 20, opacity: 0 }} transition={{ type: "spring", stiffness: 200, damping: 18 }}>
              {String(t.value).padStart(2, "0")}
            </motion.div>
          </AnimatePresence>
          <div className="text-xs sm:text-sm text-muted-foreground font-semibold tracking-wide mt-1">{t.label}</div>
        </div>
      ))}
    </div>
  );
};

export default Winners;
