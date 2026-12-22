import { ReactNode, useEffect } from "react";
import { AnimatePresence, motion } from "framer-motion";

/**
 * Every /broadcast/* page renders inside this shell.
 *
 * OBS Browser Sources composite on top of live camera video, so the page
 * background MUST be fully transparent. We force that on <html>/<body> while
 * the graphic is mounted and restore it on unmount (so navigating back into
 * the normal site does not leave a transparent page behind).
 */
export const TransparentStage = ({ children }: { children: ReactNode }) => {
  useEffect(() => {
    const html = document.documentElement;
    const body = document.body;
    const prev = { html: html.style.background, body: body.style.background, overflow: body.style.overflow };
    html.style.background = "transparent";
    body.style.background = "transparent";
    body.style.overflow = "hidden";
    return () => {
      html.style.background = prev.html;
      body.style.background = prev.body;
      body.style.overflow = prev.overflow;
    };
  }, []);

  return (
    <div className="fixed inset-0 overflow-hidden bg-transparent text-foreground select-none pointer-events-none">
      {children}
    </div>
  );
};

/** Standard slide/fade in-out used by every on-air element. */
export const GfxIn = ({
  show,
  children,
  from = "left",
  className = "",
}: {
  show: boolean;
  children: ReactNode;
  from?: "left" | "right" | "bottom" | "top" | "scale";
  className?: string;
}) => {
  const offsets: Record<string, any> = {
    left: { x: -90, opacity: 0 },
    right: { x: 90, opacity: 0 },
    bottom: { y: 70, opacity: 0 },
    top: { y: -70, opacity: 0 },
    scale: { scale: 0.9, opacity: 0 },
  };
  return (
    <AnimatePresence>
      {show && (
        <motion.div
          className={className}
          initial={offsets[from]}
          animate={{ x: 0, y: 0, scale: 1, opacity: 1 }}
          exit={offsets[from]}
          transition={{ type: "spring", stiffness: 210, damping: 26, mass: 0.7 }}
        >
          {children}
        </motion.div>
      )}
    </AnimatePresence>
  );
};

/** Brand accent bar used across the graphics package. */
export const AccentBar = ({ className = "" }: { className?: string }) => (
  <span
    className={`block rounded-full ${className}`}
    style={{
      background: "linear-gradient(180deg, hsl(var(--primary)), hsl(var(--primary) / 0.25))",
      boxShadow: "0 0 22px -2px hsl(var(--primary))",
    }}
  />
);

export const glassPanel =
  "backdrop-blur-xl border border-primary/25 shadow-[0_24px_80px_-30px_rgba(0,0,0,0.95)]";

export const panelStyle: React.CSSProperties = {
  background: "linear-gradient(120deg, hsl(var(--background) / 0.92), hsl(var(--background) / 0.72))",
};
