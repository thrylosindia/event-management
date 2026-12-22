import { motion } from "framer-motion";
import ScrollReveal from "./ScrollReveal";
import utsavPhoto from "@/assets/utsav-raychaudhuri.png.asset.json";

const organizers = [
  { name: "Mrinal Pramod Dongare", role: "Lead Organizer", image: "/mrinall.webp" },
  { name: "Mr. Utsav Raychaudhuri", role: "Faculty Coordinator", image: utsavPhoto.url },
];

const Organizers = () => (
  <section className="py-14 sm:py-20 relative overflow-hidden">
    <div className="container mx-auto px-4 relative z-10">
      <ScrollReveal>
        <div className="text-center mb-10 sm:mb-14">
          <p className="text-primary text-xs sm:text-sm font-semibold tracking-widest uppercase mb-3">The Team</p>
          <h2 className="text-3xl sm:text-4xl md:text-6xl font-bold mb-4 glow-text-primary">Organizers</h2>
          <div className="w-20 h-1 mx-auto rounded-full bg-gradient-to-r from-primary to-accent" />
        </div>
      </ScrollReveal>
      <div className="flex flex-wrap justify-center gap-6 sm:gap-10 max-w-3xl mx-auto">
        {organizers.map((person, i) => (
          <ScrollReveal key={i} delay={i * 0.15}>
            <motion.div
              whileHover={{ y: -8 }}
              className="bg-card/30 backdrop-blur-sm border border-border rounded-2xl p-6 sm:p-8 text-center hover:border-primary/30 transition-all w-[160px] sm:w-[220px]"
            >
              <div className="w-20 h-20 sm:w-28 sm:h-28 rounded-full overflow-hidden mx-auto mb-4 border-2 border-primary/20 bg-background">
                <img src={person.image} alt={person.name} className="w-full h-full object-contain" />
              </div>
              <h3 className="text-sm sm:text-base font-bold text-foreground mb-1">{person.name}</h3>
              <p className="text-[10px] sm:text-xs text-primary font-medium">{person.role}</p>
            </motion.div>
          </ScrollReveal>
        ))}
      </div>
    </div>
  </section>
);

export default Organizers;
