import ResilientImage from "@/components/ResilientImage";
import { snapshotRows, snapshotCounts } from "@/lib/snapshot";
import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { motion } from "framer-motion";
import { useEffect, useState } from "react";
import ScrollReveal from "./ScrollReveal";

const Sponsors = () => {
  const { data: sponsors } = useQuery({
    queryKey: ["sponsors"],
    queryFn: () => snapshotRows<any>("sponsors", async () => {
      const { data, error } = await supabase.from("sponsors").select("*").order("display_order");
      if (error) throw error;
      return data || [];
    }),
    staleTime: Infinity,
  });

  const [animationDuration, setAnimationDuration] = useState(30);

  useEffect(() => {
    if (sponsors?.length) {
      setAnimationDuration(Math.max(18, sponsors.length * 4.5));
    }
  }, [sponsors]);

  if (!sponsors || sponsors.length === 0) return null;

  const repeated = [...sponsors, ...sponsors, ...sponsors, ...sponsors];

  // Ensures domains like "thrylos.in" open externally
  // instead of being treated as a relative URL.
  const getSponsorUrl = (url: string | null) => {
    if (!url) return "#";

    const trimmedUrl = url.trim();

    if (!trimmedUrl) return "#";

    // Already has a valid protocol
    if (/^https?:\/\//i.test(trimmedUrl)) {
      return trimmedUrl;
    }

    // Handle protocol-relative URLs
    if (trimmedUrl.startsWith("//")) {
      return `https:${trimmedUrl}`;
    }

    // Convert "thrylos.in" → "https://thrylos.in"
    return `https://${trimmedUrl}`;
  };

  return (
    <section className="relative overflow-hidden py-14 sm:py-20">
      <div className="container relative z-10 mx-auto px-4">
        <ScrollReveal>
          <div className="mb-10 text-center sm:mb-14">
            <p className="mb-3 text-xs font-semibold uppercase tracking-[0.28em] text-accent sm:text-sm">Partners</p>

            <h2 className="glow-text-accent mb-5 text-4xl font-bold sm:text-5xl md:text-6xl">Our Sponsors</h2>

            <div className="mx-auto h-1 w-20 rounded-full bg-gradient-to-r from-accent to-primary" />
          </div>
        </ScrollReveal>
      </div>

      <div className="relative overflow-hidden">
        {/* Soft edge fades */}
        <div
          className="pointer-events-none absolute inset-y-0 left-0 z-10 w-24 bg-gradient-to-r from-background via-background/70 to-transparent sm:w-36"
          aria-hidden="true"
        />

        <div
          className="pointer-events-none absolute inset-y-0 right-0 z-10 w-24 bg-gradient-to-l from-background via-background/70 to-transparent sm:w-36"
          aria-hidden="true"
        />

        {/* Logo marquee */}
        <div
          className="flex w-max items-center animate-sponsor-scroll"
          style={{ animationDuration: `${animationDuration}s` }}
        >
          {repeated.map((sponsor, index) => {
            const sponsorUrl = getSponsorUrl(sponsor.website_url);

            return (
              <a
                key={`${sponsor.id}-${index}`}
                href={sponsorUrl}
                target="_blank"
                rel="noopener noreferrer"
                aria-label={`Visit ${sponsor.name} website`}
                className="group relative mx-8 flex flex-shrink-0 items-center justify-center outline-none sm:mx-10 md:mx-12"
              >
                <ResilientImage
                  src={sponsor.logo_url}
                  alt={sponsor.name}
                  loading="lazy"
                  draggable={false}
                  className="
                    relative z-0
                    max-h-[76px]
                    max-w-[190px]
                    object-contain
                    opacity-75
                    grayscale
                    transition-[filter,opacity]
                    duration-500
                    group-hover:grayscale-0
                    group-hover:opacity-100
                    sm:max-h-[86px]
                    sm:max-w-[215px]
                  "
                />
              </a>
            );
          })}
        </div>
      </div>
    </section>
  );
};

export default Sponsors;
