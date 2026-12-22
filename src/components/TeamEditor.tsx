import { useEffect, useState } from "react";
import { motion } from "framer-motion";
import { Link } from "react-router-dom";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { ArrowRight, CheckCircle2, IndianRupee, MailCheck, ShieldCheck, UserCog } from "lucide-react";
import ScrollReveal from "./ScrollReveal";

const PRICE_PER_MEMBER = 75;

const processSteps = [
  {
    number: "01",
    icon: ShieldCheck,
    title: "Verify the team",
    description: "Use your Team ID, password and the one-time verification code sent to the registered leader email.",
  },
  {
    number: "02",
    icon: MailCheck,
    title: "Confirm the change",
    description:
      "The outgoing participant receives an email and must confirm their removal before the replacement continues.",
  },
  {
    number: "03",
    icon: IndianRupee,
    title: "Complete payment",
    description: "Pay ₹75 for each replacement and submit the transaction ID for coordinator verification.",
  },
];

const requirements = [
  "Inform the outgoing participant before starting the replacement.",
  "Keep written proof of their agreement, such as a chat, email or signed note.",
  "Replacement is final and the outgoing member's passes, certificates and attendance are cancelled.",
  "The ₹75 replacement fee is payable per member and is non-refundable.",
];

const TeamEditor = () => {
  const [open, setOpen] = useState(false);

  useEffect(() => {
    supabase
      .from("site_settings")
      .select("value")
      .eq("key", "team_editor")
      .maybeSingle()
      .then(({ data }) => {
        setOpen(!!(data?.value as any)?.open);
      });
  }, []);

  if (!open) return null;

  return (
    <section id="team-editor" className="relative overflow-hidden py-16 sm:py-20 lg:py-24">
      <div className="container relative z-10 mx-auto px-4 sm:px-6 lg:px-8">
        <ScrollReveal>
          <motion.div
            initial={{ opacity: 0, y: 30 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true, amount: 0.12 }}
            transition={{ duration: 0.7, ease: [0.22, 1, 0.36, 1] }}
            className="mx-auto max-w-6xl"
          >
            <div className="relative overflow-hidden rounded-[28px] border border-border/70 bg-card shadow-[0_30px_100px_-50px_hsl(var(--foreground)/0.5)]">
              {/* Premium top accent */}
              <div className="absolute inset-x-0 top-0 h-[2px] bg-primary" />

              {/* ------------------------------------------------
                  HEADER
              ------------------------------------------------ */}
              <div className="p-6 sm:p-9 lg:p-12">
                <div className="grid gap-8 lg:grid-cols-[1fr_260px] lg:items-center lg:gap-12">
                  {/* Heading */}
                  <div className="min-w-0">
                    <div className="mb-5 flex items-center gap-3">
                      <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-primary text-primary-foreground">
                        <UserCog className="h-4 w-4" />
                      </div>

                      <span className="text-[10px] font-bold uppercase tracking-[0.22em] text-primary sm:text-[11px]">
                        Team Management
                      </span>
                    </div>

                    <h2 className="max-w-3xl text-3xl font-black leading-[1.05] tracking-[-0.04em] text-foreground sm:text-4xl lg:text-5xl">
                      Need to change
                      <br className="hidden sm:block" /> a team member?
                    </h2>

                    <p className="mt-5 max-w-2xl text-sm leading-6 text-muted-foreground sm:text-base sm:leading-7">
                      Update a registered participant through a secure, verified process designed to keep your team's
                      information accurate.
                    </p>
                  </div>

                  {/* Fee card */}
                  <motion.div
                    whileHover={{ y: -3 }}
                    transition={{
                      type: "spring",
                      stiffness: 300,
                      damping: 25,
                    }}
                    className="relative overflow-hidden rounded-2xl border border-primary/25 bg-primary/[0.06] p-5 sm:p-6"
                  >
                    <div className="flex items-center justify-between">
                      <span className="text-[10px] font-bold uppercase tracking-[0.18em] text-muted-foreground">
                        Replacement fee
                      </span>

                      <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-primary/10 text-primary">
                        <IndianRupee className="h-4 w-4" />
                      </div>
                    </div>

                    <div className="mt-3 flex items-baseline gap-2">
                      <span className="text-4xl font-black tracking-tight text-foreground sm:text-5xl">
                        ₹{PRICE_PER_MEMBER}
                      </span>

                      <span className="text-sm text-muted-foreground">/ member</span>
                    </div>

                    <p className="mt-2 text-xs leading-5 text-muted-foreground">
                      Pay only when replacing a registered participant.
                    </p>
                  </motion.div>
                </div>

                {/* =================================================
                    PROCESS
                ================================================== */}
                <div className="mt-10 border-t border-white/[0.07] pt-9 sm:mt-12 sm:pt-10">
                  <div className="mb-6 flex flex-col gap-2 sm:flex-row sm:items-end sm:justify-between">
                    <div>
                      <p className="text-[10px] font-bold uppercase tracking-[0.2em] text-primary">Process</p>

                      <h3 className="mt-2 text-xl font-bold tracking-[-0.02em] text-white sm:text-2xl">
                        Three steps. One clear process.
                      </h3>
                    </div>

                    <p className="text-[10px] font-medium uppercase tracking-[0.16em] text-white/25">
                      Verification required
                    </p>
                  </div>

                  {/* Process cards */}
                  <div className="grid gap-3 lg:grid-cols-3 lg:gap-4">
                    {processSteps.map((step, index) => {
                      const Icon = step.icon;

                      return (
                        <motion.div
                          key={step.number}
                          initial={{
                            opacity: 0,
                            y: 15,
                          }}
                          whileInView={{
                            opacity: 1,
                            y: 0,
                          }}
                          viewport={{
                            once: true,
                          }}
                          transition={{
                            duration: 0.5,
                            delay: index * 0.08,
                          }}
                          whileHover={{
                            y: -3,
                          }}
                          className="group relative rounded-2xl border border-white/[0.08] bg-white/[0.025] p-5 transition-all duration-300 hover:border-white/[0.16] hover:bg-white/[0.045] sm:p-6"
                        >
                          {/* Card header */}
                          <div className="flex items-center justify-between">
                            <span className="font-mono text-[11px] font-bold tracking-[0.15em] text-primary">
                              {step.number}
                            </span>

                            <div className="flex h-9 w-9 items-center justify-center rounded-xl border border-white/[0.08] bg-white/[0.035] text-white/50 transition-all duration-300 group-hover:border-white/[0.15] group-hover:text-white">
                              <Icon className="h-4 w-4" />
                            </div>
                          </div>

                          {/* Card content */}
                          <div className="mt-7">
                            <h4 className="text-base font-bold tracking-tight text-white sm:text-lg">{step.title}</h4>

                            <p className="mt-2.5 text-xs leading-6 text-white/45 sm:text-sm">{step.description}</p>
                          </div>

                          {/* Minimal bottom indicator */}
                          <div className="absolute bottom-0 left-5 right-5 h-px bg-white/[0.05] transition-all duration-300 group-hover:bg-primary/40" />
                        </motion.div>
                      );
                    })}
                  </div>
                </div>

                {/* =================================================
                    REQUIREMENTS
                ================================================== */}
                <div className="mt-10 sm:mt-12">
                  <div className="overflow-hidden rounded-2xl border border-white/[0.08] bg-white/[0.018]">
                    {/* Section header */}
                    <div className="flex flex-col gap-2 border-b border-white/[0.07] px-5 py-5 sm:flex-row sm:items-center sm:justify-between sm:px-6">
                      <div>
                        <p className="text-[10px] font-bold uppercase tracking-[0.2em] text-primary">Important</p>

                        <h3 className="mt-1.5 text-lg font-bold tracking-tight text-white sm:text-xl">
                          Before you continue
                        </h3>
                      </div>

                      <span className="text-xs text-white/30">Please review all four points</span>
                    </div>

                    {/* Requirement grid */}
                    <div className="grid sm:grid-cols-2">
                      {requirements.map((item, index) => (
                        <div
                          key={item}
                          className={`group flex gap-3.5 px-5 py-5 transition-colors duration-300 hover:bg-white/[0.025] sm:px-6 sm:py-6 ${
                            index < 2 ? "border-b border-white/[0.07]" : ""
                          } ${index % 2 === 0 ? "sm:border-r sm:border-white/[0.07]" : ""}`}
                        >
                          <div className="mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full border border-white/[0.1] text-white/45 transition-colors group-hover:border-primary/40 group-hover:text-primary">
                            <CheckCircle2 className="h-3 w-3" />
                          </div>

                          <p className="text-xs leading-6 text-white/50 sm:text-sm">{item}</p>
                        </div>
                      ))}
                    </div>
                  </div>
                </div>

                {/* =================================================
                    CTA
                ================================================== */}
                <div className="mt-8 border-t border-white/[0.07] pt-8">
                  <div className="flex flex-col gap-5 rounded-2xl border border-white/[0.08] bg-white/[0.025] p-5 sm:p-6 lg:flex-row lg:items-center lg:justify-between">
                    <div>
                      <p className="text-lg font-bold tracking-tight text-white sm:text-xl">Ready to make a change?</p>

                      <p className="mt-1.5 text-xs leading-5 text-white/40 sm:text-sm">
                        Continue to the official team update portal to begin.
                      </p>
                    </div>

                    <Link to="/team-update" className="w-full shrink-0 lg:w-auto">
                      <Button
                        size="lg"
                        className="group h-12 w-full rounded-xl bg-white px-7 font-bold text-black shadow-none transition-all duration-300 hover:bg-white/90 sm:w-auto"
                      >
                        Open Team Update Portal
                        <ArrowRight className="ml-2 h-4 w-4 transition-transform duration-200 group-hover:translate-x-1" />
                      </Button>
                    </Link>
                  </div>
                </div>

                {/* Footer */}
                <p className="mt-5 text-center text-[10px] leading-5 text-white/25 sm:text-xs">
                  Team changes are processed only after the required verification and confirmation steps are completed.
                </p>
              </div>
            </div>
          </motion.div>
        </ScrollReveal>
      </div>
    </section>
  );
};

export default TeamEditor;
