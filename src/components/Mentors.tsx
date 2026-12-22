import { snapshotRows, snapshotCounts } from "@/lib/snapshot";
import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { motion } from "framer-motion";
import { Linkedin } from "lucide-react";
import ScrollReveal from "./ScrollReveal";
import ResilientImage from "@/components/ResilientImage";

interface Mentor { id: string; name: string; expertise: string; photo_url: string; bio: string | null; linkedin_url: string | null; display_order: number; }

const PersonCard = ({ person, index }: { person: Mentor; index: number }) => (
  <ScrollReveal>
    <motion.div
      className="group bg-card/30 backdrop-blur-sm rounded-xl border border-border p-5 hover:border-primary/30 transition-all duration-300 overflow-hidden"
      initial={{ opacity: 0, y: 20 }} whileInView={{ opacity: 1, y: 0 }} viewport={{ once: true }} transition={{ delay: index * 0.08 }}
    >
      <div className="flex flex-col items-center text-center">
        <ResilientImage src={person.photo_url} alt={person.name} className="w-20 h-20 sm:w-24 sm:h-24 rounded-full object-cover border-2 border-primary/20 group-hover:border-primary/50 transition-all mb-3" />
        <h3 className="text-sm sm:text-base font-bold text-foreground mb-0.5">{person.name}</h3>
        <p className="text-xs sm:text-sm text-primary font-medium mb-2">{person.expertise}</p>
        {person.bio && <p className="text-[10px] sm:text-xs text-muted-foreground line-clamp-2 mb-2">{person.bio}</p>}
        {person.linkedin_url && (
          <a href={person.linkedin_url} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1.5 text-primary hover:text-primary/80 transition-colors text-xs">
            <Linkedin className="w-3.5 h-3.5" /> Connect
          </a>
        )}
      </div>
    </motion.div>
  </ScrollReveal>
);

const Mentors = () => {
  const [mentors, setMentors] = useState<Mentor[]>([]);
  useEffect(() => {
    const fetch = async () => {
      const data = await snapshotRows<any>("mentors", async () => ((await supabase.from("mentors").select("*").order("display_order", { ascending: true })).data || []) as any[]);
      if (data) setMentors(data);
    };
    fetch();
    const channel = supabase.channel("mentors-changes").on("postgres_changes", { event: "*", schema: "public", table: "mentors" }, fetch).subscribe();
    return () => { supabase.removeChannel(channel); };
  }, []);

  if (mentors.length === 0) return null;
  const convenors = mentors.slice(0, 2);
  const organisers = mentors.slice(2);

  return (
    <section id="mentors" className="py-14 sm:py-20 relative overflow-hidden">
      <div className="container mx-auto px-4">
        <ScrollReveal>
          <div className="text-center mb-10 sm:mb-14">
            <p className="text-primary text-xs sm:text-sm font-semibold tracking-widest uppercase mb-3">Team</p>
            <h2 className="text-3xl sm:text-4xl md:text-6xl font-bold mb-4 glow-text-primary">Our Organisers</h2>
            <div className="w-20 h-1 mx-auto rounded-full bg-gradient-to-r from-primary to-accent" />
          </div>
        </ScrollReveal>

        {convenors.length > 0 && (
          <div className="mb-8 sm:mb-10">
            <h3 className="text-base sm:text-xl font-semibold text-center mb-4 sm:mb-6 text-primary">Convenors</h3>
            <div className="grid grid-cols-2 gap-4 sm:gap-6 max-w-2xl mx-auto">
              {convenors.map((m, i) => <PersonCard key={m.id} person={m} index={i} />)}
            </div>
          </div>
        )}

        {organisers.length > 0 && (
          <div>
            <h3 className="text-base sm:text-xl font-semibold text-center mb-4 sm:mb-6 text-primary">Organisers</h3>
            <div className="grid grid-cols-2 md:grid-cols-3 gap-4 sm:gap-6 max-w-4xl mx-auto">
              {organisers.map((m, i) => <PersonCard key={m.id} person={m} index={i} />)}
            </div>
          </div>
        )}
      </div>
    </section>
  );
};

export default Mentors;
