import { useState, useEffect } from "react";
import { useSearchParams } from "react-router-dom";
import { supabase } from "@/integrations/supabase/client";
import { Input } from "@/components/ui/input";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import LaserFlow from "@/components/LaserFlow";
import { Download, Lock, IdCard, QrCode, Copy } from "lucide-react";
import { motion } from "framer-motion";
import { toast } from "@/hooks/use-toast";
import { downloadFile } from "@/lib/file-link";

const Certificate = () => {
  const [searchParams] = useSearchParams();
  const [teamId, setTeamId] = useState(searchParams.get("team_id") || searchParams.get("member_id") || "");
  const [passcode, setPasscode] = useState(searchParams.get("passcode") || "");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<any | null>(null);
  const [kind, setKind] = useState<"team" | "member" | null>(null);

  const handleSubmit = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    setError(null);
    setResult(null);
    setKind(null);
    const id = teamId.trim();
    const pc = passcode.trim();
    if (!id || !pc) {
      setError("Please provide both ID and Passcode.");
      return;
    }
    try {
      setLoading(true);
      // Single secure lookup: accepts a team ID + team passcode, or a member ID
      // with either the member's personal passcode or their team passcode.
      const { data, error } = await supabase.rpc("get_certificate" as any, { _id: id, _passcode: pc });
      const res = data as any;
      if (error) {
        setError(error.message);
        return;
      }
      if (!res?.success) {
        setError(res?.error || "No matching ID and passcode found.");
        return;
      }
      setResult(res);
      setKind(res.kind === "member" ? "member" : "team");
    } catch (err: any) {
      setError(err?.message || "Unexpected error.");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    const tid = searchParams.get("team_id") || searchParams.get("member_id");
    const pc = searchParams.get("passcode");
    if (tid && pc) {
      setTeamId(tid);
      setPasscode(pc);
      setTimeout(() => handleSubmit(), 100);
    }
  }, []);

  const handleDownload = async () => {
    const url = result?.certificate_url;
    if (!url) return;
    const id = kind === "member" ? result.member_id : result.team_id;
    // The stored URL is a proxy endpoint (…/telegram-file?id=…&n=file.pdf) —
    // the real extension lives in the `n` param, never in the path.
    let ext = "pdf";
    try {
      const stored = new URL(url, window.location.origin).searchParams.get("n") || "";
      const found = stored.split("?")[0].split(".").pop() || "";
      if (/^[a-z0-9]{2,5}$/i.test(found)) ext = found.toLowerCase();
    } catch {}
    // Streams through our own domain so the backend host is never exposed
    // and blocked networks can still download.
    toast({ title: "Preparing download…" });
    await downloadFile(url, `${id}_certificate.${ext}`);
  };

  return (
    <div className="min-h-screen py-20 px-4 relative overflow-hidden">
      <div className="fixed inset-0 pointer-events-none" style={{ mixBlendMode: "screen", opacity: 0.95, zIndex: 0 }}>
        <LaserFlow
          color="#4eb8ff"
          wispDensity={3.5}
          wispIntensity={10}
          wispSpeed={25}
          flowSpeed={0.6}
          verticalSizing={2.2}
          horizontalSizing={0.8}
          flowStrength={0.9}
          fogIntensity={0.95}
          fogScale={1.0}
          horizontalBeamOffset={0.22}
          verticalBeamOffset={0.0}
        />
      </div>
      <div className="absolute inset-0 gradient-animated opacity-20" />
      <div className="container mx-auto max-w-lg relative z-10">
        <motion.div initial={{ opacity: 0, y: -20 }} animate={{ opacity: 1, y: 0 }}>
          <h1 className="text-3xl sm:text-4xl md:text-5xl font-bold text-center mb-2 glow-text-primary">
            Get Certificate
          </h1>
          <p className="text-center text-sm text-muted-foreground mb-6">
            Enter your <strong>Member ID</strong> with your passcode.
          </p>
        </motion.div>
        <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.2 }}>
          <Card className="p-6 sm:p-8 bg-card/50 backdrop-blur-sm border-primary/30 glow-border-primary">
            <form onSubmit={handleSubmit} className="space-y-4">
              <div className="relative">
                <IdCard className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                <Input
                  placeholder="Team ID or Member ID"
                  value={teamId}
                  onChange={(e) => setTeamId(e.target.value)}
                  className="pl-10 h-12 bg-background/50"
                />
              </div>
              <div className="relative">
                <Lock className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                <Input
                  placeholder="Passcode"
                  value={passcode}
                  onChange={(e) => setPasscode(e.target.value)}
                  type="password"
                  className="pl-10 h-12 bg-background/50"
                />
              </div>
              {error && <p className="text-sm text-destructive text-center">{error}</p>}
              {result ? (
                <div className="text-center space-y-4 pt-2">
                  {kind === "member" ? (
                    <>
                      <p className="text-foreground">
                        Certificate for <span className="font-bold text-primary">{result.member_name}</span>
                      </p>
                      <p className="text-xs text-muted-foreground font-mono">{result.member_id}</p>
                      <div className="flex flex-col items-center gap-2">
                        <div className="bg-white p-3 rounded-lg inline-block">
                          <img
                            src={`https://api.qrserver.com/v1/create-qr-code/?size=300x300&margin=0&data=${encodeURIComponent(`https://aarambhathon.in/verify?id=${result.member_id}`)}`}
                            alt="Verification QR"
                            className="w-40 h-40"
                          />
                        </div>
                        <div className="flex items-center gap-2 text-xs text-muted-foreground">
                          <QrCode className="w-3 h-3" /> Scan to verify this certificate
                          <button
                            type="button"
                            onClick={() => {
                              navigator.clipboard.writeText(`https://aarambhathon.in/verify?id=${result.member_id}`);
                              toast({ title: "Link copied" });
                            }}
                            className="text-primary hover:underline"
                          >
                            <Copy className="w-3 h-3 inline" />
                          </button>
                        </div>
                        <a
                          href={`/verify?id=${encodeURIComponent(result.member_id)}`}
                          className="text-xs text-primary underline"
                        >
                          Open verification page
                        </a>
                      </div>
                    </>
                  ) : (
                    <p className="text-foreground">
                      Certificate found for <span className="font-bold text-primary">{result.team_name}</span>
                    </p>
                  )}
                  {result.certificate_url ? (
                    <Button type="button" variant="hero" size="lg" className="w-full" onClick={handleDownload}>
                      <Download className="mr-2 h-5 w-5" /> Download Certificate
                    </Button>
                  ) : (
                    <p className="text-sm text-muted-foreground">
                      Certificate not yet generated. Please contact organisers.
                    </p>
                  )}
                </div>
              ) : (
                <Button type="submit" className="w-full h-12 text-lg" disabled={loading}>
                  {loading ? "Checking..." : "Get Certificate"}
                </Button>
              )}
            </form>
          </Card>
        </motion.div>
      </div>
    </div>
  );
};

export default Certificate;
