import { motion } from "framer-motion";
import ScrollReveal from "./ScrollReveal";

const reasons = [
  { title: "Learn by Doing", desc: "Hands-on experience building real projects.", color: "primary" },
  { title: "Network", desc: "Connect with peers and industry professionals.", color: "secondary" },
  { title: "Win Prizes", desc: "Compete for exciting prizes and recognition.", color: "accent" },
  { title: "Innovate", desc: "Turn creative ideas into working prototypes.", color: "primary" },
  { title: "Certificates", desc: "Earn participation and winner certificates.", color: "secondary" },
  { title: "Kick-start Career", desc: "Add hackathon experience to your resume.", color: "accent" },
];

const WhyParticipate = () => (
  <section className="py-14 sm:py-20 relative overflow-hidden">
    <div className="container mx-auto px-4 relative z-10">
      <ScrollReveal>
        <div className="text-center mb-10 sm:mb-14">
          <p className="text-accent text-xs sm:text-sm font-semibold tracking-widest uppercase mb-3">Benefits</p>
          <h2 className="text-3xl sm:text-4xl md:text-6xl font-bold mb-4 glow-text-accent">Why Participate?</h2>
          <div className="w-20 h-1 mx-auto rounded-full bg-gradient-to-r from-accent to-primary" />
        </div>
      </ScrollReveal>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4 sm:gap-5 max-w-5xl mx-auto">
        {reasons.map((r, i) => (
          <ScrollReveal key={i} direction="up" delay={i * 0.08}>
            <motion.div
              whileHover={{ y: -6 }}
              className="bg-card/30 backdrop-blur-sm border border-border rounded-xl p-5 sm:p-6 hover:border-primary/30 transition-all duration-300"
            >
              <div className={`w-8 h-1 rounded-full bg-${r.color} mb-3`} />
              <h3 className="text-sm sm:text-base font-bold mb-1.5 text-foreground">{r.title}</h3>
              <p className="text-xs sm:text-sm text-muted-foreground leading-relaxed">{r.desc}</p>
            </motion.div>
          </ScrollReveal>
        ))}
      </div>
    </div>
  </section>
);

export default WhyParticipate;
