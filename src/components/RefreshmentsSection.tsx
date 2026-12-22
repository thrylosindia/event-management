import { Button } from "./ui/button";
import { useNavigate } from "react-router-dom";
import ScrollReveal from "./ScrollReveal";

const RefreshmentsSection = () => {
  const navigate = useNavigate();
  return (
    <section className="py-14 sm:py-20 px-4 relative overflow-hidden">
      <div className="container mx-auto relative z-10 text-center">
        <ScrollReveal>
          <p className="text-primary text-xs sm:text-sm font-semibold tracking-widest uppercase mb-3">Food & Drinks</p>
          <h2 className="text-3xl sm:text-4xl md:text-5xl font-bold mb-4 glow-text-primary">Refreshments</h2>
          <div className="w-20 h-1 mx-auto rounded-full bg-gradient-to-r from-primary to-accent mb-6 sm:mb-8" />
          <p className="text-sm sm:text-base text-muted-foreground mb-8 sm:mb-10 max-w-2xl mx-auto">
            Pre-order delicious refreshments for the event and skip the queues
          </p>
          <Button onClick={() => navigate('/refreshments')} size="lg" variant="hero" className="min-w-[200px]">
            Order Refreshments
          </Button>
        </ScrollReveal>
      </div>
    </section>
  );
};

export default RefreshmentsSection;
