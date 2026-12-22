import { motion } from "framer-motion";
import ScrollReveal from "./ScrollReveal";

const features = [
  { title: "Free Workspace", description: "Dedicated workspace with good lighting and seating", color: "primary" },
  { title: "Charging Ports", description: "Charging ports available throughout the event", color: "accent" },
  { title: "High-Speed Internet", description: "Reliable and fast internet for all participants", color: "secondary" },
  { title: "Mentorship", description: "Expert mentors to guide your project development", color: "primary" },
  { title: "Finalist in HACKKRMU", description: "Direct entry to HACKKRMU Final rounds for Top 10", color: "accent" },
  { title: "Workshops", description: "Technical workshops by industry professionals", color: "secondary" },
];

const Features = () => (
  <section className="py-14 sm:py-20 relative overflow-hidden">
    <div className="container mx-auto px-4 relative z-10">
      <ScrollReveal>
        <div className="text-center mb-10 sm:mb-14">
          <p className="text-accent text-xs sm:text-sm font-semibold tracking-widest uppercase mb-3">Perks</p>
          <h2 className="text-3xl sm:text-4xl md:text-6xl font-bold mb-4 glow-text-accent">What You'll Get</h2>
          <div className="w-20 h-1 mx-auto rounded-full bg-gradient-to-r from-accent to-secondary" />
        </div>
      </ScrollReveal>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4 sm:gap-5 max-w-5xl mx-auto">
        {features.map((feature, index) => (
          <ScrollReveal key={index} direction="up" delay={index * 0.08}>
            <motion.div
              whileHover={{ y: -6 }}
              className="bg-card/30 backdrop-blur-sm border border-border rounded-xl p-5 sm:p-6 hover:border-primary/30 transition-all"
            >
              <div className={`w-8 h-1 rounded-full bg-${feature.color} mb-3`} />
              <h3 className="text-sm sm:text-base font-bold mb-1.5 text-foreground">{feature.title}</h3>
              <p className="text-xs sm:text-sm text-muted-foreground leading-relaxed">{feature.description}</p>
            </motion.div>
          </ScrollReveal>
        ))}
      </div>
    </div>
  </section>
);

export default Features;
