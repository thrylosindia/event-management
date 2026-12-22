import { snapshotRows, snapshotCounts } from "@/lib/snapshot";
import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { motion } from "framer-motion";
import { ChevronDown } from "lucide-react";
import { useState } from "react";
import ScrollReveal from "./ScrollReveal";

const hardcodedFaqs = [
  {
    question: "Who can participate?",
    answer:
      "Aarambhathon is exclusively for first-year students of K.R. Mangalam University. No prior coding experience needed!",
  },
  {
    question: "Do I need a team?",
    answer: "You can participate duo or in a team of up to 4 members. We'll help you find teammates if needed!",
  },
  {
    question: "Is there a registration fee?",
    answer: "Yes, ₹500 per team payable via UPI during registration. The fee is non-refundable.",
  },
  {
    question: "What should I bring?",
    answer: "Bring your laptop, charger, and creativity! We'll provide food, WiFi, and an amazing environment.",
  },
  {
    question: "Will there be mentors?",
    answer: "Yes! Industry professionals and senior students will be available to guide you.",
  },
  {
    question: "What if I don't know how to code?",
    answer: "That's fine! You can contribute through design, ideation, or presentation. Everyone is welcome!",
  },
];

const FAQ = () => {
  const { data: dbFaqs } = useQuery({
    queryKey: ["faqs"],
    queryFn: () => snapshotRows<any>("faqs", async () => {
      const { data, error } = await supabase.from("faqs").select("*").order("display_order");
      if (error) throw error;
      return data || [];
    }),
  });

  const faqs = dbFaqs && dbFaqs.length > 0 ? dbFaqs : hardcodedFaqs;
  const [openIndex, setOpenIndex] = useState<number | null>(null);

  return (
    <section id="faq" className="py-14 sm:py-20 relative overflow-hidden">
      <div className="container mx-auto px-4 relative z-10">
        <ScrollReveal>
          <div className="text-center mb-10 sm:mb-14">
            <p className="text-accent text-xs sm:text-sm font-semibold tracking-widest uppercase mb-3">Questions</p>
            <h2 className="text-3xl sm:text-4xl md:text-6xl font-bold mb-4 glow-text-accent">FAQs</h2>
            <div className="w-20 h-1 mx-auto rounded-full bg-gradient-to-r from-accent to-primary" />
          </div>
        </ScrollReveal>

        <div className="max-w-3xl mx-auto space-y-2 sm:space-y-3">
          {faqs.map((faq, index) => {
            const isOpen = openIndex === index;
            return (
              <motion.div
                key={index}
                initial={{ opacity: 0, y: 15 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true }}
                transition={{ delay: index * 0.05 }}
              >
                <div
                  className={`rounded-xl border backdrop-blur-sm transition-all duration-300 overflow-hidden ${
                    isOpen ? "bg-card/50 border-accent/30" : "bg-card/20 border-border hover:border-accent/20"
                  }`}
                >
                  <button
                    onClick={() => setOpenIndex(isOpen ? null : index)}
                    className="w-full flex items-center justify-between p-4 sm:p-5 text-left gap-3"
                  >
                    <span
                      className={`font-semibold text-sm sm:text-base transition-colors ${isOpen ? "text-accent" : "text-foreground"}`}
                    >
                      {faq.question}
                    </span>
                    <ChevronDown
                      className={`w-4 h-4 shrink-0 text-muted-foreground transition-transform duration-300 ${isOpen ? "rotate-180 text-accent" : ""}`}
                    />
                  </button>
                  <motion.div
                    initial={false}
                    animate={{ height: isOpen ? "auto" : 0, opacity: isOpen ? 1 : 0 }}
                    transition={{ duration: 0.3 }}
                    className="overflow-hidden"
                  >
                    <div className="px-4 sm:px-5 pb-4 sm:pb-5">
                      <p className="text-xs sm:text-sm text-muted-foreground leading-relaxed">{faq.answer}</p>
                    </div>
                  </motion.div>
                </div>
              </motion.div>
            );
          })}
        </div>
      </div>
    </section>
  );
};

export default FAQ;
