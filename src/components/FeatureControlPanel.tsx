import { confirmDialog, promptDialog } from "@/lib/dialogs";
import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { Card } from "@/components/ui/card";
import { Switch } from "@/components/ui/switch";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { useToast } from "@/hooks/use-toast";
import { useFeatureFlags, useInvalidateFlags } from "@/hooks/use-feature-flags";
import { Star, EyeOff, Trash2, RefreshCw } from "lucide-react";
import { PARTICIPANT_FEATURES } from "@/lib/participant-tools";

const FeatureControlPanel = () => {
  const { toast } = useToast();
  const { flags, refetch } = useFeatureFlags();
  const invalidate = useInvalidateFlags();
  const [msgs, setMsgs] = useState<any[]>([]);
  const [search, setSearch] = useState("");
  const [savingKey, setSavingKey] = useState<string | null>(null);
  const availableFlags = [...flags, ...PARTICIPANT_FEATURES.filter((f) => !flags.some((row) => row.key === f.key)).map((f) => ({ ...f, enabled: true }))];

  const toggle = async (key: string, enabled: boolean) => {
    setSavingKey(key);
    const { error } = await supabase.from("feature_flags" as any).update({ enabled, updated_at: new Date().toISOString() }).eq("key", key).select("key").single();
    setSavingKey(null);
    if (error) return toast({ title: "Update failed", description: error.message, variant: "destructive" });
    invalidate(); refetch();
    toast({ title: enabled ? "Feature shown" : "Feature hidden" });
  };

  const loadMsgs = async () => {
    const { data } = await supabase.from("community_messages" as any).select("*").order("created_at", { ascending: false }).limit(50);
    setMsgs((data as any[]) || []);
  };
  useEffect(() => { loadMsgs(); }, []);

  const mod = async (id: string, patch: any | null) => {
    const q = supabase.from("community_messages" as any);
    const { error } = patch ? await q.update(patch).eq("id", id) : await q.delete().eq("id", id);
    if (error) return toast({ title: "Action failed", description: error.message, variant: "destructive" });
    loadMsgs();
  };

  return (
    <div className="space-y-5">
      <Card className="p-5">
        <h3 className="mb-1 text-lg font-bold">Website Features</h3>
        <p className="mb-4 text-sm text-muted-foreground">Show or hide each feature on the public homepage instantly.</p>
        <Input aria-label="Search website features" placeholder="Find a feature…" value={search} onChange={(e) => setSearch(e.target.value)} className="mb-4" />
        <div className="grid gap-3 sm:grid-cols-2">
          {availableFlags.filter((f) => `${f.label} ${f.key}`.toLowerCase().includes(search.toLowerCase())).map((f) => (
            <label key={f.key} className="flex items-center justify-between rounded-xl border border-border px-4 py-3">
              <span className="text-sm font-medium">{f.label || f.key}</span>
              <Switch checked={f.enabled} disabled={savingKey !== null} aria-label={`Show ${f.label || f.key}`} onCheckedChange={(v) => toggle(f.key, v)} />
            </label>
          ))}
        </div>
      </Card>
      <Card className="p-5">
        <div className="mb-4 flex items-center justify-between">
          <div>
            <h3 className="text-lg font-bold">Community Wall Moderation</h3>
            <p className="text-sm text-muted-foreground">Feature, hide or delete posts.</p>
          </div>
          <Button size="sm" variant="outline" onClick={loadMsgs}><RefreshCw className="mr-2 h-4 w-4" />Refresh</Button>
        </div>
        <div className="space-y-2">
          {msgs.length === 0 && <p className="text-sm text-muted-foreground">No posts yet.</p>}
          {msgs.map((m) => (
            <div key={m.id} className="flex flex-wrap items-start justify-between gap-3 rounded-xl border border-border p-3">
              <div className="min-w-0 flex-1">
                <p className="text-sm font-semibold">{m.name} {m.topic && <span className="text-xs text-muted-foreground">· {m.topic}</span>} {!m.approved && <span className="text-xs text-destructive">· hidden</span>} {m.featured && <span className="text-xs text-primary">· featured</span>}</p>
                <p className="break-words text-sm text-muted-foreground">{m.message}</p>
              </div>
              <div className="flex gap-1">
                <Button size="icon" variant="ghost" aria-label="Feature" onClick={() => mod(m.id, { featured: !m.featured })}><Star className={`h-4 w-4 ${m.featured ? "fill-primary text-primary" : ""}`} /></Button>
                <Button size="icon" variant="ghost" aria-label="Hide" onClick={() => mod(m.id, { approved: !m.approved })}><EyeOff className="h-4 w-4" /></Button>
                <Button size="icon" variant="ghost" aria-label="Delete" onClick={async () => (await confirmDialog("Delete this post?")) && mod(m.id, null)}><Trash2 className="h-4 w-4 text-destructive" /></Button>
              </div>
            </div>
          ))}
        </div>
      </Card>
    </div>
  );
};

export default FeatureControlPanel;
