import { Button } from "@/components/ui/button";
import { useNavigate } from "react-router-dom";
import { motion } from "framer-motion";
import ScrollReveal from "./ScrollReveal";

const FinalistsWinnersSection = () => {
  const navigate = useNavigate();
  return (
    <section className="py-14 sm:py-20 px-4 relative overflow-hidden">
      <div className="container mx-auto max-w-5xl text-center relative z-10">
        <ScrollReveal>
          <p className="text-primary text-xs sm:text-sm font-semibold tracking-widest uppercase mb-3">Teams</p>
          <h2 className="text-3xl sm:text-4xl md:text-6xl font-bold mb-4 glow-text-primary">Participants & Finalists</h2>
          <div className="w-20 h-1 mx-auto rounded-full bg-gradient-to-r from-primary to-accent mb-6 sm:mb-8" />
          <p className="text-sm sm:text-base text-muted-foreground mb-8 sm:mb-10 max-w-2xl mx-auto">
            Check out all registered teams and view the top finalists at AARAMBHATHON <span className="text-primary font-semibold">2.0</span>
          </p>
        </ScrollReveal>

        <div className="flex gap-3 sm:gap-4 justify-center flex-wrap">
          <ScrollReveal direction="left" delay={0.1}>
            <Button size="lg" variant="hero" onClick={() => navigate("/participants")} className="text-sm sm:text-base px-8 py-5 sm:py-6">
              View Participants
            </Button>
          </ScrollReveal>
          <ScrollReveal direction="right" delay={0.2}>
            <Button size="lg" variant="neon" onClick={() => navigate("/finalists")} className="text-sm sm:text-base px-8 py-5 sm:py-6">
              View Finalists
            </Button>
          </ScrollReveal>
        </div>
      </div>
    </section>
  );
};

export default FinalistsWinnersSection;
