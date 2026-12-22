import { Globe, Leaf, GraduationCap, Smartphone, Heart, Zap, Volleyball, TramFront, Fingerprint } from "lucide-react";
import { motion } from "framer-motion";

// keep local icons; DB will only provide title and description
// (removed supabase and useQuery - using fixed local data)

const Themes = () => {
  const defaultThemes = [
    {
      icon: TramFront,
      title: "Tourism and Heritage",
      description: "Will be Announced on 25th October 2025",
      color: "primary",
    },
    {
      icon: Volleyball,
      title: "Sports and Fitness",
      description: "Will be Announced on 25th October 2025",
      color: "secondary",
    },
    {
      icon: Fingerprint,
      title: "Cybersecurity and Blockchain",
      description: "Will be Announced on 25th October 2025",
      color: "accent",
    },
    {
      icon: Heart,
      title: "Nature and Society",
      description: "Will be Announced on 25th October 2025",
      color: "primary",
    },
    {
      icon: GraduationCap,
      title: "Education",
      description: "Will be Announced on 25th October 2025",
      color: "secondary",
    },
    {
      icon: Zap,
      title: "Open Innovation",
      description: "Think outside the box and Surprise us",
      color: "accent",
    },
  ];

  const themes = defaultThemes; // fixed data only

  return (
    <section id="themes" className="py-20 md:py-32 relative overflow-hidden bg-card/20">
      <div className="container mx-auto px-4 relative z-10">
        <div className="text-center mb-16 animate-fade-in">
          <h2 className="text-4xl md:text-6xl font-bold mb-6 glow-text-secondary">
            Hackathon Themes
          </h2>
          <motion.div
            className="flex justify-center mb-10"
            initial={{ opacity: 0, scaleX: 0.7 }}
            animate={{ opacity: 1, scaleX: [1, 1.08, 1] }}
            transition={{ duration: 1.8, repeat: Infinity, repeatType: "reverse", ease: "easeInOut" }}
          >
            <div className="w-72 h-2 rounded-full bg-gradient-to-r from-pink-500 via-fuchsia-600 via-indigo-500 to-cyan-400 shadow-lg relative overflow-hidden">
              <motion.div
                className="absolute left-0 top-0 h-full w-1/4 bg-white/40 rounded-full blur-[4px]"
                initial={{ x: 0 }}
                animate={{ x: "200%" }}
                transition={{ duration: 2.2, repeat: Infinity, ease: "linear" }}
              />
            </div>
          </motion.div>
          <p className="text-lg md:text-xl text-muted-foreground max-w-3xl mx-auto">
            Choose a theme that inspires you and build something incredible
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6 max-w-7xl mx-auto">
          {themes.map((theme, index) => {
            const Icon = theme.icon;
            const glowClass = `glow-border-${theme.color}`;
            const textGlowClass = `glow-text-${theme.color}`;

            return (
              <div
                key={index}
                className={`group relative bg-card/50 backdrop-blur-sm border border-${theme.color}/20 rounded-2xl p-8 hover:border-${theme.color} transition-all duration-500 hover:scale-105 cursor-pointer ${glowClass} animate-fade-in`}
                style={{ animationDelay: `${index * 100}ms` }}
              >
                {/* Icon */}
                <div className={`mb-6 inline-block p-4 bg-${theme.color}/10 rounded-xl group-hover:bg-${theme.color}/20 transition-all duration-300`}>
                  <Icon className={`w-10 h-10 text-${theme.color}`} />
                </div>

                {/* Content */}
                <h3 className={`text-2xl font-bold mb-4 text-foreground group-hover:text-${theme.color} transition-colors ${textGlowClass}`}>
                  {theme.title}
                </h3>

                {(() => {
                  const points = (theme.description || "")
                    .split(/\r?\n|\|\||;;|;/)
                    .map((s) => s.trim())
                    .filter(Boolean);

                  return points.length > 0 ? (
                    <div className="mt-2 text-muted-foreground space-y-1">
                      {points.slice(0, 3).map((pt, i) => (
                        <p key={i} className="leading-relaxed">
                          <span className="inline-block mr-2">•</span>
                          {pt}
                        </p>
                      ))}
                    </div>
                  ) : (
                    <p className="text-muted-foreground leading-relaxed">{theme.description}</p>
                  );
                })()}

                {/* Hover Effect */}
                <div className={`absolute inset-0 bg-gradient-to-br from-${theme.color}/5 to-transparent rounded-2xl opacity-0 group-hover:opacity-100 transition-opacity duration-500 pointer-events-none`} />
              </div>
            );
          })}
        </div>
      </div>
    </section>
  );
};

export default Themes;