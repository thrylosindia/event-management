import { motion } from "framer-motion";
import { Code2, Globe, Smartphone, Database, Brain, Palette } from "lucide-react";

const categories = [
  { icon: Globe, title: "Web Dev", items: ["React", "Next.js", "HTML/CSS", "Node.js"] },
  { icon: Smartphone, title: "Mobile", items: ["Flutter", "React Native", "Swift", "Kotlin"] },
  { icon: Database, title: "Backend", items: ["Python", "Java", "Firebase", "MongoDB"] },
  { icon: Brain, title: "AI/ML", items: ["TensorFlow", "PyTorch", "OpenAI", "Hugging Face"] },
  { icon: Palette, title: "Design", items: ["Figma", "Canva", "Adobe XD", "Sketch"] },
  { icon: Code2, title: "Tools", items: ["Git", "VS Code", "Postman", "Docker"] },
];

const TechStack = () => (
  <section className="py-20 md:py-28 relative overflow-hidden">
    <div className="absolute inset-0 gradient-animated opacity-15" />
    <div className="container mx-auto px-4 relative z-10">
      <div className="text-center mb-14">
        <h2 className="text-4xl md:text-6xl font-bold mb-4 glow-text-primary">Tech You Can Use</h2>
        <motion.div className="flex justify-center mb-4" initial={{ scaleX: 0 }} whileInView={{ scaleX: 1 }} viewport={{ once: true }}>
          <div className="w-72 h-1.5 rounded-full bg-gradient-to-r from-primary via-secondary to-accent" />
        </motion.div>
        <p className="text-muted-foreground text-sm">Use any technology stack you prefer — there are no restrictions!</p>
      </div>
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-4 max-w-5xl mx-auto">
        {categories.map((cat, i) => {
          const Icon = cat.icon;
          return (
            <motion.div
              key={i}
              initial={{ opacity: 0, scale: 0.9 }}
              whileInView={{ opacity: 1, scale: 1 }}
              viewport={{ once: true }}
              transition={{ delay: i * 0.08 }}
              className="bg-card/40 border border-primary/15 rounded-xl p-4 text-center hover:border-primary/40 transition-colors"
            >
              <Icon className="w-8 h-8 text-primary mx-auto mb-3" />
              <h4 className="font-bold text-sm text-foreground mb-2">{cat.title}</h4>
              <div className="space-y-1">
                {cat.items.map((item, j) => (
                  <p key={j} className="text-[11px] text-muted-foreground">{item}</p>
                ))}
              </div>
            </motion.div>
          );
        })}
      </div>
    </div>
  </section>
);

export default TechStack;
