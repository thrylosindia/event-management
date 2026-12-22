import { snapshotRows, snapshotCounts } from "@/lib/snapshot";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";

export type FeatureFlag = { key: string; enabled: boolean; label: string | null };

export const useFeatureFlags = () => {
  const q = useQuery({
    queryKey: ["feature_flags"],
    queryFn: () => snapshotRows<FeatureFlag>("feature_flags", async () => {
      const { data, error } = await supabase.from("feature_flags" as any).select("key, enabled, label").order("key");
      if (error) throw error;
      return (data as unknown as FeatureFlag[]) || [];
    }),
    staleTime: 5 * 60_000,
  });
  const map = new Map((q.data || []).map((f) => [f.key, f.enabled]));
  // Default to visible when the flag is missing so nothing disappears unexpectedly.
  const isOn = (key: string) => map.get(key) ?? true;
  return { ...q, flags: q.data || [], isOn };
};

export const useInvalidateFlags = () => {
  const qc = useQueryClient();
  return () => qc.invalidateQueries({ queryKey: ["feature_flags"] });
};
