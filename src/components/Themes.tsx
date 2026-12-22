import { snapshotRows, snapshotCounts } from "@/lib/snapshot";
import { useState, useMemo, useEffect, useRef } from "react";
import {
  Landmark,
  Volleyball,
  ShieldCheck,
  Leaf,
  GraduationCap,
  Lightbulb,
  X,
  Download,
  ArrowUpRight,
} from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { useQuery } from "@tanstack/react-query";
import { motion, AnimatePresence, useReducedMotion, type Variants } from "framer-motion";
import { jsPDF } from "jspdf";
import ScrollReveal from "./ScrollReveal";
import { imageSrcCandidates } from "@/lib/file-link";
import { useFileMedia } from "@/hooks/use-file-media";
import aarambhathonLogo from "@/assets/aarambhathon-logo.png";

const COLOR_MAP: Record<string, string> = { primary: "#4EB8FF", secondary: "#F472B6", accent: "#8B5CF6" };

/**
 * Default icon set — each icon is chosen to actually represent its theme
 * (previous set mixed in mismatched icons like a tram for "Tourism" and a
 * heart for "Nature & Society"). These are the fallback used whenever a
 * theme has no uploaded icon_url; the moment a real image/GIF is uploaded
 * for a track, that media takes over as the card's visual automatically.
 */
const defaultThemes = [
  {
    icon: Landmark,
    title: "Tourism & Heritage",
    description: "• Preserve culture\n• Improve experiences\n• Sustainable routes",
    color: "primary",
  },
  {
    icon: Volleyball,
    title: "Sports & Fitness",
    description: "• Improve access\n• Social fitness\n• Data coaching",
    color: "secondary",
  },
  {
    icon: ShieldCheck,
    title: "Cybersecurity & Blockchain",
    description: "• Secure identity\n• Transparent records\n• Decentralized apps",
    color: "accent",
  },
  {
    icon: Leaf,
    title: "Nature & Society",
    description: "• Restore habitats\n• Community projects\n• Education",
    color: "primary",
  },
  {
    icon: GraduationCap,
    title: "Education",
    description: "• Scalable learning\n• Skill pathways\n• Mentorship",
    color: "secondary",
  },
  {
    icon: Lightbulb,
    title: "Open Innovation",
    description: "• Rapid prototyping\n• Interdisciplinary\n• Surprise us!",
    color: "accent",
  },
];

const cardVariants: Variants = {
  hidden: { opacity: 0, y: 40, scale: 0.94 },
  show: { opacity: 1, y: 0, scale: 1, transition: { type: "spring", stiffness: 220, damping: 24 } },
};

const cardVariantsReduced: Variants = {
  hidden: { opacity: 0 },
  show: { opacity: 1, transition: { duration: 0.3 } },
};

const pad2 = (n: number) => String(n + 1).padStart(2, "0");
// Check the full URL — proxied/Telegram links carry the filename in ?n=, not the path.
const isGif = (url?: string | null) => !!url && /\.gif($|[?&#])/i.test(url);

type StructuredProblemStatement = { title: string; description: string; expectedDirection: string };
const getProblemStatements = (raw?: string | null, fallbackDescription = ""): StructuredProblemStatement[] => {
  if (raw) {
    try {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed)) {
        const items = parsed
          .filter((item) => item && typeof item === "object")
          .map((item: any) => ({
            title: String(item.title ?? "").trim(),
            description: String(item.description ?? "").trim(),
            expectedDirection: String(item.expectedDirection ?? item.expected_direction ?? "").trim(),
          }))
          .filter((item) => item.title || item.description || item.expectedDirection);
        if (items.length) return items.slice(0, 3);
      }
    } catch {
      /* Older themes store plain newline-separated statements. */
    }
    const legacy = raw
      .split(/\r?\n/)
      .map((line) => line.trim())
      .filter(Boolean)
      .slice(0, 3);
    if (legacy.length)
      return legacy.map((line, i) => ({
        title: `Problem Statement ${i + 1}`,
        description: line,
        expectedDirection: "",
      }));
  }
  return fallbackDescription
    .split(/\r?\n|\|\||;;|;/)
    .map((line) => line.replace(/^\s*•\s*/, "").trim())
    .filter(Boolean)
    .slice(0, 3)
    .map((line, i) => ({ title: `Problem Statement ${i + 1}`, description: line, expectedDirection: "" }));
};

/**
 * Unified visual badge used for both the grid card and the modal.
 * Renders the uploaded icon/GIF when available (GIFs animate natively via
 * <img>), otherwise falls back to the matching Lucide icon — same glow,
 * same ring treatment, same size logic either way, so cards never look
 * inconsistent depending on which tracks have art and which don't.
 */
const ThemeVisual = ({
  iconUrls,
  imgUrls,
  gif,
  Icon,
  hex,
  title,
  size = "card",
  spin = true,
  cover = false,
}: {
  /** Media candidates, best first — same-origin proxy, then direct backend. */
  iconUrls: string[];
  /** Original-filename candidates used for the <img> retry of real GIFs. */
  imgUrls?: string[];
  gif?: boolean;
  Icon: React.ComponentType<{ className?: string; style?: React.CSSProperties }>;
  hex: string;
  title: string;
  size?: "card" | "modal";
  spin?: boolean;
  /** Fill the entire parent (absolute inset-0) as card art instead of the badge box. */
  cover?: boolean;
}) => {
  const prefersReducedMotion = useReducedMotion();
  const box = size === "modal" ? "h-24 w-24 sm:h-28 sm:w-28" : "h-16 w-16 sm:h-20 sm:w-20";
  const showSpin = spin && !prefersReducedMotion;
  // Proxied URLs lose the .gif suffix, so callers pass the flag explicitly.
  const showGifBadge = gif ?? isGif(iconUrls[0]);

  /**
   * Ordered attempt sequence. The published host doesn't honor the
   * /api/file rewrite (it serves the SPA's HTML instead), so every proxied
   * source has a direct-backend fallback behind it. Telegram "GIFs" are
   * MP4 bytes → video first; if every video source fails we retry as <img>
   * with the original filename in case a real GIF image was uploaded.
   */
  const sequence = useMemo(() => {
    const vids = iconUrls.map((u) => ({ u, kind: "video" as const }));
    const imgs = (imgUrls && imgUrls.length ? imgUrls : iconUrls).map((u) => ({ u, kind: "img" as const }));
    return showGifBadge ? [...vids, ...imgs] : imgs;
  }, [iconUrls, imgUrls, showGifBadge]);

  const [stage, setStage] = useState(0);
  const seqKey = sequence.map((s) => s.u).join("|");
  useEffect(() => setStage(0), [seqKey]);
  const hasMedia = sequence.length > 0 && stage < sequence.length;
  const current = hasMedia ? sequence[stage] : null;
  const media = useFileMedia(current?.u);

  // Full-card art mode — media covers the whole card, no badge box or labels.
  if (cover) {
    return (
      <div className="pointer-events-none absolute inset-0">
        {hasMedia && current && media?.url ? (
          media.type.startsWith("video/") || current.kind === "video" ? (
            <video
              key={current.u}
              src={media.url}
              aria-label={title}
              autoPlay
              muted
              loop
              playsInline
              preload="auto"
              onError={() => setStage((s) => s + 1)}
              className="h-full w-full object-cover"
            />
          ) : (
            <img
              key={current.u}
              src={media.url}
              alt={title}
              loading="lazy"
              onError={() => setStage((s) => s + 1)}
              className="h-full w-full object-cover"
            />
          )
        ) : (
          <div className="flex h-full w-full items-center justify-center" style={{ background: `${hex}14` }}>
            <Icon className="h-14 w-14" style={{ color: hex, filter: `drop-shadow(0 0 10px ${hex}aa)` }} />
          </div>
        )}
      </div>
    );
  }

  return (
    <div className={`relative ${box} shrink-0`}>
      {/* slow rotating ring behind the badge — same accent family as the theme, never a distraction */}
      {showSpin && (
        <div
          className="pointer-events-none absolute -inset-1.5 rounded-2xl opacity-70 [mask-image:radial-gradient(closest-side,black,transparent)]"
          aria-hidden="true"
        >
          <motion.div
            className="h-full w-full"
            animate={{ rotate: 360 }}
            transition={{ duration: 6, repeat: Infinity, ease: "linear" }}
            style={{
              background: `conic-gradient(from 0deg, ${hex}00, ${hex}aa, ${hex}00 60%)`,
              borderRadius: "inherit",
            }}
          />
        </div>
      )}

      <div
        className="relative flex h-full w-full items-center justify-center overflow-hidden rounded-2xl border"
        style={{
          borderColor: `${hex}55`,
          background: hasMedia ? "rgba(10,10,20,0.4)" : `${hex}1f`,
          boxShadow: `0 0 24px ${hex}40, inset 0 0 12px ${hex}22`,
        }}
      >
        {hasMedia && current && media?.url ? (
          media.type.startsWith("video/") || current.kind === "video" ? (
            /* Telegram stores "GIFs" as MP4 video — <img> can't decode them. */
            <video
              key={current.u}
              src={media.url}
              aria-label={title}
              autoPlay
              muted
              loop
              playsInline
              preload="auto"
              onError={() => setStage((s) => s + 1)}
              className="h-full w-full object-cover"
            />
          ) : (
            <img
              key={current.u}
              src={media.url}
              alt={title}
              loading="lazy"
              onError={() => setStage((s) => s + 1)}
              className="h-full w-full object-cover"
            />
          )
        ) : (
          <motion.div
            whileHover={prefersReducedMotion ? undefined : { rotate: [0, -6, 6, 0], scale: 1.08 }}
            transition={{ duration: 0.6 }}
            className="flex h-full w-full items-center justify-center"
          >
            <Icon
              className={size === "modal" ? "h-11 w-11 sm:h-12 sm:w-12" : "h-8 w-8 sm:h-10 sm:w-10"}
              style={{ color: hex, filter: `drop-shadow(0 0 8px ${hex}aa)` }}
            />
          </motion.div>
        )}
      </div>
    </div>
  );
};

const loadLogoDataUrl = (src: string): Promise<string | null> =>
  new Promise((resolve) => {
    const image = new Image();
    image.onload = () => {
      try {
        const canvas = document.createElement("canvas");
        canvas.width = image.naturalWidth || image.width;
        canvas.height = image.naturalHeight || image.height;
        const context = canvas.getContext("2d");
        if (!context) return resolve(null);
        context.drawImage(image, 0, 0);
        resolve(canvas.toDataURL("image/png"));
      } catch {
        resolve(null);
      }
    };
    image.onerror = () => resolve(null);
    image.src = src;
  });

const Themes = () => {
  const { data: themesFromDb } = useQuery({
    queryKey: ["hackathon_themes"],
    queryFn: () => snapshotRows<any>("hackathon_themes", async () => {
      const { data, error } = await supabase
        .from("hackathon_themes")
        .select("*")
        .order("display_order", { ascending: true });
      if (error) throw error;
      return data || [];
    }),
    staleTime: 5 * 60_000, // themes are static content — fetch once, serve from cache
  });

  const themes = useMemo(() => {
    if (themesFromDb && themesFromDb.length > 0) {
      return themesFromDb.map((t: any, idx: number) => {
        // Telegram-hosted icon art goes through the same-origin proxy so it
        // renders even on networks that block the backend host.
        const rawIcon = t.icon_url && t.icon_url !== "default" ? t.icon_url : null;
        const gif = isGif(rawIcon);
        // Candidates: same-origin proxy first, direct backend URL second —
        // the published host doesn't honor the /api/file rewrite, so the
        // direct URL is what saves rendering there.
        const originalUrls = imageSrcCandidates(rawIcon);
        // Telegram "GIFs" are MP4 bytes; ask for a .mp4 filename so the
        // function serves video/mp4 (nosniff blocks image/gif-labelled video).
        const videoUrls = gif ? originalUrls.map((u) => u.replace(/([?&]n=)[^&]*/, "$1theme.mp4")) : originalUrls;
        return {
          icon: defaultThemes[idx % defaultThemes.length].icon,
          iconUrls: gif ? videoUrls : originalUrls,
          iconImgUrls: originalUrls,
          iconIsGif: gif,
          title: t.title ?? defaultThemes[idx % defaultThemes.length].title,
          description: t.description ?? defaultThemes[idx % defaultThemes.length].description,
          problem_statement: t.problem_statement || null,
          color: defaultThemes[idx % defaultThemes.length].color,
        };
      });
    }
    return defaultThemes.map((t) => ({
      ...t,
      problem_statement: null,
      iconUrls: [] as string[],
      iconImgUrls: [] as string[],
      iconIsGif: false,
    }));
  }, [themesFromDb]);

  const [activeIndex, setActiveIndex] = useState<number | null>(null);

  const prefersReducedMotion = useReducedMotion();
  const closeBtnRef = useRef<HTMLButtonElement>(null);

  // Escape-to-close + focus the close button when the modal opens
  useEffect(() => {
    if (activeIndex === null) return;
    closeBtnRef.current?.focus();
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setActiveIndex(null);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [activeIndex]);

  const downloadThemePDF = async (theme: any) => {
    const hex = COLOR_MAP[theme.color] ?? COLOR_MAP.primary;
    const rgb = hex
      .replace("#", "")
      .match(/.{2}/g)!
      .map((h) => parseInt(h, 16)) as [number, number, number];
    const statements = getProblemStatements(theme.problem_statement, theme.description);
    const doc = new jsPDF({ unit: "pt", format: "a4", compress: true });
    const logoData = await loadLogoDataUrl(aarambhathonLogo);
    const W = doc.internal.pageSize.getWidth();
    const H = doc.internal.pageSize.getHeight();
    const margin = 42;
    const contentW = W - margin * 2;
    const bg: [number, number, number] = [7, 9, 14];
    const panel: [number, number, number] = [15, 19, 27];
    const panelAlt: [number, number, number] = [19, 24, 33];
    const ink: [number, number, number] = [242, 247, 255];
    const muted: [number, number, number] = [166, 178, 196];
    const softLine: [number, number, number] = [42, 54, 70];
    let y = 0;

    const drawPageBase = (first = false) => {
      // Full-bleed dark canvas with a crisp event-colour accent.
      doc.setFillColor(...bg);
      doc.rect(0, 0, W, H, "F");
      doc.setFillColor(...rgb);
      doc.rect(0, 0, W, 5, "F");
      doc.setFillColor(...panel);
      doc.rect(0, 5, W, first ? 150 : 76, "F");
      doc.setFillColor(...rgb);
      doc.rect(margin, first ? 145 : 71, 66, 2, "F");
      if (first) {
        if (logoData) {
          try {
            doc.addImage(logoData, "PNG", W - margin - 66, 24, 58, 66, undefined, "FAST");
          } catch {
            /* keep the PDF usable if an image decoder rejects the logo */
          }
        }
        doc.setTextColor(...rgb);
        doc.setFont("helvetica", "bold");
        doc.setFontSize(9);
        doc.text("AARAMBHATHON 2.0  / PROBLEM STATEMENTS", margin, 31);
        doc.setTextColor(...ink);
        doc.setFontSize(23);
        const titleLines = doc.splitTextToSize(String(theme.title || "Hackathon Theme"), contentW - 78);
        doc.text(titleLines.slice(0, 2), margin, 66);
        doc.setTextColor(...muted);
        doc.setFont("helvetica", "normal");
        doc.setFontSize(9);
        doc.text("K.R. Mangalam University  |  November 2026", margin, 119);
        doc.setTextColor(117, 139, 160);
        doc.setFontSize(7.5);
        doc.text("BUILD • INNOVATE • PRESENT", margin, 137);
        y = 178;
      } else {
        if (logoData) {
          try {
            doc.addImage(logoData, "PNG", W - margin - 31, 14, 27, 31, undefined, "FAST");
          } catch {
            /* optional logo */
          }
        }
        doc.setTextColor(...ink);
        doc.setFont("helvetica", "bold");
        doc.setFontSize(10);
        doc.text(String(theme.title || "Theme"), margin, 31);
        doc.setTextColor(...muted);
        doc.setFont("helvetica", "normal");
        doc.setFontSize(7.5);
        doc.text("AARAMBHATHON 2.0  |  PROBLEM STATEMENTS", margin, 47);
        y = 96;
      }
    };
    const ensureSpace = (height: number) => {
      if (y + height > H - 62) {
        doc.addPage();
        drawPageBase(false);
      }
    };

    drawPageBase(true);
    doc.setTextColor(...rgb);
    doc.setFont("helvetica", "bold");
    doc.setFontSize(8);
    doc.text("THEME OVERVIEW", margin, y);
    y += 15;
    doc.setFont("helvetica", "normal");
    doc.setFontSize(10);
    const overview = doc.splitTextToSize(
      String(theme.description || "Build practical, creative solutions for this theme."),
      contentW - 28,
    );
    const overviewH = overview.length * 14 + 24;
    ensureSpace(overviewH);
    doc.setFillColor(...panel);
    doc.setDrawColor(...softLine);
    doc.setLineWidth(0.7);
    doc.roundedRect(margin, y - 4, contentW, overviewH, 8, 8, "FD");
    doc.setFillColor(...rgb);
    doc.roundedRect(margin, y - 4, 3, overviewH, 1.5, 1.5, "F");
    doc.setTextColor(...ink);
    doc.text(overview, margin + 14, y + 11);
    y += overviewH + 22;

    statements.forEach((stmt, i) => {
      const titleLines = doc.splitTextToSize(
        stmt.title || `Problem Statement ${String(i + 1).padStart(2, "0")}`,
        contentW - 64,
      );
      const descLines = stmt.description ? doc.splitTextToSize(stmt.description, contentW - 30) : [];
      const directionLines = stmt.expectedDirection ? doc.splitTextToSize(stmt.expectedDirection, contentW - 30) : [];
      const cardH =
        52 +
        titleLines.length * 15 +
        (descLines.length ? 12 + descLines.length * 13 : 0) +
        (directionLines.length ? 15 + directionLines.length * 13 : 0);
      ensureSpace(cardH + 13);
      doc.setFillColor(...panelAlt);
      doc.setDrawColor(...softLine);
      doc.setLineWidth(0.8);
      doc.roundedRect(margin, y, contentW, cardH, 9, 9, "FD");
      doc.setFillColor(...rgb);
      doc.roundedRect(margin, y, 4, cardH, 2, 2, "F");
      doc.setFillColor(...rgb);
      doc.circle(margin + 25, y + 24, 11, "F");
      doc.setTextColor(5, 10, 16);
      doc.setFont("helvetica", "bold");
      doc.setFontSize(8.5);
      doc.text(String(i + 1).padStart(2, "0"), margin + 25, y + 27, { align: "center" });
      doc.setTextColor(...ink);
      doc.setFont("helvetica", "bold");
      doc.setFontSize(12);
      doc.text(titleLines, margin + 45, y + 28);
      let cy = y + 40 + titleLines.length * 15;
      if (descLines.length) {
        doc.setTextColor(...rgb);
        doc.setFont("helvetica", "bold");
        doc.setFontSize(7.5);
        doc.text("DESCRIPTION", margin + 14, cy);
        cy += 11;
        doc.setTextColor(...ink);
        doc.setFont("helvetica", "normal");
        doc.setFontSize(9);
        doc.text(descLines, margin + 14, cy);
        cy += descLines.length * 13 + 8;
      }
      if (directionLines.length) {
        doc.setTextColor(...rgb);
        doc.setFont("helvetica", "bold");
        doc.setFontSize(7.5);
        doc.text("EXPECTED DIRECTION", margin + 14, cy);
        cy += 11;
        doc.setTextColor(...ink);
        doc.setFont("helvetica", "normal");
        doc.setFontSize(9);
        doc.text(directionLines, margin + 14, cy);
      }
      y += cardH + 13;
    });

    const pages = doc.getNumberOfPages();
    for (let page = 1; page <= pages; page++) {
      doc.setPage(page);
      doc.setDrawColor(...softLine);
      doc.setLineWidth(0.6);
      doc.line(margin, H - 43, W - margin, H - 43);
      doc.setTextColor(...muted);
      doc.setFont("helvetica", "normal");
      doc.setFontSize(8);
      doc.text("aarambhathon.in  |  AARAMBHATHON 2.0", margin, H - 26);
      doc.setTextColor(...rgb);
      doc.text(`PAGE ${page} / ${pages}`, W - margin, H - 26, { align: "right" });
    }
    doc.save(`${String(theme.title || "Theme").replace(/[^a-z0-9]+/gi, "_")}_Problem_Statements.pdf`);
  };

  const activeVariants = prefersReducedMotion ? cardVariantsReduced : cardVariants;

  return (
    <section id="themes" className="relative overflow-hidden py-14 sm:py-20 md:py-28">
      {/* Signature backdrop: faint circuit-grid, evokes the tech/hackathon subject without competing with content */}
      <div className="pointer-events-none absolute inset-0 -z-10 opacity-[0.15]" aria-hidden="true">
        <svg className="h-full w-full" preserveAspectRatio="none">
          <defs>
            <pattern id="themes-grid" width="42" height="42" patternUnits="userSpaceOnUse">
              <path d="M 42 0 L 0 0 0 42" fill="none" stroke="currentColor" strokeWidth="1" className="text-border" />
            </pattern>
          </defs>
          <rect width="100%" height="100%" fill="url(#themes-grid)" />
        </svg>
      </div>

      <div className="container relative z-10 mx-auto px-4">
        <ScrollReveal>
          <div className="mb-10 sm:mb-14">
            <div className="flex items-center justify-center gap-3 mb-4">
              <span className="h-px w-8 bg-gradient-to-r from-transparent to-primary/70" />
              <span className="text-[10px] sm:text-xs font-semibold tracking-[0.25em] text-muted-foreground uppercase">
                {themes.length} Tracks · Pick Your Arena
              </span>
              <span className="h-px w-8 bg-gradient-to-l from-transparent to-primary/70" />
            </div>
            <h2 className="text-center text-3xl sm:text-4xl md:text-6xl font-bold tracking-tight glow-text-primary">
              Themes
            </h2>
            <p className="mt-3 text-center text-xs sm:text-sm text-muted-foreground max-w-md mx-auto">
              Six problem spaces, one weekend. Choose the arena that fits your build.
            </p>
          </div>
        </ScrollReveal>

        <motion.div
          className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4 sm:gap-6"
          variants={{ hidden: {}, show: { transition: { staggerChildren: 0.1 } } }}
          initial="hidden"
          whileInView="show"
          viewport={{ once: true, margin: "-80px" }}
        >
          {themes.map((theme, idx) => {
            const Icon = theme.icon;
            const hex = COLOR_MAP[theme.color] ?? COLOR_MAP.primary;
            const hasArt = theme.iconUrls.length > 0;
            return (
              <motion.article
                key={idx}
                variants={activeVariants}
                whileHover={
                  prefersReducedMotion
                    ? undefined
                    : { y: -8, transition: { type: "spring", stiffness: 300, damping: 20 } }
                }
                whileTap={{ scale: 0.98 }}
                onClick={() => setActiveIndex(idx)}
                onKeyDown={(e) => {
                  if (e.key === "Enter" || e.key === " ") {
                    e.preventDefault();
                    setActiveIndex(idx);
                  }
                }}
                role="button"
                tabIndex={0}
                aria-label={`View ${theme.title} problem statements`}
                className="group relative flex flex-col overflow-hidden rounded-2xl border bg-card/50 backdrop-blur-xl cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-offset-2 focus-visible:ring-offset-background"
                style={{
                  borderColor: `${hex}33`,
                  boxShadow: `0 8px 32px -12px ${hex}22`,
                  ["--tw-ring-color" as any]: hex,
                }}
              >
                {hasArt ? (
                  /* Media area — the uploaded image/GIF fills this band edge-to-edge */
                  <div className="relative w-full overflow-hidden bg-black aspect-video sm:aspect-[16/8]">
                    <ThemeVisual
                      iconUrls={theme.iconUrls}
                      imgUrls={theme.iconImgUrls}
                      gif={theme.iconIsGif}
                      Icon={Icon}
                      hex={hex}
                      title={theme.title}
                      cover
                    />
                    {/* Soft fade at the media's lower edge so it blends into the content card */}
                    <div
                      className="pointer-events-none absolute inset-x-0 bottom-0 h-10"
                      style={{ background: "linear-gradient(to top, hsl(var(--background) / 0.55), transparent)" }}
                    />
                    {/* Track index */}
                    <span
                      className="absolute left-3 top-3 z-10 rounded-full px-2.5 py-1 text-[10px] font-bold tracking-widest backdrop-blur-md"
                      style={{ background: "rgba(10,10,20,0.55)", color: hex, border: `1px solid ${hex}55` }}
                    >
                      {pad2(idx)}
                    </span>
                    {/* Hover sheen */}
                    <div
                      className="pointer-events-none absolute inset-0 opacity-0 transition-opacity duration-500 group-hover:opacity-100"
                      style={{ background: `radial-gradient(480px circle at 50% 0%, ${hex}22, transparent 60%)` }}
                    />
                  </div>
                ) : (
                  /* Fallback badge panel when the theme has no uploaded art */
                  <div
                    className="relative flex items-center justify-center px-5 pt-6 pb-4 sm:pt-8 sm:pb-5"
                    style={{ background: `radial-gradient(circle at 50% 30%, ${hex}18, transparent 70%)` }}
                  >
                    <ThemeVisual
                      iconUrls={theme.iconUrls}
                      imgUrls={theme.iconImgUrls}
                      gif={theme.iconIsGif}
                      Icon={Icon}
                      hex={hex}
                      title={theme.title}
                      size="card"
                    />

                    {/* Track index — meaningful here since tracks are a picked/enumerated set */}
                    <span
                      className="absolute left-3 top-3 rounded-full px-2.5 py-1 text-[10px] font-bold tracking-widest backdrop-blur-md"
                      style={{ background: "rgba(10,10,20,0.55)", color: hex, border: `1px solid ${hex}55` }}
                    >
                      {pad2(idx)}
                    </span>

                    {/* Hover sheen */}
                    <div
                      className="pointer-events-none absolute inset-0 opacity-0 transition-opacity duration-500 group-hover:opacity-100"
                      style={{ background: `radial-gradient(480px circle at 50% 0%, ${hex}22, transparent 60%)` }}
                    />
                  </div>
                )}

                {/* Content card — title & meta live here, below the media area */}
                <div
                  className="relative z-10 flex flex-1 flex-col gap-2 border-t p-4 sm:p-5"
                  style={{ borderColor: `${hex}22`, background: "hsl(var(--background) / 0.35)" }}
                >
                  <h3 className="text-sm sm:text-lg font-bold leading-snug text-foreground">{theme.title}</h3>
                  <div className="flex items-center justify-between pt-2">
                    <span className="text-[10px] sm:text-xs text-muted-foreground transition-colors group-hover:text-foreground/80">
                      Explore statements
                    </span>
                    <ArrowUpRight
                      className="h-3.5 w-3.5 shrink-0 transition-transform duration-300 group-hover:translate-x-0.5 group-hover:-translate-y-0.5"
                      style={{ color: hex }}
                    />
                  </div>
                </div>

                {/* Border glow ring on hover */}
                <div
                  className="pointer-events-none absolute inset-0 rounded-2xl opacity-0 transition-opacity duration-500 group-hover:opacity-100"
                  style={{ boxShadow: `0 0 0 1px ${hex}88, 0 16px 40px -12px ${hex}44` }}
                />
              </motion.article>
            );
          })}
        </motion.div>
      </div>

      <AnimatePresence>
        {activeIndex !== null && (
          <>
            <motion.div
              key="overlay"
              initial={{ opacity: 0 }}
              animate={{ opacity: 0.6 }}
              exit={{ opacity: 0 }}
              onClick={() => setActiveIndex(null)}
              className="fixed inset-0 z-40 bg-black"
            />
            <motion.div
              key="modal"
              role="dialog"
              aria-modal="true"
              aria-labelledby="theme-modal-title"
              initial={{ opacity: 0, y: 40 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: 24 }}
              transition={{ type: "spring", stiffness: 320, damping: 28 }}
              className="fixed inset-0 z-50 flex items-end justify-center p-0 sm:items-center sm:p-6"
            >
              <div
                className="relative w-full overflow-auto rounded-t-2xl border border-border bg-card/95 p-5 shadow-2xl backdrop-blur-lg sm:w-[min(880px,92%)] sm:rounded-2xl sm:p-7"
                style={{ maxHeight: "92vh" }}
              >
                <button
                  ref={closeBtnRef}
                  onClick={() => setActiveIndex(null)}
                  aria-label="Close"
                  className="absolute right-3 top-3 rounded-md p-2 text-muted-foreground hover:bg-muted/10 hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
                >
                  <X className="h-5 w-5" />
                </button>

                <div className="flex flex-col gap-5 sm:flex-row">
                  <ThemeVisual
                    iconUrls={themes[activeIndex].iconUrls}
                    imgUrls={themes[activeIndex].iconImgUrls}
                    gif={themes[activeIndex].iconIsGif}
                    Icon={themes[activeIndex].icon}
                    hex={COLOR_MAP[themes[activeIndex].color] ?? COLOR_MAP.primary}
                    title={themes[activeIndex].title}
                    size="modal"
                  />

                  <div className="flex-1">
                    <p
                      className="text-[10px] font-bold tracking-widest"
                      style={{ color: COLOR_MAP[themes[activeIndex].color] }}
                    >
                      TRACK {pad2(activeIndex)}
                    </p>
                    <h3 id="theme-modal-title" className="mt-1 text-xl font-bold text-foreground sm:text-2xl">
                      {themes[activeIndex].title}
                    </h3>
                    <p className="mt-1 text-xs text-muted-foreground">Problem statements</p>

                    <div className="mt-4 grid gap-2">
                      {(() => {
                        const t = themes[activeIndex];
                        const statements = getProblemStatements(t.problem_statement, t.description);
                        const hex = COLOR_MAP[t.color] ?? COLOR_MAP.primary;
                        return statements.map((pt, i) => (
                          <div
                            key={i}
                            className="rounded-xl border bg-card/30 p-4 sm:p-5"
                            style={{ borderColor: `${hex}33` }}
                          >
                            <div className="mb-3 flex items-start gap-3">
                              <div
                                className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-xs font-bold"
                                style={{ background: `${hex}18`, color: hex }}
                              >
                                {String(i + 1).padStart(2, "0")}
                              </div>
                              <h4 className="pt-1 text-sm font-semibold leading-snug text-foreground">
                                {pt.title || `Problem Statement ${i + 1}`}
                              </h4>
                            </div>
                            {pt.description && (
                              <div className="mb-3 pl-10">
                                <p className="mb-1 text-[10px] font-bold tracking-widest" style={{ color: hex }}>
                                  DESCRIPTION
                                </p>
                                <p className="whitespace-pre-line text-sm leading-relaxed text-muted-foreground">
                                  {pt.description}
                                </p>
                              </div>
                            )}
                            {pt.expectedDirection && (
                              <div
                                className="ml-10 rounded-lg border-l-2 px-3 py-2"
                                style={{ borderColor: hex, background: `${hex}0a` }}
                              >
                                <p className="mb-1 text-[10px] font-bold tracking-widest" style={{ color: hex }}>
                                  EXPECTED DIRECTION
                                </p>
                                <p className="whitespace-pre-line text-sm leading-relaxed text-foreground/85">
                                  {pt.expectedDirection}
                                </p>
                              </div>
                            )}
                          </div>
                        ));
                      })()}
                    </div>

                    <div className="mt-5 flex flex-wrap gap-2">
                      <button
                        onClick={() => downloadThemePDF(themes[activeIndex])}
                        className="inline-flex items-center gap-2 rounded-md bg-gradient-to-r from-amber-500 to-yellow-400 px-4 py-2 text-sm font-semibold text-black hover:opacity-90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400 focus-visible:ring-offset-2 focus-visible:ring-offset-background"
                      >
                        <Download className="h-4 w-4" /> Download PDF
                      </button>
                      <button
                        onClick={() => setActiveIndex(null)}
                        className="rounded-md bg-primary px-4 py-2 text-sm text-primary-foreground hover:opacity-90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2 focus-visible:ring-offset-background"
                      >
                        Close
                      </button>
                    </div>
                  </div>
                </div>
              </div>
            </motion.div>
          </>
        )}
      </AnimatePresence>
    </section>
  );
};

export default Themes;
