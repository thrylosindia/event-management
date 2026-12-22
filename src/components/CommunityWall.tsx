import { useEffect, useState } from "react";
import { motion } from "framer-motion";
import { supabase } from "@/integrations/supabase/client";
import ScrollReveal from "./ScrollReveal";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Badge } from "@/components/ui/badge";
import { useToast } from "@/hooks/use-toast";
import { MessageSquarePlus, Flame } from "lucide-react";

const CommunityWall = () => {
  const { toast } = useToast();
  const [messages, setMessages] = useState<any[]>([]);
  const [loading, setLoading] = useState(false);
  const [form, setForm] = useState({ name: "", topic: "", message: "" });

  const fetchMessages = async () => {
    const { data } = await supabase
      .from("community_messages" as any)
      .select("*")
      .order("featured", { ascending: false })
      .order("created_at", { ascending: false })
      .eq("approved", true)
      .limit(12);

    if (data) setMessages(data);
  };

  useEffect(() => {
    fetchMessages();
  }, []);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (form.name.trim().length < 2 || form.message.trim().length < 3) {
      toast({ title: "Too short", description: "Name needs 2+ and message 3+ characters.", variant: "destructive" });
      return;
    }
    setLoading(true);

    try {
      const { error } = await supabase.from("community_messages" as any).insert({
        name: form.name.trim().slice(0, 80),
        topic: form.topic.trim().slice(0, 40) || null,
        message: form.message.trim().slice(0, 1000),
        approved: true,
      });

      if (error) throw error;
      toast({ title: "Posted", description: "Your message is now on the community wall." });
      setForm({ name: "", topic: "", message: "" });
      fetchMessages();
    } catch (error: any) {
      toast({ title: "Error", description: error.message, variant: "destructive" });
    } finally {
      setLoading(false);
    }
  };

  return (
    <section className="relative overflow-hidden py-16 sm:py-24">
      <div className="container mx-auto px-4">
        <div className="grid gap-6 xl:grid-cols-[0.95fr_1.25fr]">
          <ScrollReveal>
            <div className="rounded-3xl border border-border bg-card/55 p-5 backdrop-blur-xl sm:p-7">
              <p className="mb-3 text-xs font-semibold uppercase tracking-[0.25em] text-accent">Discussion Forum</p>
              <h2 className="text-3xl font-bold glow-text-primary sm:text-5xl">Community Wall</h2>
              <p className="mt-4 text-sm leading-relaxed text-muted-foreground">
                Share ideas, ask for collaborators, or drop quick inspiration for fellow participants.
              </p>

              <form onSubmit={handleSubmit} className="mt-6 space-y-4">
                <Input placeholder="Your name" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} required />
                <Input placeholder="Topic (AI, design, app idea...)" value={form.topic} onChange={(e) => setForm({ ...form, topic: e.target.value })} />
                <Textarea placeholder="Share your thought, ask a question, or inspire the community..." rows={5} value={form.message} onChange={(e) => setForm({ ...form, message: e.target.value })} required />
                <Button type="submit" className="w-full" disabled={loading}>
                  <MessageSquarePlus className="mr-2 h-4 w-4" />
                  {loading ? "Posting..." : "Post to Community Wall"}
                </Button>
              </form>
            </div>
          </ScrollReveal>

          <div>
            <ScrollReveal delay={0.1}>
              <div className="mb-5 flex items-center gap-3">
                <div className="rounded-full border border-accent/30 bg-accent/10 p-2 text-accent">
                  <Flame className="h-4 w-4" />
                </div>
                <div>
                  <p className="text-lg font-bold">Latest voices</p>
                  <p className="text-sm text-muted-foreground">Fresh participant conversations and collaboration sparks.</p>
                </div>
              </div>
            </ScrollReveal>

            <div className="grid gap-4 md:grid-cols-2">
              {messages.length === 0 && <p className="text-sm text-muted-foreground">No posts yet — be the first to share!</p>}
              {messages.map((item, index) => (
                <ScrollReveal key={item.id} delay={index * 0.05}>
                  <motion.div whileHover={{ y: -5 }} className="h-full rounded-3xl border border-border bg-card/45 p-5 backdrop-blur-sm">
                    <div className="mb-4 flex items-start justify-between gap-3">
                      <div>
                        <p className="font-bold text-foreground">{item.name}</p>
                        <p className="text-xs text-muted-foreground">{new Date(item.created_at).toLocaleString()}</p>
                      </div>
                      <div className="flex items-center gap-2">
                        {item.topic ? <Badge variant="outline" className="rounded-full">{item.topic}</Badge> : null}
                        {item.featured ? <Badge className="rounded-full bg-accent/15 text-accent hover:bg-accent/15">Featured</Badge> : null}
                      </div>
                    </div>
                    <p className="text-sm leading-relaxed text-foreground/85">{item.message}</p>
                  </motion.div>
                </ScrollReveal>
              ))}
            </div>
          </div>
        </div>
      </div>
    </section>
  );
};

export default CommunityWall;
