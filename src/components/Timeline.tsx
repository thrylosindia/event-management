import { motion } from "framer-motion";
import ScrollReveal from "./ScrollReveal";
import { UserPlus, FileText, Lock, Upload, Trophy, Code, Award } from "lucide-react";

const events = [
  {
    title: "Registration Opens",
    date: "Oct 7, 2026",
    description: "Sign up and join the community",
    color: "primary",
    icon: UserPlus,
  },
  {
    title: "Problem Statements Released",
    date: "Oct 25, 2026",
    description: "Pick your challenge",
    color: "secondary",
    icon: FileText,
  },
  {
    title: "Registrations Closed",
    date: "Nov 7, 2026",
    description: "Last day to register",
    color: "primary",
    icon: Lock,
  },
  {
    title: "PPT Submission Deadline",
    date: "Nov 15, 2026",
    description: "Submit by 11:59 PM",
    color: "secondary",
    icon: Upload,
  },
  {
    title: "Top 100 Finalists",
    date: "Nov 18, 2026",
    description: "Based on PPT evaluations",
    color: "primary",
    icon: Trophy,
  },
  {
    title: "Coding Days",
    date: "Nov 10-20, 2026",
    description: "Two days of non-stop innovation",
    color: "accent",
    icon: Code,
  },
  { title: "Results & Awards", date: "Nov 20, 2026", description: "Winners announced!", color: "primary", icon: Award },
];

const colorMap: Record<string, string> = {
  primary: "bg-primary",
  secondary: "bg-secondary",
  accent: "bg-accent",
};

const textColorMap: Record<string, string> = {
  primary: "text-primary",
  secondary: "text-secondary",
  accent: "text-accent",
};

const borderColorMap: Record<string, string> = {
  primary: "border-primary/30",
  secondary: "border-secondary/30",
  accent: "border-accent/30",
};

const Timeline = () => (
  <section id="timeline" className="py-14 sm:py-20 relative overflow-hidden">
    <div className="container mx-auto px-4 relative z-10">
      <ScrollReveal>
        <div className="text-center mb-10 sm:mb-14">
          <p className="text-accent text-xs sm:text-sm font-semibold tracking-widest uppercase mb-3">Schedule</p>
          <h2 className="text-3xl sm:text-4xl md:text-6xl font-bold mb-4 glow-text-accent">Event Timeline</h2>
          <div className="w-20 h-1 mx-auto rounded-full bg-gradient-to-r from-accent to-primary" />
        </div>
      </ScrollReveal>

      {/* Mobile - 3 column grid: [card] [icon] [card] */}
      <div className="block md:hidden max-w-lg mx-auto relative">
        {/* Vertical line behind everything, centered in middle column */}
        <div className="absolute left-1/2 top-0 bottom-0 w-0.5 -translate-x-px bg-gradient-to-b from-primary via-accent to-secondary z-0" />

        <div className="flex flex-col gap-6">
          {events.map((event, index) => {
            const Icon = event.icon;
            const isLeft = index % 2 === 0;
            return (
              <ScrollReveal key={index} delay={index * 0.06}>
                {/* 3-column grid: left | center-icon | right */}
                <div className="grid grid-cols-[1fr_48px_1fr] items-center">
                  {/* Left column */}
                  {isLeft ? (
                    <div className="pr-2 text-right">
                      <div
                        className={`bg-card/30 backdrop-blur-sm border ${borderColorMap[event.color]} rounded-xl p-3 hover:border-primary/40 transition-all`}
                      >
                        <h3 className={`text-xs font-bold ${textColorMap[event.color]}`}>{event.title}</h3>
                        <p className="text-[10px] font-semibold text-accent">{event.date}</p>
                        <p className="text-[9px] text-muted-foreground">{event.description}</p>
                      </div>
                    </div>
                  ) : (
                    <div />
                  )}

                  {/* Center icon column */}
                  <div className="flex items-center justify-center relative z-10">
                    <motion.div
                      initial={{ scale: 0 }}
                      whileInView={{ scale: 1 }}
                      viewport={{ once: true }}
                      transition={{ delay: index * 0.08, type: "spring" }}
                      className={`w-10 h-10 rounded-full ${colorMap[event.color]} border-4 border-background flex items-center justify-center`}
                    >
                      <Icon className="text-background" size={14} />
                    </motion.div>
                  </div>

                  {/* Right column */}
                  {!isLeft ? (
                    <div className="pl-2 text-left">
                      <div
                        className={`bg-card/30 backdrop-blur-sm border ${borderColorMap[event.color]} rounded-xl p-3 hover:border-primary/40 transition-all`}
                      >
                        <h3 className={`text-xs font-bold ${textColorMap[event.color]}`}>{event.title}</h3>
                        <p className="text-[10px] font-semibold text-accent">{event.date}</p>
                        <p className="text-[9px] text-muted-foreground">{event.description}</p>
                      </div>
                    </div>
                  ) : (
                    <div />
                  )}
                </div>
              </ScrollReveal>
            );
          })}
        </div>
      </div>

      {/* Desktop - 3 column grid: [card] [icon] [card] */}
      <div className="hidden md:block max-w-4xl mx-auto relative">
        {/* Vertical line behind everything, centered in middle column */}
        <div className="absolute left-1/2 top-0 bottom-0 w-0.5 -translate-x-px bg-gradient-to-b from-primary via-accent to-secondary z-0" />

        <div className="flex flex-col gap-12">
          {events.map((event, index) => {
            const isLeft = index % 2 === 0;
            const Icon = event.icon;
            return (
              <ScrollReveal key={index} delay={index * 0.08} direction={isLeft ? "left" : "right"}>
                {/* 3-column grid: left | center-icon | right */}
                <div className="grid grid-cols-[1fr_72px_1fr] items-center">
                  {/* Left column */}
                  {isLeft ? (
                    <div className="pr-4 text-right">
                      <motion.div
                        whileHover={{ y: -4 }}
                        className={`bg-card/30 backdrop-blur-sm border ${borderColorMap[event.color]} rounded-2xl p-5 hover:border-primary/40 transition-all`}
                      >
                        <h3 className={`text-lg font-bold ${textColorMap[event.color]}`}>{event.title}</h3>
                        <p className="text-sm font-semibold text-accent mb-1">{event.date}</p>
                        <p className="text-sm text-muted-foreground">{event.description}</p>
                      </motion.div>
                    </div>
                  ) : (
                    <div />
                  )}

                  {/* Center icon column */}
                  <div className="flex items-center justify-center relative z-10">
                    <motion.div
                      initial={{ scale: 0 }}
                      whileInView={{ scale: 1 }}
                      viewport={{ once: true }}
                      transition={{ delay: index * 0.1, type: "spring" }}
                      className={`w-14 h-14 rounded-full ${colorMap[event.color]} border-4 border-background flex items-center justify-center`}
                    >
                      <Icon className="text-background" size={20} />
                    </motion.div>
                  </div>

                  {/* Right column */}
                  {!isLeft ? (
                    <div className="pl-4 text-left">
                      <motion.div
                        whileHover={{ y: -4 }}
                        className={`bg-card/30 backdrop-blur-sm border ${borderColorMap[event.color]} rounded-2xl p-5 hover:border-primary/40 transition-all`}
                      >
                        <h3 className={`text-lg font-bold ${textColorMap[event.color]}`}>{event.title}</h3>
                        <p className="text-sm font-semibold text-accent mb-1">{event.date}</p>
                        <p className="text-sm text-muted-foreground">{event.description}</p>
                      </motion.div>
                    </div>
                  ) : (
                    <div />
                  )}
                </div>
              </ScrollReveal>
            );
          })}
        </div>
      </div>
    </div>
  </section>
);

export default Timeline;
