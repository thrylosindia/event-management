import { useEffect, useState } from "react";
import { motion } from "framer-motion";
import { supabase } from "@/integrations/supabase/client";
import ScrollReveal from "./ScrollReveal";
import { useQuery } from "@tanstack/react-query";
import { parsePublicCounts } from "@/lib/public-counts";

const LiveCounter = () => {
  const { data: counts } = useQuery({
    queryKey: ["public-counts-live"],

    // Fetch directly from Supabase. Do not use snapshotCounts here.
    queryFn: async () => {
      const { data, error } = await supabase.rpc("public_event_counts");

      if (error) {
        console.error("Failed to fetch live event counts:", error);
        throw error;
      }

      return parsePublicCounts(data);
    },

    staleTime: 30 * 1000,
    refetchInterval: 60 * 1000,
    refetchIntervalInBackground: false,
    refetchOnWindowFocus: true,
    retry: 2,
  });

  // Teams registered is intentionally fixed at 100+.
  // Other counters always use live Supabase values.
  const counters = [
    {
      label: "Teams Registered",
      value: 100,
      suffix: "+",
    },
    {
      label: "PPTs Submitted",
      value: counts?.submissions ?? 0,
      suffix: "+",
    },
    {
      label: "Finalists Selected",
      value: counts?.finalists ?? 0,
      suffix: "",
    },
    {
      label: "Days of Coding",
      value: 2,
      suffix: "",
    },
  ];

  return (
    <section className="py-14 sm:py-20 relative overflow-hidden">
      <div className="container mx-auto px-4 relative z-10">
        <ScrollReveal>
          <div className="text-center mb-10 sm:mb-14">
            <p className="text-primary text-xs sm:text-sm font-semibold tracking-widest uppercase mb-3">Live Stats</p>

            <h2 className="text-3xl sm:text-4xl md:text-6xl font-bold mb-4 glow-text-primary">By The Numbers</h2>

            <div className="w-20 h-1 mx-auto rounded-full bg-gradient-to-r from-primary to-accent" />
          </div>
        </ScrollReveal>

        <div className="max-w-5xl mx-auto grid grid-cols-2 md:grid-cols-4 gap-4 sm:gap-6">
          {counters.map((item, i) => (
            <ScrollReveal key={item.label} delay={i * 0.12}>
              <motion.div whileHover={{ y: -8, scale: 1.04 }} className="relative group">
                {/* Glow background */}
                <div className="absolute -inset-1 rounded-2xl bg-gradient-to-br from-primary/20 via-accent/10 to-secondary/20 opacity-0 group-hover:opacity-100 blur-xl transition-opacity duration-500" />

                <div className="relative bg-card/40 backdrop-blur-md border border-border rounded-2xl p-6 sm:p-8 text-center hover:border-primary/40 transition-all overflow-hidden">
                  {/* Animated ring */}
                  <div className="absolute top-3 right-3 w-8 h-8 rounded-full border border-primary/20 flex items-center justify-center">
                    <motion.div
                      className="w-2 h-2 rounded-full bg-primary"
                      animate={{
                        scale: [1, 1.5, 1],
                        opacity: [0.5, 1, 0.5],
                      }}
                      transition={{
                        duration: 2,
                        repeat: Infinity,
                        delay: i * 0.5,
                      }}
                    />
                  </div>

                  <AnimatedNumber value={item.value} suffix={item.suffix} />

                  <p className="text-[10px] sm:text-xs text-muted-foreground mt-2 font-semibold uppercase tracking-wider">
                    {item.label}
                  </p>
                </div>
              </motion.div>
            </ScrollReveal>
          ))}
        </div>
      </div>
    </section>
  );
};

const AnimatedNumber = ({ value, suffix }: { value: number; suffix: string }) => {
  const [display, setDisplay] = useState(0);

  useEffect(() => {
    setDisplay(0);

    if (value <= 0) return;

    const duration = 1800;
    const steps = 50;
    const increment = value / steps;
    let current = 0;

    const interval = setInterval(() => {
      current += increment;

      if (current >= value) {
        setDisplay(value);
        clearInterval(interval);
      } else {
        setDisplay(Math.floor(current));
      }
    }, duration / steps);

    return () => clearInterval(interval);
  }, [value]);

  return (
    <div className="relative">
      <span className="text-3xl sm:text-5xl font-black text-foreground tabular-nums">
        {display.toLocaleString("en-IN")}
        {suffix}
      </span>
    </div>
  );
};

export default LiveCounter;
