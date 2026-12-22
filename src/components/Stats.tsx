import { motion } from "framer-motion";
import ScrollReveal from "./ScrollReveal";

const stats = [
  { value: "400+", label: "Participants Expected", color: "primary" },
  { value: "₹15K+", label: "Prize Pool", color: "secondary" },
  { value: "30+", label: "Hours of Innovation", color: "accent" },
  { value: "3", label: "Winning Teams", color: "primary" },
];

const Stats = () => (
  <section className="py-14 sm:py-20 relative overflow-hidden">
    <div className="absolute inset-0 bg-card/20" />
    <div className="container mx-auto px-4 relative z-10">
      <ScrollReveal>
        <div className="text-center mb-10 sm:mb-14">
          <p className="text-secondary text-xs sm:text-sm font-semibold tracking-widest uppercase mb-3">
            Numbers That Matter
          </p>
          <h2 className="text-3xl sm:text-4xl md:text-6xl font-bold mb-4 glow-text-secondary">Event Highlights</h2>
          <div className="w-20 h-1 mx-auto rounded-full bg-gradient-to-r from-secondary to-primary" />
        </div>
      </ScrollReveal>

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 sm:gap-6 max-w-4xl mx-auto">
        {stats.map((stat, index) => (
          <ScrollReveal key={index} direction="up" delay={index * 0.1}>
            <motion.div
              whileHover={{ scale: 1.05 }}
              className="bg-card/40 backdrop-blur-sm border border-border rounded-2xl p-5 sm:p-8 text-center hover:border-primary/30 transition-all"
            >
              <motion.div
                className={`text-3xl sm:text-4xl md:text-5xl font-black mb-2 text-${stat.color}`}
                initial={{ scale: 0 }}
                whileInView={{ scale: 1 }}
                viewport={{ once: true }}
                transition={{ type: "spring", stiffness: 200, delay: index * 0.1 }}
              >
                {stat.value}
              </motion.div>
              <div className="text-[10px] sm:text-sm text-muted-foreground font-medium whitespace-nowrap">
                {stat.label}
              </div>
            </motion.div>
          </ScrollReveal>
        ))}
      </div>
    </div>
  </section>
);

export default Stats;
