import { useEffect, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import { supabase } from "@/integrations/supabase/client";
import QrCameraScanner from "@/components/QrCameraScanner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { CheckCircle2, XCircle, AlertTriangle, LogOut, Utensils, Loader2 } from "lucide-react";

type Result = { status: "ok" | "already" | "invalid" | "denied"; name?: string; member_id?: string; team_id?: string; team_name?: string; meal?: string; redeemed_at?: string; redeemed_by?: string };

const FoodVolunteer = () => {
  const nav = useNavigate();
  const [email, setEmail] = useState("");
  const [ready, setReady] = useState(false);
  const [result, setResult] = useState<Result | null>(null);
  const [busy, setBusy] = useState(false);
  const [manual, setManual] = useState("");
  const [count, setCount] = useState(0);
  const timer = useRef<number>();

  useEffect(() => {
    document.title = "Food Distribution — AARAMBHATHON";
    (async () => {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user?.email) return nav("/food-volunteer-login");
      const { data } = await supabase.rpc("redeem_food_coupon" as any, { _token: "__probe__" });
      if ((data as any)?.status === "denied") { await supabase.auth.signOut(); return nav("/not-found", { replace: true }); }
      setEmail(user.email); setReady(true);
    })();
  }, []);

  const scan = async (value: string) => {
    if (busy) return;
    setBusy(true);
    const { data, error } = await supabase.rpc("redeem_food_coupon" as any, { _token: value });
    setBusy(false);
    const r: Result = error ? { status: "invalid" } : (data as any);
    if (r.status === "ok") setCount((c) => c + 1);
    if (navigator.vibrate) navigator.vibrate(r.status === "ok" ? 80 : [80, 60, 80]);
    setResult(r);
    window.clearTimeout(timer.current);
    timer.current = window.setTimeout(() => setResult(null), r.status === "ok" ? 2500 : 4000);
  };

  if (!ready) return <div className="flex min-h-screen items-center justify-center"><Loader2 className="h-8 w-8 animate-spin text-primary" /></div>;

  const meta = result && ({
    ok: { icon: CheckCircle2, cls: "border-primary bg-primary/15 text-primary", title: "Serve food" },
    already: { icon: AlertTriangle, cls: "border-destructive bg-destructive/15 text-destructive", title: "Already eaten" },
    invalid: { icon: XCircle, cls: "border-destructive bg-destructive/15 text-destructive", title: "Invalid coupon" },
    denied: { icon: XCircle, cls: "border-destructive bg-destructive/15 text-destructive", title: "Not allowed" },
  } as const)[result.status];

  return (
    <div className="min-h-screen px-3 py-5">
      <div className="mx-auto max-w-md space-y-4">
        <header className="flex items-center justify-between">
          <div>
            <p className="flex items-center gap-1.5 text-xs uppercase tracking-[.25em] text-primary"><Utensils className="h-3.5 w-3.5" />Food distribution</p>
            <p className="text-xs text-muted-foreground">{email} · {count} served this session</p>
          </div>
          <Button size="sm" variant="outline" onClick={async () => { await supabase.auth.signOut(); nav("/food-volunteer-login"); }}><LogOut className="h-4 w-4" /></Button>
        </header>

        <div className="relative overflow-hidden rounded-2xl border border-primary/30">
          <QrCameraScanner onResult={scan} paused={busy} dedupeMs={4000} />
          {result && meta && (
            <div className="absolute inset-0 flex items-center justify-center bg-background/85 p-4 backdrop-blur-sm animate-fade-in" onClick={() => setResult(null)}>
              <div className={`w-full rounded-2xl border-2 p-6 text-center ${meta.cls}`}>
                <meta.icon className="mx-auto h-14 w-14" />
                <p className="mt-2 text-2xl font-black">{meta.title}</p>
                {result.name && <p className="mt-3 text-xl font-bold text-foreground">{result.name}</p>}
                {result.member_id && <p className="font-mono text-sm text-muted-foreground">{result.member_id} · {result.team_name || result.team_id}</p>}
                {result.meal && <p className="mt-1 text-sm font-semibold text-foreground">{result.meal}</p>}
                {result.status === "already" && result.redeemed_at && <p className="mt-2 text-xs text-foreground">Scanned at {new Date(result.redeemed_at).toLocaleTimeString("en-IN", { timeStyle: "short" })}{result.redeemed_by ? ` by ${result.redeemed_by}` : ""}</p>}
                <p className="mt-3 text-[11px] text-muted-foreground">Tap to scan next</p>
              </div>
            </div>
          )}
        </div>

        <form className="flex gap-2" onSubmit={(e) => { e.preventDefault(); if (manual.trim()) { scan(manual.trim()); setManual(""); } }}>
          <Input placeholder="Or type coupon code" value={manual} onChange={(e) => setManual(e.target.value)} className="font-mono" />
          <Button type="submit" disabled={busy}>Check</Button>
        </form>
        <p className="text-center text-xs text-muted-foreground">Point the camera at the coupon QR in the participant's email. Each coupon works once per meal.</p>
      </div>
    </div>
  );
};

export default FoodVolunteer;
