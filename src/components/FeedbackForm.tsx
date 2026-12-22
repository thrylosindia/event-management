import { useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { useToast } from "@/hooks/use-toast";
import ScrollReveal from "./ScrollReveal";
import { motion } from "framer-motion";
import { Star, Send, CheckCircle } from "lucide-react";

const FeedbackForm = () => {
  const { toast } = useToast();
  const [submitted, setSubmitted] = useState(false);
  const [loading, setLoading] = useState(false);
  const [rating, setRating] = useState(5);
  const [hoverRating, setHoverRating] = useState(0);
  const [form, setForm] = useState({
    name: "",
    email: "",
    team_id: "",
    experience: "",
    suggestions: "",
    would_recommend: true,
  });

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.name.trim()) return;
    setLoading(true);
    try {
      const { error } = await supabase.from("feedback" as any).insert([{
        name: form.name,
        email: form.email || null,
        team_id: form.team_id || null,
        rating,
        experience: form.experience || null,
        suggestions: form.suggestions || null,
        would_recommend: form.would_recommend,
      }]);
      if (error) throw error;
      setSubmitted(true);
      toast({ title: "Thank you!", description: "Your feedback has been submitted." });
    } catch (err: any) {
      toast({ title: "Error", description: err.message, variant: "destructive" });
    } finally {
      setLoading(false);
    }
  };

  if (submitted) {
    return (
      <section className="py-14 sm:py-20">
        <div className="container mx-auto px-4">
          <motion.div
            initial={{ scale: 0.8, opacity: 0 }}
            animate={{ scale: 1, opacity: 1 }}
            className="max-w-md mx-auto text-center py-16"
          >
            <CheckCircle className="w-16 h-16 text-secondary mx-auto mb-4" />
            <h3 className="text-2xl font-bold mb-2">Thank You!</h3>
            <p className="text-muted-foreground">Your feedback helps us make AARAMBHATHON even better.</p>
          </motion.div>
        </div>
      </section>
    );
  }

  return (
    <section className="py-14 sm:py-20 relative">
      <div className="container mx-auto px-4 max-w-2xl">
        <ScrollReveal>
          <div className="text-center mb-10">
            <p className="text-accent text-xs sm:text-sm font-semibold tracking-widest uppercase mb-3">Your Voice Matters</p>
            <h2 className="text-3xl sm:text-4xl md:text-5xl font-bold mb-4 glow-text-primary">Feedback</h2>
            <div className="w-20 h-1 mx-auto rounded-full bg-gradient-to-r from-accent to-primary" />
          </div>
        </ScrollReveal>

        <ScrollReveal delay={0.1}>
          <form onSubmit={handleSubmit} className="space-y-5 p-6 sm:p-8 rounded-2xl border border-border bg-card/50 backdrop-blur-sm">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <Input
                placeholder="Your Name *"
                value={form.name}
                onChange={(e) => setForm({ ...form, name: e.target.value })}
                required
              />
              <Input
                placeholder="Email (optional)"
                type="email"
                value={form.email}
                onChange={(e) => setForm({ ...form, email: e.target.value })}
              />
            </div>
            <Input
              placeholder="Team ID (optional)"
              value={form.team_id}
              onChange={(e) => setForm({ ...form, team_id: e.target.value })}
            />

            {/* Star Rating */}
            <div>
              <label className="block text-sm font-medium text-muted-foreground mb-2">Rate your experience</label>
              <div className="flex gap-1">
                {[1, 2, 3, 4, 5].map((star) => (
                  <button
                    key={star}
                    type="button"
                    onClick={() => setRating(star)}
                    onMouseEnter={() => setHoverRating(star)}
                    onMouseLeave={() => setHoverRating(0)}
                    className="transition-transform hover:scale-125"
                  >
                    <Star
                      size={28}
                      className={`transition-colors ${
                        star <= (hoverRating || rating)
                          ? "fill-accent text-accent"
                          : "text-muted-foreground/30"
                      }`}
                    />
                  </button>
                ))}
              </div>
            </div>

            <Textarea
              placeholder="Tell us about your experience..."
              value={form.experience}
              onChange={(e) => setForm({ ...form, experience: e.target.value })}
              rows={3}
            />
            <Textarea
              placeholder="Any suggestions for improvement?"
              value={form.suggestions}
              onChange={(e) => setForm({ ...form, suggestions: e.target.value })}
              rows={3}
            />

            <label className="flex items-center gap-3 cursor-pointer">
              <input
                type="checkbox"
                checked={form.would_recommend}
                onChange={(e) => setForm({ ...form, would_recommend: e.target.checked })}
                className="accent-primary w-4 h-4"
              />
              <span className="text-sm text-muted-foreground">I would recommend AARAMBHATHON to others</span>
            </label>

            <Button type="submit" disabled={loading} className="w-full">
              {loading ? "Submitting..." : "Submit Feedback"}
              {!loading && <Send size={16} className="ml-2" />}
            </Button>
          </form>
        </ScrollReveal>
      </div>
    </section>
  );
};

export default FeedbackForm;
