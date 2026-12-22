import { motion } from "framer-motion";
import { Button } from "@/components/ui/button";
import { useNavigate } from "react-router-dom";
import ScrollReveal from "./ScrollReveal";

const SubmitSection = () => {
  const navigate = useNavigate();
  return (
    <section className="py-10 sm:py-16 relative overflow-hidden">
      <div className="container mx-auto px-4 relative z-10">
        <ScrollReveal>
          <div className="max-w-4xl mx-auto">
            <motion.div
              className="relative rounded-2xl overflow-hidden border border-primary/20 bg-card/30 backdrop-blur-sm"
              whileHover={{ scale: 1.01 }}
              transition={{ type: "spring", stiffness: 300 }}
            >
              <div className="absolute top-0 left-0 w-full h-[2px] bg-gradient-to-r from-transparent via-primary/60 to-transparent" />

              <div className="relative z-10 p-6 sm:p-10 text-center sm:text-left">
                <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full border border-primary/25 bg-primary/5 text-primary text-xs font-semibold mb-4">
                  <span className="w-1.5 h-1.5 rounded-full bg-primary animate-pulse" />
                  SUBMISSIONS OPEN
                </div>
                <h2 className="text-2xl sm:text-3xl md:text-4xl font-bold mb-2 glow-text-primary">Submit Your PPT / PDF</h2>
                <p className="text-sm text-muted-foreground mb-1">
                  Upload your presentation for AARAMBHATHON <span className="text-primary font-semibold">2.0</span>
                </p>
                <p className="text-xs text-muted-foreground mb-6">Secured with Team ID & Password</p>
                <Button variant="hero" size="lg" className="text-sm sm:text-base px-8 py-5 sm:py-6" onClick={() => navigate('/submit-ppt')}>
                  Submit Now
                </Button>
              </div>
            </motion.div>
          </div>
        </ScrollReveal>
      </div>
    </section>
  );
};

export default SubmitSection;
