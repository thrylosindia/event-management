import { Button } from "@/components/ui/button";
import { useNavigate } from "react-router-dom";
import { motion } from "framer-motion";
import ScrollReveal from "./ScrollReveal";

const Certificates = () => {
  const navigate = useNavigate();
  return (
    <section className="py-14 sm:py-20 px-4 relative overflow-hidden">
      <div className="container mx-auto max-w-4xl text-center relative z-10">
        <ScrollReveal>
          <p className="text-primary text-xs sm:text-sm font-semibold tracking-widest uppercase mb-3">Download</p>
          <h2 className="text-3xl sm:text-4xl md:text-6xl font-bold mb-4 glow-text-primary">Certificates</h2>
          <div className="w-20 h-1 mx-auto rounded-full bg-gradient-to-r from-primary to-accent mb-6 sm:mb-8" />
          <p className="text-sm sm:text-base text-muted-foreground mb-8 sm:mb-10">
            Download official participation certificates for Aarambhathon 2025.
          </p>
          <Button size="lg" variant="hero" onClick={() => navigate("/certificate")} className="text-base sm:text-lg px-8 py-5 sm:py-6">
            Get Certificate
          </Button>
        </ScrollReveal>
      </div>
    </section>
  );
};

export default Certificates;
