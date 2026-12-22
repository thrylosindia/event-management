import { useState } from "react";
import { RefreshCw } from "lucide-react";
import { Button } from "@/components/ui/button";
import { toast } from "sonner";
import { loadSnapshot, publishSnapshot } from "@/lib/snapshot";
import { useEffect } from "react";

export default function PublishSiteCopy() {
  const [busy, setBusy] = useState(false);
  const [at, setAt] = useState<string | null>(null);
  useEffect(() => { loadSnapshot().then((s) => setAt(s?.generatedAt ?? null)); }, []);

  const run = async () => {
    setBusy(true);
    try {
      const r = await publishSnapshot();
      setAt(r.generatedAt);
      toast.success(`Website updated · ${r.sizes.public_teams ?? 0} teams, ${r.counts?.finalists ?? 0} finalists. Visitors see it within 5 minutes.`);
    } catch (e: any) {
      toast.error(`Update failed: ${e.message}`);
    } finally { setBusy(false); }
  };

  return (
    <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-primary/30 bg-card p-4 mb-4">
      <div>
        <p className="font-semibold">Public website copy</p>
        <p className="text-sm text-muted-foreground">
          Visitors see saved data, not live data. Press after releasing finalists, winners or editing teams/content.
          {at && <> Last updated {new Date(at).toLocaleString()}.</>}
        </p>
      </div>
      <Button onClick={run} disabled={busy}>
        <RefreshCw className={`h-4 w-4 mr-2 ${busy ? "animate-spin" : ""}`} />
        {busy ? "Updating…" : "Update website now"}
      </Button>
    </div>
  );
}
