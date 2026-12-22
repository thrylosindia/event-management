import { motion } from "framer-motion";
import ScrollReveal from "./ScrollReveal";

const details = [
  { label: "Venue", value: "K.R. Mangalam University, Gurugram" },
  { label: "Dates", value: "19th - 20th November, 2026" },
  { label: "Duration", value: "30+ Hours Non-Stop" },
  { label: "Mode", value: "Offline — On Campus" },
];

const Venue = () => (
  <section className="py-14 sm:py-20 relative overflow-hidden">
    <div className="container mx-auto px-4 relative z-10">
      <ScrollReveal>
        <div className="text-center mb-10 sm:mb-14">
          <p className="text-primary text-xs sm:text-sm font-semibold tracking-widest uppercase mb-3">Location</p>
          <h2 className="text-3xl sm:text-4xl md:text-6xl font-bold mb-4 glow-text-primary">Venue & Schedule</h2>
          <div className="w-20 h-1 mx-auto rounded-full bg-gradient-to-r from-primary to-accent" />
        </div>
      </ScrollReveal>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 sm:gap-5 max-w-3xl mx-auto">
        {details.map((d, i) => (
          <ScrollReveal key={i} delay={i * 0.1}>
            <motion.div
              whileHover={{ scale: 1.02 }}
              className="bg-card/30 backdrop-blur-sm border border-border rounded-xl p-5 hover:border-primary/30 transition-colors"
            >
              <p className="text-xs text-muted-foreground mb-1">{d.label}</p>
              <p className="text-sm sm:text-base font-bold text-foreground">{d.value}</p>
            </motion.div>
          </ScrollReveal>
        ))}
      </div>
    </div>
  </section>
);

export default Venue;
