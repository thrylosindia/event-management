import { useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { toast } from "sonner";
import { Loader2, ArrowRight, ShieldCheck } from "lucide-react";
import { motion, AnimatePresence } from "framer-motion";
import OtpCountdown from "@/components/OtpCountdown";
import { useOtpTimer } from "@/hooks/use-otp-timer";
import logo from "@/assets/aarambhathon-logo.png";

interface OtpLoginProps {
  title: string;
  redirectTo: string;
  allowedEmail?: string;
  showAdminManager?: boolean;
  /** Which portal this login guards — the server only issues an OTP to authorised addresses. */
  portal?: "attendance" | "coordinator" | "presentation" | "team-manager" | "broadcast" | "judge" | "food";
}

const OTP_LEN = 6;

const OtpLogin = ({ title, redirectTo, allowedEmail, portal = "coordinator" }: OtpLoginProps) => {
  const navigate = useNavigate();
  const [email, setEmail] = useState(allowedEmail || "");
  const [digits, setDigits] = useState<string[]>(Array(OTP_LEN).fill(""));
  const [step, setStep] = useState<"email" | "otp">("email");
  const [loading, setLoading] = useState(false);
  const boxRefs = useRef<(HTMLInputElement | null)[]>([]);
  const otp = digits.join("");
  const timer = useOtpTimer(`portal-${portal}`);

  const setDigit = (i: number, v: string) => {
    const d = v.replace(/\D/g, "").slice(-1);
    setDigits((prev) => {
      const next = [...prev];
      next[i] = d;
      return next;
    });
    if (d && i < OTP_LEN - 1) boxRefs.current[i + 1]?.focus();
  };

  const onBoxKeyDown = (i: number, e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === "Backspace") {
      if (digits[i]) {
        setDigits((prev) => {
          const next = [...prev];
          next[i] = "";
          return next;
        });
      } else if (i > 0) {
        boxRefs.current[i - 1]?.focus();
      }
    } else if (e.key === "ArrowLeft" && i > 0) {
      boxRefs.current[i - 1]?.focus();
    } else if (e.key === "ArrowRight" && i < OTP_LEN - 1) {
      boxRefs.current[i + 1]?.focus();
    }
  };

  const onBoxPaste = (e: React.ClipboardEvent<HTMLInputElement>) => {
    e.preventDefault();
    const pasted = e.clipboardData.getData("text").replace(/\D/g, "").slice(0, OTP_LEN);
    if (!pasted) return;
    setDigits((prev) => prev.map((_, i) => pasted[i] ?? ""));
    boxRefs.current[Math.min(pasted.length, OTP_LEN - 1)]?.focus();
  };

  const handleSendOtp = async (e?: React.FormEvent) => {
    e?.preventDefault();
    if (timer.resendIn > 0 && step === "otp") return;
    if (allowedEmail && email !== allowedEmail) {
      toast.error("This email is not authorized");
      return;
    }
    setLoading(true);
    try {
      const { data, error } = await supabase.functions.invoke("send-email", {
        body: { type: "send_otp", portal, data: { email: email.trim().toLowerCase() } },
      });
      if (data?.code === "otp_cooldown") {
        timer.resume(data);
        setStep("otp");
        toast.info(data.error);
        return;
      }
      if (error) throw error;
      if (data?.error) throw new Error(data.error);
      timer.start(data);
      toast.success("Verification code sent to your email");
      setStep("otp");
      setDigits(Array(OTP_LEN).fill(""));
      setTimeout(() => boxRefs.current[0]?.focus(), 250);
    } catch (err: any) {
      toast.error(err.message || "Failed to send code");
    } finally {
      setLoading(false);
    }
  };

  const handleVerifyOtp = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    try {
      const { data, error } = await supabase.functions.invoke("send-email", {
        body: { type: "verify_otp", portal, data: { email: email.trim().toLowerCase(), otp } },
      });
      if (error) {
        let message = error.message || "Could not verify the code";
        try {
          const ctx = (error as any)?.context;
          if (ctx && typeof ctx.json === "function") {
            const body = await ctx.json();
            if (body?.error) message = body.error;
          }
        } catch { /* keep the SDK message */ }
        throw new Error(message);
      }
      if (data?.error) throw new Error(data.error);

      // generateLink returns the hashed token explicitly. Use it first; parsing
      // action_link is only a fallback for older deployed edge functions.
      let tokenHash = data?.token_hash || data?.hashed_token || "";
      if (!tokenHash && data?.action_link) {
        try {
          const url = new URL(data.action_link);
          tokenHash = url.searchParams.get("token_hash") || url.searchParams.get("token") || "";
        } catch { /* fall through */ }
      }
      if (tokenHash) {
        const { error: verifyErr } = await supabase.auth.verifyOtp({
          token_hash: tokenHash,
          type: "magiclink",
        });
        if (verifyErr && data?.action_link) {
          window.location.href = data.action_link;
          return;
        }
        if (verifyErr) throw verifyErr;
      }

      // Store session for simple OTP portals
      sessionStorage.setItem("otp_authenticated", email);

      toast.success("Signed in successfully");
      navigate(redirectTo);
    } catch (err: any) {
      toast.error(err.message || "Invalid or expired code");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen flex items-center justify-center px-4 py-10 relative overflow-hidden bg-background">
      {/* Quiet brand glow — keeps the page calm and focused like the reference */}
      <div
        className="pointer-events-none absolute left-1/2 top-0 h-[420px] w-[720px] -translate-x-1/2 rounded-full opacity-25 blur-[140px]"
        style={{ background: "hsl(var(--primary))" }}
        aria-hidden="true"
      />

      <motion.div
        className="relative z-10 w-full max-w-md"
        initial={{ opacity: 0, y: 24 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.45, ease: "easeOut" }}
      >
        <div className="rounded-3xl border border-border bg-card/80 backdrop-blur-xl p-7 sm:p-10 shadow-[0_24px_80px_-24px_rgba(0,0,0,0.7)]">
          {/* Brand header */}
          <div className="flex items-center gap-3">
            <img src={logo} alt="AARAMBHATHON logo" className="h-11 w-11 object-contain" />
            <div>
              <p className="text-sm font-extrabold tracking-[0.18em] text-foreground">AARAMBHATHON</p>
              <p className="text-[10px] font-medium tracking-[0.32em] text-muted-foreground">HACKATHON 2.0</p>
            </div>
          </div>

          <AnimatePresence mode="wait">
            {step === "email" ? (
              <motion.div
                key="email-step"
                initial={{ opacity: 0, x: -16 }}
                animate={{ opacity: 1, x: 0 }}
                exit={{ opacity: 0, x: 16 }}
                transition={{ duration: 0.25 }}
              >
                <p className="mt-9 text-[10px] font-semibold uppercase tracking-[0.35em] text-muted-foreground">
                  {title}
                </p>
                <h1 className="mt-3 text-3xl sm:text-4xl font-extrabold tracking-tight text-foreground">
                  Secure sign-in
                </h1>
                <p className="mt-3 text-sm leading-relaxed text-muted-foreground">
                  Access is restricted to authorised staff. We'll email you a one-time verification code.
                </p>

                <form onSubmit={handleSendOtp} className="mt-8">
                  <label
                    htmlFor="portal-email"
                    className="block text-[10px] font-semibold uppercase tracking-[0.3em] text-muted-foreground"
                  >
                    Official email
                  </label>
                  <Input
                    id="portal-email"
                    type="email"
                    placeholder="you@example.com"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    className="mt-2.5 h-12 rounded-xl border-border bg-background/60 px-4 text-sm"
                    required
                    readOnly={!!allowedEmail}
                    autoComplete="email"
                  />
                  <Button
                    type="submit"
                    disabled={loading}
                    className="mt-5 h-12 w-full rounded-full text-sm font-semibold shadow-[0_0_28px_-8px_hsl(var(--primary))]"
                  >
                    {loading ? (
                      <>
                        <Loader2 className="mr-2 h-4 w-4 animate-spin" /> Sending code…
                      </>
                    ) : (
                      <>
                        <ArrowRight className="mr-2 h-4 w-4" /> Send verification code
                      </>
                    )}
                  </Button>
                </form>
              </motion.div>
            ) : (
              <motion.div
                key="otp-step"
                initial={{ opacity: 0, x: 16 }}
                animate={{ opacity: 1, x: 0 }}
                exit={{ opacity: 0, x: -16 }}
                transition={{ duration: 0.25 }}
              >
                <p className="mt-9 text-[10px] font-semibold uppercase tracking-[0.35em] text-muted-foreground">
                  {title}
                </p>
                <h1 className="mt-3 text-3xl sm:text-4xl font-extrabold tracking-tight text-foreground">
                  Enter your code
                </h1>
                <p className="mt-3 text-sm leading-relaxed text-muted-foreground">
                  We sent a 6-digit code to <span className="font-medium text-primary">{email}</span>. It is valid for 1 minute.
                </p>

                <form onSubmit={handleVerifyOtp} className="mt-8">
                  <label className="block text-[10px] font-semibold uppercase tracking-[0.3em] text-muted-foreground">
                    Verification code
                  </label>
                  <div className="mt-2.5 flex justify-between gap-2" onPaste={onBoxPaste}>
                    {digits.map((d, i) => (
                      <input
                        key={i}
                        ref={(el) => (boxRefs.current[i] = el)}
                        type="text"
                        inputMode="numeric"
                        autoComplete={i === 0 ? "one-time-code" : "off"}
                        maxLength={1}
                        value={d}
                        aria-label={`Digit ${i + 1}`}
                        onChange={(e) => setDigit(i, e.target.value)}
                        onKeyDown={(e) => onBoxKeyDown(i, e)}
                        className="w-full rounded-xl border border-border bg-background/60 text-center text-xl font-bold text-foreground outline-none transition-all focus:border-primary/60 focus:ring-2 focus:ring-primary/30"
                        style={{ height: "52px" }}
                      />
                    ))}
                  </div>
                  <Button
                    type="submit"
                    disabled={loading || otp.length !== OTP_LEN}
                    className="mt-5 h-12 w-full rounded-full text-sm font-semibold shadow-[0_0_28px_-8px_hsl(var(--primary))]"
                  >
                    {loading ? (
                      <>
                        <Loader2 className="mr-2 h-4 w-4 animate-spin" /> Verifying…
                      </>
                    ) : (
                      <>
                        <ShieldCheck className="mr-2 h-4 w-4" /> Verify and continue
                      </>
                    )}
                  </Button>
                  <OtpCountdown validFor={timer.validFor} resendIn={timer.resendIn} busy={loading} onResend={() => handleSendOtp()} />
                  <button
                    type="button"
                    onClick={() => {
                      setStep("email");
                      setDigits(Array(OTP_LEN).fill(""));
                    }}
                    className="mt-5 w-full text-center text-[10px] font-semibold uppercase tracking-[0.3em] text-muted-foreground transition-colors hover:text-primary"
                  >
                    Use a different email
                  </button>
                </form>
              </motion.div>
            )}
          </AnimatePresence>
        </div>
      </motion.div>
    </div>
  );
};

export default OtpLogin;
