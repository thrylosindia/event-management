import { motion } from "framer-motion";
import ScrollReveal from "./ScrollReveal";

const prizes = [
  { title: "Winner", amount: "₹7,000", description: "Cash prize + Certificates + Swag + Mentorship", rank: "1st" },
  { title: "Runner Up", amount: "₹5,000", description: "Cash prize + Certificates + Swag", rank: "2nd" },
  { title: "Best Idea", amount: "₹3,000", description: "Most innovative concept + Recognition", rank: "3rd" },
  {
    title: "All Teams",
    amount: "Certificates",
    description: "All participating teams receive certificates",
    rank: "All",
  },
];

const colorMap: Record<number, { border: string; text: string; bg: string }> = {
  0: { border: "border-primary/20 hover:border-primary/50", text: "text-primary", bg: "bg-primary/10" },
  1: { border: "border-secondary/20 hover:border-secondary/50", text: "text-secondary", bg: "bg-secondary/10" },
  2: { border: "border-accent/20 hover:border-accent/50", text: "text-accent", bg: "bg-accent/10" },
  3: { border: "border-primary/20 hover:border-primary/50", text: "text-primary", bg: "bg-primary/10" },
};

const Prizes = () => (
  <section id="prizes" className="py-14 sm:py-20 relative overflow-hidden">
    <div className="absolute inset-0 bg-card/10" />
    <div className="container mx-auto px-4 relative z-10">
      <ScrollReveal>
        <div className="text-center mb-10 sm:mb-14">
          <p className="text-primary text-xs sm:text-sm font-semibold tracking-widest uppercase mb-3">Rewards</p>
          <h2 className="text-3xl sm:text-4xl md:text-6xl font-bold mb-4 glow-text-primary">Prizes & Rewards</h2>
          <div className="w-20 h-1 mx-auto rounded-full bg-gradient-to-r from-primary to-accent" />
        </div>
      </ScrollReveal>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 sm:gap-5 max-w-5xl mx-auto">
        {prizes.map((prize, index) => {
          const colors = colorMap[index];
          return (
            <ScrollReveal key={index} direction="up" delay={index * 0.1}>
              <motion.div
                whileHover={{ scale: 1.04, y: -6 }}
                className={`relative bg-card/40 backdrop-blur-sm border ${colors.border} rounded-2xl p-4 sm:p-6 transition-all duration-300 text-center overflow-hidden min-w-0`}
              >
                <div
                  className={`absolute top-3 right-3 text-[10px] font-bold ${colors.text} ${colors.bg} px-2 py-0.5 rounded-full`}
                >
                  {prize.rank}
                </div>
                <h3 className={`text-sm sm:text-lg font-bold mb-2 ${colors.text} truncate`}>{prize.title}</h3>
                <div className="text-xl sm:text-3xl font-black mb-2 sm:mb-3 text-foreground truncate">
                  {prize.amount}
                </div>
                <p className="text-[10px] sm:text-xs text-muted-foreground leading-relaxed break-words">
                  {prize.description}
                </p>
              </motion.div>
            </ScrollReveal>
          );
        })}
      </div>

      <ScrollReveal>
        <div className="mt-8 sm:mt-12 text-center max-w-3xl mx-auto">
          <div className="bg-card/30 backdrop-blur-sm border border-accent/15 rounded-2xl p-4 sm:p-8">
            <p className="text-sm sm:text-base text-foreground/85 mb-2">
              <span className="text-accent font-bold">Special:</span> All participants get Certificates + Networking +
              Future event access!
            </p>
            <p className="text-xs sm:text-sm text-secondary font-semibold">
              Direct entry to HACKKRMU semifinals for top teams ✨
            </p>
          </div>
        </div>
      </ScrollReveal>
    </div>
  </section>
);

export default Prizes;
