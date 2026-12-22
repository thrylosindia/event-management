import { motion } from "framer-motion";
import ScrollReveal from "./ScrollReveal";

const features = [
  { title: "First-Year Exclusive", description: "Designed specifically for first-year students to kickstart their tech journey with hands-on experience", tone: "primary" },
  { title: "Innovation Focus", description: "Transform your ideas into working prototypes with real-world impact and industry relevance", tone: "secondary" },
  { title: "Launch Your Journey", description: "Begin your tech career with mentorship from industry experts and experienced faculty", tone: "accent" },
  { title: "Collaborative", description: "Team up with like-minded peers, learn together, and build something extraordinary as a squad", tone: "primary" },
];

const toneClasses: Record<string, string> = {
  primary: "bg-primary",
  secondary: "bg-secondary",
  accent: "bg-accent",
};

const About = () => (
  <section id="about" className="relative overflow-hidden py-16 sm:py-24">
    <div className="absolute inset-0 bg-gradient-to-b from-background via-card/10 to-background" />
    <div className="container relative z-10 mx-auto px-4">
      <ScrollReveal>
        <div className="mb-12 text-center sm:mb-16">
          <p className="mb-3 text-xs font-semibold uppercase tracking-widest text-primary sm:text-sm">About The Event</p>
          <h2 className="mb-4 text-3xl font-bold glow-text-primary sm:text-4xl md:text-6xl">
            What is AARAMBHATHON <span className="text-primary">2.0</span>?
          </h2>
          <div className="mx-auto h-1 w-20 rounded-full bg-gradient-to-r from-primary to-accent" />
        </div>
      </ScrollReveal>

      <ScrollReveal>
        <div className="mx-auto mb-12 max-w-3xl sm:mb-16">
          <div className="space-y-4 rounded-2xl border border-primary/15 bg-card/40 p-6 backdrop-blur-sm sm:p-10">
            <p className="text-base leading-relaxed text-foreground/85 sm:text-lg">
              <span className="font-semibold text-primary">AARAMBHATHON 2.0</span> is K.R. Mangalam University's
              flagship hackathon exclusively designed for first-year students. Whether you're a coder, designer,
              or just curious about tech — this is your platform to shine.
            </p>
            <p className="text-sm leading-relaxed text-foreground/75 sm:text-base">
              Over <span className="font-semibold text-accent">2 intense days</span>, participants will solve real-world
              problem statements, receive guidance from <span className="font-semibold text-secondary">industry mentors</span>,
              and present their solutions to a panel of expert judges. The top teams walk away with exciting prizes,
              certificates, and a launchpad for their tech careers.
            </p>
            <p className="text-sm leading-relaxed text-foreground/75 sm:text-base">
              From ideation to prototype, from PPT submissions to live coding — AARAMBHATHON 2.0 covers the complete
              hackathon experience. No prior experience needed — just bring your <span className="font-semibold text-primary">curiosity and passion</span>.
            </p>
            <p className="text-sm font-semibold text-secondary sm:text-base">Your first step into innovation starts here! 🚀</p>
          </div>
        </div>
      </ScrollReveal>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 sm:gap-5 lg:grid-cols-4">
        {features.map((feature, index) => (
          <ScrollReveal key={index} direction="up" delay={index * 0.1}>
            <motion.div
              whileHover={{ y: -8 }}
              className="h-full rounded-xl border border-border bg-card/30 p-5 backdrop-blur-sm transition-all duration-300 hover:border-primary/40 sm:p-6"
            >
              <div className={`mb-4 h-1 w-10 rounded-full ${toneClasses[feature.tone]}`} />
              <h3 className="mb-2 text-base font-bold text-foreground sm:text-lg">{feature.title}</h3>
              <p className="text-xs leading-relaxed text-muted-foreground sm:text-sm">{feature.description}</p>
            </motion.div>
          </ScrollReveal>
        ))}
      </div>
    </div>
  </section>
);

export default About;
