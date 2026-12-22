import { motion } from "framer-motion";
import ScrollReveal from "./ScrollReveal";

const stats = [
  { value: "800+", label: "Participants in Season 1", color: "primary" },
  { value: "200+", label: "Projects Built", color: "secondary" },
  { value: "₹10K+", label: "Prizes Distributed", color: "accent" },
  { value: "24hrs", label: "Non-Stop Hacking", color: "primary" },
];

const PastHighlights = () => (
  <section className="py-14 sm:py-20 relative overflow-hidden">
    <div className="container mx-auto px-4 relative z-10">
      <ScrollReveal>
        <div className="text-center mb-10 sm:mb-14">
          <p className="text-secondary text-xs sm:text-sm font-semibold tracking-widest uppercase mb-3">Season 1</p>
          <h2 className="text-3xl sm:text-4xl md:text-6xl font-bold mb-4 glow-text-secondary">Past Highlights</h2>
          <div className="w-20 h-1 mx-auto rounded-full bg-gradient-to-r from-secondary to-accent" />
        </div>
      </ScrollReveal>

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 sm:gap-5 max-w-4xl mx-auto">
        {stats.map((s, i) => (
          <ScrollReveal key={i} direction="up" delay={i * 0.1}>
            <motion.div
              whileHover={{ y: -6, scale: 1.03 }}
              className="bg-card/30 backdrop-blur-sm border border-border rounded-2xl p-5 sm:p-6 text-center hover:border-primary/30 transition-all"
            >
              <p className={`text-2xl sm:text-3xl md:text-4xl font-black text-${s.color} mb-1`}>{s.value}</p>
              <p className="text-[10px] sm:text-xs text-muted-foreground">{s.label}</p>
            </motion.div>
          </ScrollReveal>
        ))}
      </div>
    </div>
  </section>
);

export default PastHighlights;
