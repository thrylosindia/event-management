import { snapshotRows, snapshotCounts } from "@/lib/snapshot";
import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { Megaphone, Pin, ExternalLink } from "lucide-react";

type A = { id: string; title: string; description: string; date: string | null; highlight: boolean | null; link_url: string | null; link_label: string | null; created_at: string | null };

const LiveAnnouncements = () => {
  const { data = [] } = useQuery({
    queryKey: ["live-announcements"],
    queryFn: () => snapshotRows<A>("announcements", async () => {
      const { data, error } = await supabase.from("announcements").select("id,title,description,date,highlight,link_url,link_label,created_at").eq("archived", false).order("highlight", { ascending: false }).order("created_at", { ascending: false }).limit(12);
      if (error) throw error;
      return (data || []) as A[];
    }),
    staleTime: 60_000,
    refetchInterval: 120_000,
    refetchIntervalInBackground: false,
  });
  if (!data.length) return null;
  return (
    <section id="live-updates" className="scroll-mt-24 py-14 sm:py-20">
      <div className="container mx-auto max-w-4xl px-4">
        <p className="mb-3 flex items-center justify-center gap-2 text-xs font-semibold uppercase tracking-[0.25em] text-accent"><span className="h-2 w-2 animate-pulse rounded-full bg-primary" />Live updates</p>
        <h2 className="mb-8 text-center text-3xl font-bold glow-text-primary sm:text-4xl">Event-day announcements</h2>
        <ol className="space-y-3">
          {data.map((a) => (
            <li key={a.id} className={`rounded-2xl border p-4 sm:p-5 ${a.highlight ? "border-primary/60 bg-primary/10" : "border-border bg-card/50"}`}>
              <div className="flex items-start gap-3">
                {a.highlight ? <Pin className="mt-1 h-5 w-5 shrink-0 text-primary" /> : <Megaphone className="mt-1 h-5 w-5 shrink-0 text-muted-foreground" />}
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-baseline justify-between gap-2"><h3 className="break-words font-semibold text-foreground">{a.title}</h3>{a.date && <span className="text-xs text-muted-foreground">{a.date}</span>}</div>
                  <p className="mt-1 whitespace-pre-line break-words text-sm text-muted-foreground">{a.description}</p>
                  {a.link_url && /^https:\/\//i.test(a.link_url) && <a href={a.link_url} target="_blank" rel="noreferrer" className="mt-2 inline-flex items-center gap-1 text-sm font-medium text-primary underline-offset-4 hover:underline">{a.link_label || "Open"}<ExternalLink className="h-3.5 w-3.5" /></a>}
                </div>
              </div>
            </li>
          ))}
        </ol>
      </div>
    </section>
  );
};
export default LiveAnnouncements;
