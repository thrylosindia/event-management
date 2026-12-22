import { Button } from "@/components/ui/button";

const fmt = (s: number) => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;

/** Shared 1-minute code validity + 2-minute resend countdown shown on every code screen. */
export default function OtpCountdown({ validFor, resendIn, onResend, busy }: { validFor: number; resendIn: number; onResend: () => void; busy?: boolean }) {
  return (
    <div className="mt-4 flex items-center justify-between gap-3 text-xs">
      <span className={validFor > 0 ? "text-muted-foreground" : "text-destructive"} aria-live="polite">
        {validFor > 0 ? <>Code expires in <b className="text-primary tabular-nums">{fmt(validFor)}</b></> : "Code expired — request a new one"}
      </span>
      <Button type="button" variant="outline" size="sm" disabled={busy || resendIn > 0} onClick={onResend}>
        {resendIn > 0 ? `Resend in ${fmt(resendIn)}` : busy ? "Sending…" : "Resend code"}
      </Button>
    </div>
  );
}
