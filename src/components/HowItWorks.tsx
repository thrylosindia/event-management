import { motion } from "framer-motion";
import { UserPlus, CreditCard, Users, Rocket } from "lucide-react";
import ScrollReveal from "./ScrollReveal";

const steps = [
  { icon: UserPlus, title: "Register", desc: "Form your team and fill in the registration form.", color: "primary" },
  { icon: CreditCard, title: "Pay ₹500", desc: "Complete UPI payment and enter your transaction ID.", color: "accent" },
  { icon: Users, title: "Get Team ID", desc: "Receive your unique Team ID for everything.", color: "secondary" },
  { icon: Rocket, title: "Hack Away!", desc: "Show up, build amazing things, win prizes!", color: "primary" },
];

const HowItWorks = () => (
  <section className="py-12 sm:py-16 md:py-24 relative overflow-hidden">
    <div className="absolute inset-0 gradient-animated opacity-10" />
    <div className="container mx-auto px-4 relative z-10">
      <ScrollReveal>
        <div className="text-center mb-8 sm:mb-12">
          <h2 className="text-3xl sm:text-4xl md:text-6xl font-bold mb-3 glow-text-primary">How It Works</h2>
          <motion.div className="flex justify-center" initial={{ scaleX: 0 }} whileInView={{ scaleX: 1 }} viewport={{ once: true }}>
            <div className="w-48 sm:w-72 h-1.5 rounded-full bg-gradient-to-r from-primary via-accent to-secondary" />
          </motion.div>
        </div>
      </ScrollReveal>

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-5 max-w-5xl mx-auto">
        {steps.map((step, i) => {
          const Icon = step.icon;
          return (
            <ScrollReveal key={i} direction="up" delay={i * 0.1}>
              <motion.div
                whileHover={{ y: -6 }}
                className={`relative bg-card/40 backdrop-blur-sm border border-${step.color}/20 rounded-xl sm:rounded-2xl p-4 sm:p-6 text-center group hover:border-${step.color}/50 transition-all duration-300`}
              >
                <div className="absolute -top-2 -right-2 w-6 h-6 sm:w-8 sm:h-8 rounded-full bg-accent flex items-center justify-center text-xs sm:text-sm font-black text-accent-foreground shadow-lg">
                  {i + 1}
                </div>
                <motion.div
                  initial={{ scale: 0 }} whileInView={{ scale: 1 }} viewport={{ once: true }}
                  transition={{ delay: i * 0.1, type: "spring" }}
                  className={`w-12 h-12 sm:w-14 sm:h-14 rounded-xl bg-${step.color}/15 border border-${step.color}/25 flex items-center justify-center mx-auto mb-3 sm:mb-4`}
                >
                  <Icon className={`w-5 h-5 sm:w-7 sm:h-7 text-${step.color}`} />
                </motion.div>
                <h3 className="text-sm sm:text-lg font-bold mb-1 text-foreground">{step.title}</h3>
                <p className="text-[10px] sm:text-sm text-muted-foreground leading-relaxed">{step.desc}</p>
              </motion.div>
            </ScrollReveal>
          );
        })}
      </div>
    </div>
  </section>
);

export default HowItWorks;
