import { useEffect, useMemo, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import { supabase } from "@/integrations/supabase/client";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { useToast } from "@/hooks/use-toast";
import { ArrowLeft, Upload, CheckCircle, FileText, Lock, Presentation, Timer, RefreshCw } from "lucide-react";
import { motion, AnimatePresence } from "framer-motion";
import { uploadPresentation } from '@/lib/ppt-upload';
import { Progress } from '@/components/ui/progress';

const MAX_BYTES = 5 * 1024 * 1024; // 5 MB — enforced here AND server-side
const ALLOWED_EXT = ["pdf", "ppt", "pptx"];

type Phase = "verify" | "upload" | "submitting" | "done" | "already";

async function sha256Hex(file: File): Promise<string> {
  const buf = await file.arrayBuffer();
  const digest = await crypto.subtle.digest("SHA-256", buf);
  return [...new Uint8Array(digest)].map((b) => b.toString(16).padStart(2, "0")).join("");
}

const SubmitPPT = () => {
  const navigate = useNavigate();
  const { toast } = useToast();
  const [teamId, setTeamId] = useState("");
  const [password, setPassword] = useState("");
  const [phase, setPhase] = useState<Phase>("verify");
  const [teamData, setTeamData] = useState<any>(null);
  const [file, setFile] = useState<File | null>(null);
  const [fileError, setFileError] = useState<string | null>(null);
  const [verifying, setVerifying] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [retryHint, setRetryHint] = useState<string | null>(null);
  const [now, setNow] = useState(() => Date.now());
  const inFlight = useRef(false);
  const [progress, setProgress] = useState(0);
  const hashCache = useRef<{ file: File; hash: string } | null>(null);

  // Idempotency key survives refreshes / duplicate tabs for the same team, so a
  // retry resumes the same submission instead of creating a new one.
  const idemKey = useMemo(() => {
    if (!teamData?.team_id) return "";
    const k = `ppt-submission-${teamData.team_id}`;
    let v = localStorage.getItem(k);
    if (!v) {
      v = crypto.randomUUID();
      localStorage.setItem(k, v);
    }
    return v;
  }, [teamData?.team_id]);

  const deadline: number | null = useMemo(() => {
    const d = teamData?.window?.deadline;
    const t = d ? Date.parse(d) : NaN;
    return Number.isFinite(t) ? t : null;
  }, [teamData]);

  // Display-only countdown; the deadline itself is enforced on the server.
  useEffect(() => {
    if (!deadline) return;
    const t = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(t);
  }, [deadline]);
  const secondsLeft = deadline ? Math.max(0, Math.floor((deadline - now) / 1000)) : null;
  const deadlinePassed = secondsLeft !== null && secondsLeft <= 0;

  const fmtLeft = (s: number) => {
    const h = Math.floor(s / 3600), m = Math.floor((s % 3600) / 60), ss = s % 60;
    return h > 0 ? `${h}h ${m}m ${ss}s` : m > 0 ? `${m}m ${ss}s` : `${ss}s`;
  };

  const handleVerify = async () => {
    if (!teamId.trim() || !password.trim()) {
      toast({ title: "Error", description: "Please enter Team ID and Passcode", variant: "destructive" });
      return;
    }
    setVerifying(true);
    try {
      const { data, error } = await (supabase as any).rpc("team_submission_status", {
        p_team_id: teamId.trim().toUpperCase(),
        p_passcode: password.trim(),
      });
      if (error) throw error;
      if (!data?.success) {
        toast({ title: "Verification Failed", description: data?.error || "Invalid Team ID or Passcode.", variant: "destructive" });
        return;
      }
      setTeamData(data);
      if (data.already_submitted) {
        setPhase("already");
        return;
      }
      if (data.window && data.window.open === false) {
        toast({ title: "Submissions closed", description: "The coordinator has closed submissions.", variant: "destructive" });
        return;
      }
      toast({ title: "Verified!", description: `Welcome, ${data.team_name}!` });
      setPhase("upload");
    } catch (err: any) {
      toast({ title: "Error", description: err.message, variant: "destructive" });
    } finally {
      setVerifying(false);
    }
  };

  const validateFile = (f: File | null): string | null => {
    if (!f) return "Please select a file";
    const ext = (f.name.split(".").pop() || "").toLowerCase();
    if (!ALLOWED_EXT.includes(ext)) return "Only PDF, PPT or PPTX files are allowed";
    if (f.size > MAX_BYTES) return `File is ${(f.size / (1024 * 1024)).toFixed(2)} MB — the limit is 5 MB`;
    if (f.size === 0) return "The selected file is empty";
    return null;
  };

  const onPickFile = (f: File | null) => {
    const err = validateFile(f);
    setFileError(err);
    setFile(err ? null : f);
    setRetryHint(null);
  };

  const handleSubmit = async () => {
    if (inFlight.current) return; // double-click / double-tab guard
    const err = validateFile(file);
    if (err || !file || !teamData?.team_id) {
      setFileError(err);
      return;
    }
    if (deadlinePassed && !retryHint) {
      toast({ title: "Deadline passed", description: "Submissions are no longer accepted.", variant: "destructive" });
      return;
    }

    inFlight.current = true;
    setSubmitting(true);
    setPhase("submitting");
    setProgress(0);
    const recovering = !!retryHint;
    setRetryHint(null);
    try {
      if (recovering) {
        const { data: status, error: statusError } = await (supabase as any).rpc('team_submission_status', { p_team_id: teamData.team_id, p_passcode: password.trim() });
        if (statusError) throw statusError;
        if (status?.already_submitted) { localStorage.removeItem(`ppt-submission-${teamData.team_id}`); setPhase('done'); return; }
        if (!status?.success) throw new Error(status?.error || 'Could not check your submission.');
      }
      const hash = hashCache.current?.file === file ? hashCache.current.hash : await sha256Hex(file);
      hashCache.current = { file, hash };
      const form = new FormData();
      form.append("team_id", teamData.team_id);
      form.append("passcode", password.trim());
      form.append("idempotency_key", idemKey);
      form.append("sha256", hash);
      form.append("file", file);

      const projectId = import.meta.env.VITE_SUPABASE_PROJECT_ID;
      const res = await uploadPresentation(`https://${projectId}.supabase.co/functions/v1/submit-presentation`, form, setProgress);
      const result = res.result;

      if (res.ok && result?.success) {
        // Server confirmed: Telegram stored the file AND the DB row is finalized.
        localStorage.removeItem(`ppt-submission-${teamData.team_id}`);

        setTeamData((d: any) => ({ ...d, team_name: result.team_name || d?.team_name }));
        setPhase("done");
        return;
      }

      if (result?.already_submitted) {
        localStorage.removeItem(`ppt-submission-${teamData.team_id}`);
        setPhase("already");
        return;
      }

      const msg = result?.error || "Submission failed — please retry";
      if (result?.retryable || res.status === 429 || res.status === 502 || res.status === 503) {
        setRetryHint(msg);
      } else {
        toast({ title: "Submission failed", description: msg, variant: "destructive" });
      }
      setPhase("upload");
    } catch (e: any) {
      // Network interruption: safe to retry with the same idempotency key.
      setRetryHint(e?.message || "Connection dropped. Retry safely with the same file.");
      setPhase("upload");
    } finally {
      inFlight.current = false;
      setSubmitting(false);
    }
  };

  if (phase === "done") {
    return (
      <div className="min-h-screen flex items-center justify-center px-4 py-8 relative overflow-hidden">
        <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[500px] h-[500px] rounded-full bg-secondary/5 blur-[120px] pointer-events-none" />
        <motion.div
          className="relative z-10 text-center space-y-5 sm:space-y-6 max-w-sm mx-auto"
          initial={{ opacity: 0, scale: 0.9 }}
          animate={{ opacity: 1, scale: 1 }}
        >
          <motion.div
            initial={{ scale: 0 }}
            animate={{ scale: 1 }}
            transition={{ type: "spring", delay: 0.2 }}
            className="w-20 h-20 sm:w-24 sm:h-24 rounded-full bg-secondary/10 border border-secondary/30 flex items-center justify-center mx-auto"
          >
            <CheckCircle className="w-10 h-10 sm:w-12 sm:h-12 text-secondary" />
          </motion.div>
          <h1 className="text-2xl sm:text-4xl font-bold glow-text-secondary">Submitted!</h1>
          <p className="text-xs sm:text-sm text-muted-foreground max-w-xs mx-auto">
            Your presentation has been securely stored and recorded for <span className="text-secondary font-semibold">{teamData?.team_name}</span>.
          </p>
          <Button onClick={() => navigate("/")} variant="hero" className="text-sm px-6 py-4">
            Back to Home
          </Button>
        </motion.div>
      </div>
    );
  }

  return (
    <div className="min-h-screen py-6 px-4 sm:py-12 relative overflow-hidden">
      <div className="absolute top-20 right-0 w-[300px] h-[300px] rounded-full bg-primary/3 blur-[100px] pointer-events-none" />
      <div className="absolute bottom-20 left-0 w-[250px] h-[250px] rounded-full bg-secondary/3 blur-[100px] pointer-events-none" />

      <div className="container mx-auto max-w-lg relative z-10">
        <Button onClick={() => navigate("/")} variant="ghost" size="sm" className="mb-5 sm:mb-8 text-xs sm:text-sm text-muted-foreground hover:text-foreground">
          <ArrowLeft className="mr-1.5 h-3.5 w-3.5" /> Back
        </Button>

        <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} className="space-y-6 sm:space-y-8">
          <div className="text-center">
            <motion.div
              initial={{ scale: 0 }}
              animate={{ scale: 1 }}
              transition={{ type: "spring", delay: 0.1 }}
              className="w-16 h-16 sm:w-20 sm:h-20 rounded-2xl bg-primary/10 border border-primary/20 flex items-center justify-center mx-auto mb-4"
            >
              <Presentation className="w-8 h-8 sm:w-10 sm:h-10 text-primary" />
            </motion.div>
            <h1 className="text-2xl sm:text-4xl font-bold glow-text-primary mb-1.5">
              Submit Presentation
            </h1>
            <p className="text-xs sm:text-sm text-muted-foreground">
              Upload your PPT / PDF for AARAMBHATHON <span className="text-primary font-semibold">2.0</span>
            </p>
          </div>

          <div className="flex items-center justify-center gap-2 sm:gap-3">
            {[
              { n: 1, label: "Verify", active: phase === "verify" },
              { n: 2, label: "Upload", active: phase === "upload" || phase === "submitting" },
            ].map((s, i, arr) => {
              const stepNow = phase === "verify" ? 1 : 2;
              const done = s.n < stepNow;
              return (
                <div key={s.n} className="flex items-center gap-2 sm:gap-3">
                  <div className={`flex items-center gap-1.5 ${s.active ? "text-primary" : done ? "text-secondary" : "text-muted-foreground"}`}>
                    <div className={`w-7 h-7 sm:w-8 sm:h-8 rounded-full flex items-center justify-center text-[10px] sm:text-xs font-bold border ${s.active ? "bg-primary/10 border-primary/40 text-primary" : done ? "bg-secondary/10 border-secondary/40 text-secondary" : "bg-card/50 border-border text-muted-foreground"}`}>
                      {done ? "✓" : s.n}
                    </div>
                    <span className="text-[10px] sm:text-xs font-medium">{s.label}</span>
                  </div>
                  {i < arr.length - 1 && <div className={`w-6 sm:w-10 h-px ${done ? "bg-secondary/50" : "bg-border"}`} />}
                </div>
              );
            })}
          </div>

          <AnimatePresence mode="wait">
            {phase === "verify" ? (
              <motion.div key="verify" initial={{ opacity: 0, x: -20 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: 20 }}>
                <Card className="p-5 sm:p-8 bg-card/40 backdrop-blur-sm border-border hover:border-primary/20 transition-colors">
                  <div className="text-center mb-5 sm:mb-6">
                    <div className="w-12 h-12 sm:w-14 sm:h-14 rounded-xl bg-primary/10 flex items-center justify-center mx-auto mb-3">
                      <Lock className="w-5 h-5 sm:w-6 sm:h-6 text-primary" />
                    </div>
                    <h2 className="text-lg sm:text-xl font-bold mb-1">Verify Your Team</h2>
                    <p className="text-[10px] sm:text-xs text-muted-foreground">Enter credentials received during registration</p>
                  </div>
                  <div className="space-y-3">
                    <div>
                      <label className="text-[10px] sm:text-xs text-muted-foreground font-medium mb-1 block">Team ID</label>
                      <Input
                        placeholder="e.g., AARAMBHTS001"
                        value={teamId}
                        onChange={(e) => setTeamId(e.target.value.toUpperCase())}
                        className="font-mono text-sm sm:text-base h-10 sm:h-12"
                      />
                    </div>
                    <div>
                      <label className="text-[10px] sm:text-xs text-muted-foreground font-medium mb-1 block">Passcode</label>
                      <Input
                        type="password"
                        placeholder="Enter passcode"
                        value={password}
                        onChange={(e) => setPassword(e.target.value)}
                        className="font-mono text-sm sm:text-base h-10 sm:h-12"
                      />
                    </div>
                    <Button onClick={handleVerify} disabled={verifying} variant="hero" size="lg" className="w-full text-sm sm:text-base mt-2">
                      {verifying ? "Verifying..." : "Verify & Continue"}
                    </Button>
                  </div>
                </Card>
              </motion.div>
            ) : phase === "already" ? (
              <motion.div key="already" initial={{ opacity: 0, scale: 0.95 }} animate={{ opacity: 1, scale: 1 }}>
                <Card className="p-5 sm:p-8 bg-card/40 backdrop-blur-sm border-accent/20 text-center">
                  <div className="w-14 h-14 sm:w-16 sm:h-16 rounded-full bg-accent/10 border border-accent/30 flex items-center justify-center mx-auto mb-4">
                    <CheckCircle className="w-7 h-7 sm:w-8 sm:h-8 text-accent" />
                  </div>
                  <h2 className="text-lg sm:text-xl font-bold mb-2">Already Submitted</h2>
                  <p className="text-xs sm:text-sm text-muted-foreground mb-1">
                    <span className="text-accent font-bold">{teamData?.team_name}</span> has already submitted.
                  </p>
                  <p className="text-[10px] text-muted-foreground mb-5">Only one submission per team is allowed.</p>
                  <Button onClick={() => navigate("/")} variant="hero" className="text-sm px-6">
                    Back to Home
                  </Button>
                </Card>
              </motion.div>
            ) : (
              <motion.div key="upload" initial={{ opacity: 0, x: 20 }} animate={{ opacity: 1, x: 0 }}>
                <Card className="p-5 sm:p-8 bg-card/40 backdrop-blur-sm border-border hover:border-secondary/20 transition-colors">
                  <div className="flex items-center justify-center mb-5">
                    <div className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-secondary/10 border border-secondary/20">
                      <CheckCircle className="w-3 h-3 text-secondary" />
                      <span className="text-xs font-semibold text-secondary">{teamData?.team_name}</span>
                      <span className="text-[10px] text-muted-foreground">· {teamData?.team_id}</span>
                    </div>
                  </div>

                  {deadline && (
                    <div className={`flex items-center justify-center gap-2 mb-4 px-3 py-2 rounded-lg border text-xs font-semibold ${deadlinePassed ? "border-destructive/40 bg-destructive/10 text-destructive" : "border-primary/30 bg-primary/5 text-primary"}`}>
                      <Timer className="w-3.5 h-3.5" />
                      {deadlinePassed
                        ? "Deadline passed — submissions closed"
                        : `Deadline in ${fmtLeft(secondsLeft ?? 0)} · ${new Date(deadline).toLocaleString()}`}
                    </div>
                  )}

                  <div className="text-center mb-5">
                    <h2 className="text-lg sm:text-xl font-bold mb-1">Upload Your File</h2>
                    <p className="text-[10px] sm:text-xs text-muted-foreground">
                      PDF, PPT, or PPTX · Max <span className="font-semibold text-foreground">5 MB</span> · <span className="text-accent font-semibold">One submission only</span>
                    </p>
                  </div>

                  <div className="space-y-4">
                    <label className={`flex flex-col items-center justify-center gap-3 p-8 sm:p-10 rounded-2xl border-2 border-dashed transition-all group ${submitting ? "opacity-60 pointer-events-none border-border bg-card/20" : fileError ? "border-destructive/50 bg-destructive/5 cursor-pointer" : "border-border bg-card/20 hover:border-primary/40 hover:bg-primary/5 cursor-pointer"}`}>
                      {file ? (
                        <>
                          <div className="w-12 h-12 rounded-xl bg-secondary/10 flex items-center justify-center">
                            <FileText className="w-6 h-6 text-secondary" />
                          </div>
                          <div className="text-center">
                            <span className="text-xs sm:text-sm font-medium text-foreground block truncate max-w-[200px] sm:max-w-[280px]">{file.name}</span>
                            <span className={`text-[10px] ${file.size > MAX_BYTES ? "text-destructive" : "text-primary"}`}>
                              {(file.size / (1024 * 1024)).toFixed(2)} MB / 5 MB
                            </span>
                          </div>
                        </>
                      ) : (
                        <>
                          <div className="w-12 h-12 rounded-xl bg-primary/10 flex items-center justify-center group-hover:bg-primary/20 transition-colors">
                            <Upload className="w-6 h-6 text-primary/60 group-hover:text-primary transition-colors" />
                          </div>
                          <div className="text-center">
                            <span className="text-xs sm:text-sm text-muted-foreground group-hover:text-foreground transition-colors">Tap to select file</span>
                            <span className="text-[10px] text-muted-foreground block mt-0.5">PDF, PPT, PPTX · up to 5 MB</span>
                          </div>
                        </>
                      )}
                      <input
                        type="file"
                        accept=".pdf,.ppt,.pptx"
                        className="hidden"
                        disabled={submitting}
                        onChange={(e) => onPickFile(e.target.files?.[0] || null)}
                      />
                    </label>

                    {fileError && (
                      <p className="text-xs text-destructive text-center font-medium">{fileError}</p>
                    )}
                    {retryHint && (
                      <div className="flex items-center justify-center gap-2 text-xs text-primary text-center font-medium">
                        <RefreshCw className="w-3.5 h-3.5" /> {retryHint}
                      </div>
                    )}

                    <Button
                      onClick={handleSubmit}
                      disabled={submitting || !file || !!fileError || (deadlinePassed && !retryHint)}
                      variant="hero"
                      size="lg"
                      className="w-full text-sm sm:text-base"
                    >
                      {submitting ? (progress === 100 ? "Confirming submission…" : `Uploading ${progress}%`) : retryHint ? "Retry safely" : deadlinePassed ? "Deadline passed" : "Submit Presentation"}
                    </Button>
                    {submitting && (
                      <div className="space-y-2"><Progress value={progress} aria-label="PPT upload progress" /><p className="text-xs text-muted-foreground text-center">{progress === 100 ? 'File transferred · waiting for saved confirmation' : `${progress}% transferred`}</p></div>
                    )}
                  </div>
                </Card>
              </motion.div>
            )}
          </AnimatePresence>
        </motion.div>
      </div>
    </div>
  );
};

export default SubmitPPT;
