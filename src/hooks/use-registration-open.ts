import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";

export type RegistrationState = {
  open: boolean;
  closedMessage: string;
};

const FALLBACK: RegistrationState = {
  open: true,
  closedMessage: "Registrations are currently closed.",
};

/**
 * Reads the coordinator-controlled registration switch. If the setting can't
 * be read for any reason we fail open so a transient backend hiccup never
 * blocks genuine sign-ups.
 */
export function useRegistrationOpen() {
  const query = useQuery({
    queryKey: ["site_settings", "registration"],
    queryFn: async (): Promise<RegistrationState> => {
      const { data, error } = await supabase
        .from("site_settings" as any)
        .select("value")
        .eq("key", "registration")
        .maybeSingle();
      if (error || !data) return FALLBACK;
      const v = (data as any).value || {};
      return {
        open: v.open !== false,
        closedMessage: v.closed_message || FALLBACK.closedMessage,
      };
    },
    // No polling: read once per visit and serve from cache. The Register page
    // re-validates on mount, so a closed registration is still enforced.
    staleTime: 60_000,
  });

  return {
    ...(query.data ?? FALLBACK),
    isLoading: query.isLoading,
    refetch: query.refetch,
  };
}
