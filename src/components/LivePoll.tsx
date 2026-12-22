import { useEffect, useState } from "react";
import { motion } from "framer-motion";
import { supabase } from "@/integrations/supabase/client";
import ScrollReveal from "./ScrollReveal";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { useToast } from "@/hooks/use-toast";
import { Vote, CheckCircle2 } from "lucide-react";

const LivePoll = () => {
  const { toast } = useToast();
  const [surveys, setSurveys] = useState<any[]>([]);
  const [name, setName] = useState("");
  const [selectedOptions, setSelectedOptions] = useState<Record<string, string>>({});
  const [submitted, setSubmitted] = useState<Record<string, boolean>>({});

  useEffect(() => {
    const fetchSurveys = async () => {
      const { data } = await supabase
        .from("surveys" as any)
        .select("*")
        .order("created_at", { ascending: false });

      if (data) setSurveys(data);
    };

    fetchSurveys();
  }, []);

  const handleVote = async (surveyId: string) => {
    const selected = selectedOptions[surveyId];
    if (!selected) return;

    try {
      const { error } = await supabase.from("survey_votes" as any).insert({
        survey_id: surveyId,
        selected_option: selected,
        voter_name: name || null,
      });

      if (error) throw error;

      setSubmitted((prev) => ({ ...prev, [surveyId]: true }));
      toast({ title: "Vote recorded", description: "Thanks for sharing your community pulse." });
    } catch (error: any) {
      toast({ title: "Error", description: error.message, variant: "destructive" });
    }
  };

  if (surveys.length === 0) return null;

  return (
    <section className="relative overflow-hidden py-16 sm:py-24">
      <div className="container mx-auto px-4">
        <ScrollReveal>
          <div className="mb-10 text-center sm:mb-14">
            <p className="mb-3 text-xs font-semibold uppercase tracking-[0.25em] text-primary">Live Polls</p>
            <h2 className="text-3xl font-bold glow-text-primary sm:text-5xl">Help shape the event vibe</h2>
            <p className="mx-auto mt-4 max-w-2xl text-sm text-muted-foreground sm:text-base">
              Vote on active community polls — results are tracked live inside the coordinator dashboard.
            </p>
          </div>
        </ScrollReveal>

        <div className="mx-auto mb-6 max-w-md">
          <Input placeholder="Your name (optional)" value={name} onChange={(e) => setName(e.target.value)} />
        </div>

        <div className="grid gap-5 lg:grid-cols-2">
          {surveys.map((survey, index) => {
            const options = Array.isArray(survey.options) ? survey.options : [];
            return (
              <ScrollReveal key={survey.id} delay={index * 0.08}>
                <motion.div whileHover={{ y: -4 }} className="rounded-3xl border border-border bg-card/50 p-5 backdrop-blur-sm sm:p-6">
                  <div className="mb-5 flex items-start justify-between gap-3">
                    <div>
                      <p className="text-xs uppercase tracking-[0.22em] text-muted-foreground">Active poll</p>
                      <h3 className="mt-2 text-xl font-bold text-foreground">{survey.question}</h3>
                    </div>
                    <div className="rounded-full border border-primary/20 bg-primary/10 p-2 text-primary">
                      <Vote className="h-4 w-4" />
                    </div>
                  </div>

                  <div className="space-y-3">
                    {options.map((option: string) => {
                      const active = selectedOptions[survey.id] === option;
                      return (
                        <button
                          key={option}
                          type="button"
                          onClick={() => setSelectedOptions((prev) => ({ ...prev, [survey.id]: option }))}
                          className={`w-full rounded-2xl border p-4 text-left text-sm transition-all ${
                            active
                              ? "border-primary/40 bg-primary/10 text-foreground"
                              : "border-border bg-background/20 text-muted-foreground hover:border-primary/20 hover:text-foreground"
                          }`}
                        >
                          {option}
                        </button>
                      );
                    })}
                  </div>

                  <div className="mt-5 flex flex-col gap-2 sm:flex-row">
                    <Button className="flex-1" disabled={!selectedOptions[survey.id] || submitted[survey.id]} onClick={() => handleVote(survey.id)}>
                      {submitted[survey.id] ? (
                        <>
                          <CheckCircle2 className="mr-2 h-4 w-4" /> Voted
                        </>
                      ) : (
                        <>
                          <Vote className="mr-2 h-4 w-4" /> Submit Vote
                        </>
                      )}
                    </Button>
                    <div className="flex items-center rounded-2xl border border-border bg-background/20 px-4 py-3 text-xs text-muted-foreground">
                      {options.length} options
                    </div>
                  </div>
                </motion.div>
              </ScrollReveal>
            );
          })}
        </div>
      </div>
    </section>
  );
};

export default LivePoll;
