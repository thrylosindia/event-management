import { useEffect, useState } from "react";
import { useSearchParams, Link } from "react-router-dom";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { Badge } from "@/components/ui/badge";
import { ArrowLeft, ArrowRight, CheckCircle2, Home, Loader2, MailCheck, ShieldCheck, XCircle } from "lucide-react";
import { toast } from "sonner";

interface Info {
  status: string;
  team_id: string;
  team_name: string | null;
  outgoing_name: string;
  outgoing_roll: string;
  incoming_name: string;
  request_status: string;
  responded_at: string | null;
  note: string | null;
}

/**
 * Outgoing member's consent page.
 * Opened from the email link with ?token=…
 * The member accepts or refuses their removal before coordinators can approve.
 */
const MemberConfirm = () => {
  const [params] = useSearchParams();
  const token = params.get("token") || "";

  const [info, setInfo] = useState<Info | null>(null);
  const [error, setError] = useState("");
  const [note, setNote] = useState("");
  const [busy, setBusy] = useState(false);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [token]);

  const load = async () => {
    setLoading(true);

    if (!token) {
      setError("This confirmation link is missing its code.");
      setLoading(false);
      return;
    }

    const { data, error: err } = await supabase.rpc("get_member_change_confirmation" as any, { _token: token } as any);

    setLoading(false);

    const res = data as any;

    if (err || !res?.success) {
      setError(res?.error || err?.message || "This confirmation link is not valid.");
      return;
    }

    setInfo(res as Info);
  };

  const respond = async (accept: boolean) => {
    setBusy(true);

    const { data, error: err } = await supabase.rpc(
      "respond_member_change_confirmation" as any,
      {
        _token: token,
        _accept: accept,
        _note: note.trim() || null,
      } as any,
    );

    setBusy(false);

    const res = data as any;

    if (err || !res?.success) {
      toast.error(res?.error || err?.message || "Could not record your response");
      return;
    }

    toast.success(accept ? "You confirmed the removal" : "You refused the removal");

    load();
  };

  const responded = !!info && info.status !== "pending";

  const statusLabel =
    info?.status === "confirmed"
      ? "Removal confirmed"
      : info?.status === "refused"
        ? "Removal declined"
        : "Awaiting your response";

  return (
    <main className="relative min-h-screen overflow-hidden bg-background text-foreground">
      {/* ============================================================
          BACKGROUND
      ============================================================ */}
      <div className="pointer-events-none absolute inset-0">
        <div className="absolute left-1/2 top-0 h-[420px] w-[720px] -translate-x-1/2 rounded-full bg-primary/[0.035] blur-[130px]" />

        <div className="absolute inset-x-0 top-0 h-px bg-white/[0.06]" />
      </div>

      {/* ============================================================
          PAGE
      ============================================================ */}
      <div className="relative z-10 flex min-h-screen items-center justify-center px-4 py-10 sm:px-6 sm:py-14 lg:px-8">
        <div className="w-full max-w-5xl">
          {/* ========================================================
              TOP BRAND / BACK
          ======================================================== */}
          <div className="mb-6 flex items-center justify-between">
            <Link
              to="/"
              className="group inline-flex items-center gap-2 text-xs font-medium text-muted-foreground transition-colors hover:text-foreground"
            >
              <ArrowLeft className="h-3.5 w-3.5 transition-transform duration-200 group-hover:-translate-x-0.5" />
              Back to Aarambhathon
            </Link>

            <div className="text-[10px] font-bold uppercase tracking-[0.2em] text-muted-foreground/50">
              Team Confirmation
            </div>
          </div>

          {/* ========================================================
              MAIN PANEL
          ======================================================== */}
          <section className="overflow-hidden rounded-[28px] border border-white/[0.09] bg-card shadow-[0_30px_100px_-50px_rgba(0,0,0,0.8)]">
            {/* Top accent */}
            <div className="h-px w-full bg-primary/50" />

            <div className="grid lg:grid-cols-[0.9fr_1.1fr]">
              {/* ====================================================
                  LEFT — INTRO
              ===================================================== */}
              <div className="border-b border-white/[0.07] p-6 sm:p-9 lg:border-b-0 lg:border-r lg:p-11">
                <div className="flex h-11 w-11 items-center justify-center rounded-2xl border border-white/[0.09] bg-white/[0.035] text-primary">
                  <MailCheck className="h-5 w-5" />
                </div>

                <p className="mt-7 text-[10px] font-bold uppercase tracking-[0.22em] text-primary">
                  Your consent is required
                </p>

                <h1 className="mt-3 text-3xl font-black leading-[1.04] tracking-[-0.04em] text-white sm:text-4xl">
                  Team change
                  <br />
                  confirmation
                </h1>

                <p className="mt-5 max-w-md text-sm leading-6 text-white/45 sm:text-base sm:leading-7">
                  Your team leader has requested to replace you as a registered participant. Please review the request
                  carefully before choosing whether you agree.
                </p>

                {/* Simple information points */}
                <div className="mt-9 space-y-4 border-t border-white/[0.07] pt-7">
                  <div>
                    <p className="text-[10px] font-bold uppercase tracking-[0.16em] text-white/25">Your decision</p>

                    <p className="mt-1 text-sm leading-6 text-white/55">
                      Your response will be recorded and shared with the event coordinators.
                    </p>
                  </div>

                  <div>
                    <p className="text-[10px] font-bold uppercase tracking-[0.16em] text-white/25">Important</p>

                    <p className="mt-1 text-sm leading-6 text-white/55">
                      The replacement is not completed until the required review and approval process is finished.
                    </p>
                  </div>
                </div>
              </div>

              {/* ====================================================
                  RIGHT — REQUEST
              ===================================================== */}
              <div className="p-5 sm:p-8 lg:p-11">
                {/* Loading */}
                {loading && (
                  <div className="flex min-h-[360px] flex-col items-center justify-center text-center">
                    <div className="flex h-12 w-12 items-center justify-center rounded-2xl border border-white/[0.08] bg-white/[0.025]">
                      <Loader2 className="h-5 w-5 animate-spin text-primary" />
                    </div>

                    <p className="mt-5 text-sm font-semibold text-white">Loading your request</p>

                    <p className="mt-1 text-xs text-white/35">Please wait while we verify your confirmation link.</p>
                  </div>
                )}

                {/* Error */}
                {!loading && error && (
                  <div className="flex min-h-[360px] flex-col items-center justify-center text-center">
                    <div className="flex h-14 w-14 items-center justify-center rounded-2xl border border-destructive/20 bg-destructive/[0.06] text-destructive">
                      <XCircle className="h-6 w-6" />
                    </div>

                    <p className="mt-5 text-lg font-bold text-white">Unable to verify request</p>

                    <p className="mx-auto mt-2 max-w-sm text-sm leading-6 text-white/45">{error}</p>

                    <Link to="/" className="mt-6">
                      <Button variant="outline" className="rounded-xl">
                        <Home className="mr-2 h-4 w-4" />
                        Back to site
                      </Button>
                    </Link>
                  </div>
                )}

                {/* Valid request */}
                {!loading && !error && info && (
                  <div>
                    {/* Request header */}
                    <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
                      <div>
                        <p className="text-[10px] font-bold uppercase tracking-[0.2em] text-primary">
                          Replacement request
                        </p>

                        <h2 className="mt-2 text-2xl font-black tracking-[-0.025em] text-white sm:text-3xl">
                          Review the details
                        </h2>
                      </div>

                      <Badge
                        variant={
                          info.status === "confirmed"
                            ? "default"
                            : info.status === "refused"
                              ? "destructive"
                              : "outline"
                        }
                        className="w-fit rounded-full px-3 py-1 text-[10px] font-semibold uppercase tracking-wider"
                      >
                        {statusLabel}
                      </Badge>
                    </div>

                    {/* =================================================
                        REQUEST SUMMARY
                    ================================================== */}
                    <div className="mt-7 overflow-hidden rounded-2xl border border-white/[0.08] bg-white/[0.02]">
                      {/* Team */}
                      <div className="border-b border-white/[0.07] px-5 py-5 sm:px-6">
                        <p className="text-[10px] font-bold uppercase tracking-[0.16em] text-white/25">Team</p>

                        <div className="mt-1.5 flex flex-col gap-1 sm:flex-row sm:items-baseline sm:gap-2">
                          <span className="text-base font-bold text-white sm:text-lg">
                            {info.team_name || info.team_id}
                          </span>

                          <span className="font-mono text-[10px] text-white/25">{info.team_id}</span>
                        </div>
                      </div>

                      {/* People */}
                      <div className="grid sm:grid-cols-2">
                        <div className="border-b border-white/[0.07] px-5 py-5 sm:border-b-0 sm:border-r sm:px-6">
                          <p className="text-[10px] font-bold uppercase tracking-[0.16em] text-white/25">
                            You are being removed
                          </p>

                          <p className="mt-2 text-base font-bold text-white">{info.outgoing_name}</p>

                          {info.outgoing_roll && (
                            <p className="mt-1 text-xs text-white/35">Roll {info.outgoing_roll}</p>
                          )}
                        </div>

                        <div className="px-5 py-5 sm:px-6">
                          <p className="text-[10px] font-bold uppercase tracking-[0.16em] text-white/25">
                            Proposed replacement
                          </p>

                          <p className="mt-2 text-base font-bold text-white">{info.incoming_name}</p>

                          <p className="mt-1 text-xs text-white/35">Incoming participant</p>
                        </div>
                      </div>
                    </div>

                    {/* =================================================
                        RESPONDED STATE
                    ================================================== */}
                    {responded ? (
                      <div className="mt-6 rounded-2xl border border-white/[0.08] bg-white/[0.02] p-6 text-center sm:p-8">
                        <div
                          className={`mx-auto flex h-14 w-14 items-center justify-center rounded-2xl border ${
                            info.status === "confirmed"
                              ? "border-primary/20 bg-primary/[0.06] text-primary"
                              : "border-destructive/20 bg-destructive/[0.06] text-destructive"
                          }`}
                        >
                          {info.status === "confirmed" ? (
                            <CheckCircle2 className="h-6 w-6" />
                          ) : (
                            <XCircle className="h-6 w-6" />
                          )}
                        </div>

                        <h3 className="mt-5 text-lg font-bold text-white">
                          {info.status === "confirmed" ? "Removal confirmed" : "Removal declined"}
                        </h3>

                        <p className="mx-auto mt-2 max-w-md text-sm leading-6 text-white/45">
                          {info.status === "confirmed"
                            ? "You confirmed that you agree to be removed from this team. The coordinator will finish the review."
                            : "You refused this removal. Your team roster stays unchanged unless you respond otherwise with the coordinator."}
                        </p>

                        {info.note && (
                          <div className="mx-auto mt-5 max-w-md rounded-xl border border-white/[0.07] bg-black/10 px-4 py-3 text-left">
                            <p className="text-[10px] font-bold uppercase tracking-[0.15em] text-white/25">Your note</p>

                            <p className="mt-1.5 text-xs leading-5 text-white/45">{info.note}</p>
                          </div>
                        )}

                        <Link to="/" className="mt-6 inline-block">
                          <Button variant="outline" className="rounded-xl">
                            <Home className="mr-2 h-4 w-4" />
                            Back to site
                          </Button>
                        </Link>
                      </div>
                    ) : (
                      <>
                        {/* =================================================
                            CONSEQUENCES
                        ================================================== */}
                        <div className="mt-6 rounded-2xl border border-white/[0.08] bg-white/[0.02] p-5 sm:p-6">
                          <div className="flex items-start gap-3">
                            <div className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-white/[0.08] bg-white/[0.03] text-white/50">
                              <ShieldCheck className="h-4 w-4" />
                            </div>

                            <div>
                              <p className="text-sm font-bold text-white">What confirming means</p>

                              <ul className="mt-3 space-y-2.5 text-xs leading-5 text-white/45 sm:text-sm">
                                <li className="flex gap-2.5">
                                  <span className="mt-2 h-1 w-1 shrink-0 rounded-full bg-white/30" />
                                  <span>You will no longer be part of this team or the event.</span>
                                </li>

                                <li className="flex gap-2.5">
                                  <span className="mt-2 h-1 w-1 shrink-0 rounded-full bg-white/30" />
                                  <span>Your entry pass, attendance and certificate for this team are cancelled.</span>
                                </li>

                                <li className="flex gap-2.5">
                                  <span className="mt-2 h-1 w-1 shrink-0 rounded-full bg-white/30" />
                                  <span>This action cannot be undone once the coordinator approves it.</span>
                                </li>
                              </ul>
                            </div>
                          </div>
                        </div>

                        {/* =================================================
                            NOTE
                        ================================================== */}
                        <div className="mt-6">
                          <div className="mb-2.5 flex items-end justify-between gap-3">
                            <div>
                              <p className="text-sm font-bold text-white">Add a note</p>

                              <p className="mt-0.5 text-xs text-white/30">Optional message for the coordinator</p>
                            </div>

                            <span className="text-[10px] text-white/20">{note.length}/500</span>
                          </div>

                          <Textarea
                            placeholder="Add any relevant note or context here..."
                            value={note}
                            onChange={(e) => setNote(e.target.value)}
                            maxLength={500}
                            className="min-h-[110px] resize-none rounded-2xl border-white/[0.09] bg-white/[0.025] text-sm text-white placeholder:text-white/20 focus:border-primary/40 focus:ring-primary/10"
                          />
                        </div>

                        {/* =================================================
                            ACTIONS
                        ================================================== */}
                        <div className="mt-6 grid gap-3 sm:grid-cols-2">
                          <Button
                            disabled={busy}
                            onClick={() => respond(true)}
                            className="group h-12 rounded-xl font-semibold"
                          >
                            {busy ? (
                              <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                            ) : (
                              <CheckCircle2 className="mr-2 h-4 w-4" />
                            )}
                            Yes, remove me
                            {!busy && (
                              <ArrowRight className="ml-auto h-4 w-4 opacity-60 transition-transform duration-200 group-hover:translate-x-0.5" />
                            )}
                          </Button>

                          <Button
                            disabled={busy}
                            variant="outline"
                            onClick={() => respond(false)}
                            className="h-12 rounded-xl border-white/[0.1] bg-transparent font-semibold text-white/70 hover:bg-white/[0.04] hover:text-white"
                          >
                            <XCircle className="mr-2 h-4 w-4" />
                            No, I do not agree
                          </Button>
                        </div>

                        <p className="mt-4 text-center text-[10px] leading-5 text-white/20">
                          Choose carefully. Your response will be recorded for the team change request.
                        </p>
                      </>
                    )}
                  </div>
                )}
              </div>
            </div>
          </section>

          {/* Bottom branding */}
          <p className="mt-5 text-center text-[10px] uppercase tracking-[0.16em] text-muted-foreground/30">
            Aarambhathon · Team Management
          </p>
        </div>
      </div>
    </main>
  );
};

export default MemberConfirm;
