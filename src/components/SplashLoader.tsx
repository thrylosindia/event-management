import { useEffect, useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import coinLogo from "@/assets/aarambhathon-logo.png";

interface SplashLoaderProps {
  onComplete: () => void;
}

const SplashLoader = ({ onComplete }: SplashLoaderProps) => {
  const [progress, setProgress] = useState(0);
  const [exiting, setExiting] = useState(false);

  useEffect(() => {
    let finishTimer: number | undefined;
    let exitTimer: number | undefined;

    const interval = window.setInterval(() => {
      setProgress((previous) => {
        const next = Math.min(100, previous + Math.random() * 7 + 3);

        if (next >= 100) {
          window.clearInterval(interval);

          finishTimer = window.setTimeout(() => {
            setExiting(true);

            exitTimer = window.setTimeout(() => {
              onComplete();
            }, 650);
          }, 350);
        }

        return next;
      });
    }, 70);

    return () => {
      window.clearInterval(interval);

      if (finishTimer) {
        window.clearTimeout(finishTimer);
      }

      if (exitTimer) {
        window.clearTimeout(exitTimer);
      }
    };
  }, [onComplete]);

  return (
    <AnimatePresence mode="wait">
      {!exiting && (
        <motion.div
          className="fixed inset-0 z-[9999] flex min-h-screen items-center justify-center overflow-hidden bg-background px-5"
          initial={{ opacity: 1 }}
          exit={{
            opacity: 0,
            scale: 1.025,
            filter: "blur(4px)",
          }}
          transition={{
            duration: 0.65,
            ease: [0.22, 1, 0.36, 1],
          }}
        >
          {/* =========================================================
              CLEAN ATMOSPHERIC BACKGROUND
              ========================================================= */}

          <div className="pointer-events-none absolute inset-0 overflow-hidden">
            <motion.div
              className="absolute left-1/2 top-1/2 h-[420px] w-[420px] -translate-x-1/2 -translate-y-1/2 rounded-full"
              style={{
                background:
                  "radial-gradient(circle, hsl(var(--primary) / 0.14) 0%, hsl(var(--primary) / 0.055) 34%, transparent 70%)",
                filter: "blur(35px)",
              }}
              animate={{
                scale: [1, 1.08, 1],
                opacity: [0.7, 1, 0.7],
              }}
              transition={{
                duration: 4.5,
                repeat: Infinity,
                ease: "easeInOut",
              }}
            />

            <motion.div
              className="absolute left-1/2 top-1/2 h-[250px] w-[250px] -translate-x-1/2 -translate-y-1/2 rounded-full"
              style={{
                background: "radial-gradient(circle, hsl(var(--accent) / 0.08), transparent 68%)",
                filter: "blur(28px)",
              }}
              animate={{
                scale: [1.05, 0.92, 1.05],
                opacity: [0.5, 0.8, 0.5],
              }}
              transition={{
                duration: 5,
                repeat: Infinity,
                ease: "easeInOut",
              }}
            />

            <div
              className="absolute inset-0"
              style={{
                background:
                  "radial-gradient(circle at center, transparent 28%, hsl(var(--background) / 0.18) 68%, hsl(var(--background) / 0.72) 100%)",
              }}
            />
          </div>

          {/* =========================================================
              MAIN CONTENT
              ========================================================= */}

          <div className="relative z-10 flex w-full max-w-md flex-col items-center">
            {/* =======================================================
                LOGO SYSTEM
                ======================================================= */}

            <motion.div
              className="relative flex h-44 w-44 items-center justify-center sm:h-52 sm:w-52"
              initial={{
                opacity: 0,
                scale: 0.72,
              }}
              animate={{
                opacity: 1,
                scale: 1,
              }}
              transition={{
                duration: 1,
                ease: [0.16, 1, 0.3, 1],
              }}
            >
              {/* Soft outer glow */}
              <motion.div
                className="pointer-events-none absolute inset-[-28px] rounded-full"
                style={{
                  background: "radial-gradient(circle, hsl(var(--primary) / 0.13), transparent 67%)",
                  filter: "blur(12px)",
                }}
                animate={{
                  scale: [0.92, 1.08, 0.92],
                  opacity: [0.5, 0.9, 0.5],
                }}
                transition={{
                  duration: 3.8,
                  repeat: Infinity,
                  ease: "easeInOut",
                }}
              />

              {/* Outer rotating ring */}
              <motion.div
                className="pointer-events-none absolute inset-[-12px] rounded-full border border-primary/20"
                animate={{
                  rotate: 360,
                }}
                transition={{
                  duration: 12,
                  repeat: Infinity,
                  ease: "linear",
                }}
              />

              {/* Inner accent ring */}
              <motion.div
                className="pointer-events-none absolute inset-[-5px] rounded-full border border-accent/25"
                animate={{
                  rotate: -360,
                }}
                transition={{
                  duration: 8,
                  repeat: Infinity,
                  ease: "linear",
                }}
              />

              {/* Circular light sweep */}
              <motion.div
                className="pointer-events-none absolute inset-[-1px] rounded-full"
                style={{
                  background:
                    "conic-gradient(from 0deg, transparent 0deg, hsl(var(--primary) / 0.45) 65deg, transparent 120deg, transparent 360deg)",
                  WebkitMask: "radial-gradient(farthest-side, transparent calc(100% - 1px), #000 calc(100% - 1px))",
                  mask: "radial-gradient(farthest-side, transparent calc(100% - 1px), #000 calc(100% - 1px))",
                }}
                animate={{
                  rotate: 360,
                }}
                transition={{
                  duration: 4.5,
                  repeat: Infinity,
                  ease: "linear",
                }}
              />

              {/* =====================================================
                  CIRCULAR LOGO PLACEHOLDER
                  ===================================================== */}

              <motion.div
                className="relative flex h-full w-full items-center justify-center overflow-hidden rounded-full"
                style={{
                  background:
                    "radial-gradient(circle at 50% 42%, hsl(var(--card) / 0.98) 0%, hsl(var(--background) / 0.98) 72%, hsl(var(--background)) 100%)",
                  boxShadow:
                    "0 0 0 1px hsl(var(--primary) / 0.25), 0 0 34px hsl(var(--primary) / 0.18), inset 0 0 28px hsl(var(--primary) / 0.055)",
                }}
                animate={{
                  boxShadow: [
                    "0 0 0 1px hsl(var(--primary) / 0.22), 0 0 28px hsl(var(--primary) / 0.13), inset 0 0 24px hsl(var(--primary) / 0.045)",
                    "0 0 0 1px hsl(var(--primary) / 0.34), 0 0 42px hsl(var(--primary) / 0.22), inset 0 0 30px hsl(var(--primary) / 0.07)",
                    "0 0 0 1px hsl(var(--primary) / 0.22), 0 0 28px hsl(var(--primary) / 0.13), inset 0 0 24px hsl(var(--primary) / 0.045)",
                  ],
                }}
                transition={{
                  duration: 3.2,
                  repeat: Infinity,
                  ease: "easeInOut",
                }}
              >
                {/* Inner circular mask */}
                <div className="relative flex h-[78%] w-[78%] items-center justify-center overflow-hidden rounded-full">
                  {/* =================================================
                      LOGO — ONE ROTATION ONLY
                      ================================================= */}

                  <motion.img
                    src={coinLogo}
                    alt="Aarambhathon"
                    draggable={false}
                    className="h-full w-full select-none object-contain"
                    style={{
                      filter: "drop-shadow(0 0 12px hsl(var(--primary) / 0.24))",
                    }}
                    initial={{
                      opacity: 0,
                      scale: 0.78,
                      rotate: -360,
                    }}
                    animate={{
                      opacity: 1,
                      scale: 1,
                      rotate: 0,
                    }}
                    transition={{
                      opacity: {
                        delay: 0.15,
                        duration: 0.45,
                        ease: "easeOut",
                      },
                      scale: {
                        delay: 0.15,
                        duration: 0.85,
                        ease: [0.16, 1, 0.3, 1],
                      },
                      rotate: {
                        delay: 0.05,
                        duration: 1.15,
                        ease: [0.22, 1, 0.36, 1],
                      },
                    }}
                  />
                </div>

                {/* Subtle circular highlight */}
                <motion.div
                  className="pointer-events-none absolute inset-0 rounded-full"
                  style={{
                    background: "radial-gradient(circle at 35% 22%, hsl(var(--foreground) / 0.055), transparent 30%)",
                  }}
                  animate={{
                    opacity: [0.35, 0.7, 0.35],
                  }}
                  transition={{
                    duration: 3.5,
                    repeat: Infinity,
                    ease: "easeInOut",
                  }}
                />
              </motion.div>

              {/* Expanding pulse */}
              <motion.div
                className="pointer-events-none absolute inset-0 rounded-full border border-primary/40"
                animate={{
                  scale: [1, 1.22, 1.42],
                  opacity: [0.45, 0.18, 0],
                }}
                transition={{
                  duration: 2.8,
                  repeat: Infinity,
                  ease: "easeOut",
                }}
              />
            </motion.div>

            {/* =======================================================
                BRANDING
                ======================================================= */}

            <motion.div
              className="mt-9 text-center"
              initial={{
                opacity: 0,
                y: 14,
              }}
              animate={{
                opacity: 1,
                y: 0,
              }}
              transition={{
                delay: 0.45,
                duration: 0.65,
                ease: [0.16, 1, 0.3, 1],
              }}
            >
              <h2 className="font-['Orbitron'] text-2xl font-black tracking-[0.12em] sm:text-3xl">
                <span className="text-foreground">AARAMBHATHON</span>

                <span className="ml-2 text-primary">2.0</span>
              </h2>

              <motion.div
                className="mx-auto mt-3 h-px"
                style={{
                  background: "linear-gradient(90deg, transparent, hsl(var(--primary) / 0.75), transparent)",
                }}
                animate={{
                  width: ["48px", "76px", "48px"],
                  opacity: [0.55, 1, 0.55],
                }}
                transition={{
                  duration: 2.8,
                  repeat: Infinity,
                  ease: "easeInOut",
                }}
              />
            </motion.div>

            {/* =======================================================
                PROGRESS
                ======================================================= */}

            <motion.div
              className="mt-8 w-full max-w-[290px] sm:max-w-[330px]"
              initial={{
                opacity: 0,
                y: 10,
              }}
              animate={{
                opacity: 1,
                y: 0,
              }}
              transition={{
                delay: 0.65,
                duration: 0.55,
              }}
            >
              <div className="mb-2 flex items-center justify-between">
                <span className="text-[10px] font-medium uppercase tracking-[0.22em] text-muted-foreground">
                  Loading
                </span>

                <motion.span
                  className="font-mono text-[10px] font-semibold text-primary"
                  key={Math.round(progress)}
                  initial={{
                    opacity: 0.5,
                  }}
                  animate={{
                    opacity: 1,
                  }}
                >
                  {Math.round(Math.min(progress, 100))}%
                </motion.span>
              </div>

              <div className="relative h-[3px] w-full overflow-hidden rounded-full bg-muted/70">
                <motion.div
                  className="absolute inset-y-0 left-0 rounded-full"
                  style={{
                    width: `${Math.min(progress, 100)}%`,
                    background: "linear-gradient(90deg, hsl(var(--primary)), hsl(var(--accent)))",
                    boxShadow: "0 0 12px hsl(var(--primary) / 0.5)",
                  }}
                  transition={{
                    duration: 0.12,
                    ease: "linear",
                  }}
                />

                {/* Progress shimmer */}
                <motion.div
                  className="absolute inset-y-0 w-16"
                  style={{
                    background: "linear-gradient(90deg, transparent, hsl(var(--foreground) / 0.4), transparent)",
                  }}
                  animate={{
                    x: ["-64px", "340px"],
                  }}
                  transition={{
                    duration: 1.8,
                    repeat: Infinity,
                    ease: "linear",
                  }}
                />
              </div>

              <motion.p
                className="mt-3 text-center text-[9px] uppercase tracking-[0.28em] text-muted-foreground/75"
                animate={{
                  opacity: [0.55, 1, 0.55],
                }}
                transition={{
                  duration: 2,
                  repeat: Infinity,
                  ease: "easeInOut",
                }}
              >
                Loading Experience
              </motion.p>
            </motion.div>
          </div>
        </motion.div>
      )}
    </AnimatePresence>
  );
};

export default SplashLoader;
