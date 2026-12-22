import { snapshotRows, snapshotCounts } from "@/lib/snapshot";
import { useEffect, useState } from "react";
import { motion } from "framer-motion";
import { supabase } from "@/integrations/supabase/client";
import ScrollReveal from "./ScrollReveal";
import { icons } from "lucide-react";

const Highlights = () => {
  const [highlights, setHighlights] = useState<any[]>([]);

  useEffect(() => {
    const fetchHighlights = async () => {
      const data = await snapshotRows<any>("highlights", async () => ((await supabase
        .from("highlights")
        .select("*")
        .eq("is_active", true)
        .order("display_order")).data || []) as any[], (h) => h.is_active !== false);
      if (data) setHighlights(data);
    };
    fetchHighlights();
  }, []);

  if (highlights.length === 0) return null;

  const colorMap: Record<string, string> = {
    primary: "text-primary border-primary/30 bg-primary/10",
    secondary: "text-secondary border-secondary/30 bg-secondary/10",
    accent: "text-accent border-accent/30 bg-accent/10",
  };

  return (
    <section className="py-14 sm:py-20 relative overflow-hidden">
      <div className="container mx-auto px-4 relative z-10">
        <ScrollReveal>
          <div className="text-center mb-10 sm:mb-14">
            <p className="text-secondary text-xs sm:text-sm font-semibold tracking-widest uppercase mb-3">Highlights</p>
            <h2 className="text-3xl sm:text-4xl md:text-6xl font-bold mb-4 glow-text-primary">What Makes Us Special</h2>
            <div className="w-20 h-1 mx-auto rounded-full bg-gradient-to-r from-secondary to-primary" />
          </div>
        </ScrollReveal>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4 sm:gap-6 max-w-5xl mx-auto">
          {highlights.map((item, i) => {
            const IconComponent = (icons as any)[item.icon_name] || (icons as any)["Star"];
            const colors = colorMap[item.color] || colorMap.primary;

            return (
              <ScrollReveal key={item.id} delay={i * 0.1}>
                <motion.div
                  whileHover={{ y: -6, scale: 1.02 }}
                  className="bg-card/30 backdrop-blur-sm border border-border rounded-2xl p-5 sm:p-7 hover:border-primary/30 transition-all h-full"
                >
                  <div className={`w-12 h-12 rounded-xl ${colors} flex items-center justify-center mb-4 border`}>
                    <IconComponent size={22} />
                  </div>
                  <h3 className="text-base sm:text-lg font-bold text-foreground mb-2">{item.title}</h3>
                  <p className="text-xs sm:text-sm text-muted-foreground leading-relaxed">{item.description}</p>
                </motion.div>
              </ScrollReveal>
            );
          })}
        </div>
      </div>
    </section>
  );
};

export default Highlights;
