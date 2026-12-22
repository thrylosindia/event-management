import { useEffect, useState } from "react";

export function useOtpTimer(scope = "default") {
  const storageKey = `otp-timing:${scope}`;
  const [expires, setExpires] = useState(0);
  const [resendAt, setResendAt] = useState(0);
  const [now, setNow] = useState(Date.now());
  useEffect(() => {
    try { const saved = JSON.parse(sessionStorage.getItem(storageKey) || "{}"); setExpires(saved.expires || 0); setResendAt(saved.resendAt || 0); }
    catch { setExpires(0); setResendAt(0); }
  }, [storageKey]);
  useEffect(() => {
    const timer = window.setInterval(() => setNow(Date.now()), 1000);
    return () => window.clearInterval(timer);
  }, []);
  const save = (expiration: number, resend: number) => {
    setExpires(expiration); setResendAt(resend); setNow(Date.now());
    try { sessionStorage.setItem(storageKey, JSON.stringify({ expires: expiration, resendAt: resend })); } catch { /* Restricted storage must not block verification. */ }
  };
  const start = (response?: { expires_at?: string; resend_after?: number }) => {
    const time = Date.now();
    const expiration = response?.expires_at ? Date.parse(response.expires_at) : time + 60000;
    save(Number.isFinite(expiration) ? Math.min(expiration, time + 60000) : time + 60000, time + Math.max(response?.resend_after ?? 120, 120) * 1000);
  };
  return {
    start,
    resume: (response: { expires_at?: string; retry_after: number }) => {
      const time = Date.now();
      const expiration = Date.parse(response.expires_at || "");
      save(Number.isFinite(expiration) ? Math.min(expiration, time + 60000) : 0, time + response.retry_after * 1000);
    },
    wait: (seconds: number) => save(expires, Date.now() + seconds * 1000),
    validFor: Math.max(0, Math.ceil((expires - now) / 1000)),
    resendIn: Math.max(0, Math.ceil((resendAt - now) / 1000)),
  };
}