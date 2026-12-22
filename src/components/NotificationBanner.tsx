import { useEffect, useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Bell, ChevronRight } from "lucide-react";

const NotificationBanner = () => {
  const [items, setItems] = useState<any[]>([]);
  const [activeIndex, setActiveIndex] = useState(0);

  useEffect(() => {
    const fetchNotifications = async () => {
      const { data } = await supabase
        .from("site_notifications" as any)
        .select("*")
        .order("created_at", { ascending: false });

      if (data) setItems(data);
    };

    fetchNotifications();
  }, []);

  useEffect(() => {
    if (items.length <= 1) return;
    const interval = window.setInterval(() => {
      setActiveIndex((prev) => (prev + 1) % items.length);
    }, 4200);

    return () => window.clearInterval(interval);
  }, [items.length]);

  if (items.length === 0) return null;

  const active = items[activeIndex];

  return (
    <div className="sticky top-0 z-40 border-b border-primary/20 bg-background/80 backdrop-blur-xl">
      <div className="container mx-auto px-4 py-3">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-start gap-3 min-w-0">
            <div className="mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-full border border-primary/30 bg-primary/10 text-primary">
              <Bell className="h-4 w-4" />
            </div>
            <div className="min-w-0">
              <p className="text-[10px] uppercase tracking-[0.25em] text-primary">Live Update</p>
              <AnimatePresence mode="wait">
                <motion.div
                  key={active.id}
                  initial={{ opacity: 0, y: 8 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -8 }}
                  transition={{ duration: 0.25 }}
                  className="min-w-0"
                >
                  <p className="truncate text-sm font-semibold text-foreground sm:text-base">{active.title}</p>
                  <p className="line-clamp-2 text-xs text-muted-foreground sm:text-sm">{active.message}</p>
                </motion.div>
              </AnimatePresence>
            </div>
          </div>

          {active.cta_url && active.cta_label ? (
            <Button
              variant="outline"
              size="sm"
              className="shrink-0 border-primary/30 bg-card/50"
              onClick={() => window.open(active.cta_url, active.cta_url.startsWith("/") ? "_self" : "_blank")}
            >
              {active.cta_label}
              <ChevronRight className="ml-1 h-4 w-4" />
            </Button>
          ) : null}
        </div>
      </div>
    </div>
  );
};

export default NotificationBanner;
