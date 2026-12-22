import { useEffect, useMemo, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { AnimatePresence, motion } from "framer-motion";
import { QRCodeSVG } from "qrcode.react";

import {
  BadgeCheck,
  Check,
  CircleCheck,
  Copy,
  Download,
  Fingerprint,
  QrCode,
  RefreshCw,
  ScanLine,
  Share2,
  Sparkles,
  UserRound,
} from "lucide-react";

import { supabase } from "@/integrations/supabase/client";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import QrCameraScanner from "@/components/QrCameraScanner";
import { toast } from "@/hooks/use-toast";
import logo from "@/assets/aarambhathon-logo.png";

type PublicRound = {
  round: number;
  total: number;
  max_total: number;
};

type PublicMarks = {
  released: boolean;
  is_final?: boolean;
  total?: number;
  max_total?: number;
  rounds?: PublicRound[];
};

type PublicMemberDetail = {
  name?: string | null;
  role?: string | null;
  photo_url?: string | null;
  roll?: string | null;
  course?: string | null;
  branch?: string | null;
  university_name?: string | null;
};

type Verified = {
  member_id: string;
  member_name: string;
  team_id: string;
  certificate_url: string | null;
  certificate_issued_at: string | null;

  team_name?: string | null;
  is_finalist?: boolean | null;
  is_winner?: boolean | null;
  winner_rank?: number | null;
  room_number?: string | null;
  marks?: number | null;

  participant_photo_url?: string | null;
  participant_detail?: PublicMemberDetail | null;
  publicMarks?: PublicMarks | null;
};

const safeDate = (value: string) =>
  new Date(value).toLocaleDateString("en-IN", {
    day: "2-digit",
    month: "long",
    year: "numeric",
  });

const getInitials = (name: string) => {
  const parts = name.trim().split(/\s+/).filter(Boolean);

  if (!parts.length) return "?";
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();

  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
};

/* ------------------------------------------------------------------
   WHY VERIFY
------------------------------------------------------------------- */

const whyVerify = [
  {
    number: "01",
    title: "Official Registry",
    description: "Every credential is checked directly against the official AARAMBHATHON verification registry.",
    tone: "primary",
    icon: Fingerprint,
  },
  {
    number: "02",
    title: "QR Verification",
    description: "Scan the certificate QR code to instantly open its unique verification record.",
    tone: "secondary",
    icon: QrCode,
  },
  {
    number: "03",
    title: "Credential Status",
    description: "Confirm participant identity, team details, certificate status and event standing.",
    tone: "accent",
    icon: CircleCheck,
  },
  {
    number: "04",
    title: "Public Results",
    description: "Released round-wise results and finalist or winner information can be verified here.",
    tone: "secondary",
    icon: Sparkles,
  },
];

const toneClass: Record<string, string> = {
  primary: "bg-primary",
  secondary: "bg-secondary",
  accent: "bg-accent",
};

const toneTextClass: Record<string, string> = {
  primary: "text-primary",
  secondary: "text-secondary",
  accent: "text-accent",
};

const toneBorderClass: Record<string, string> = {
  primary: "border-primary/20",
  secondary: "border-secondary/20",
  accent: "border-accent/20",
};

const toneGlowClass: Record<string, string> = {
  primary: "shadow-[0_0_35px_-20px_hsl(var(--primary)/0.75)] hover:shadow-[0_12px_45px_-24px_hsl(var(--primary)/0.8)]",
  secondary:
    "shadow-[0_0_35px_-20px_hsl(var(--secondary)/0.65)] hover:shadow-[0_12px_45px_-24px_hsl(var(--secondary)/0.75)]",
  accent: "shadow-[0_0_35px_-20px_hsl(var(--accent)/0.65)] hover:shadow-[0_12px_45px_-24px_hsl(var(--accent)/0.75)]",
};

const Verify = () => {
  const [searchParams] = useSearchParams();

  const [uid, setUid] = useState(searchParams.get("id") || "");
  const [searchedId, setSearchedId] = useState("");
  const [loading, setLoading] = useState(false);
  const [checked, setChecked] = useState(false);
  const [result, setResult] = useState<Verified | null>(null);
  const [scanning, setScanning] = useState(false);

  /* ================================================================
     VERIFY
  ================================================================= */

  const runVerify = async (idRaw?: string) => {
    const id = (idRaw ?? uid).trim().toUpperCase();

    if (!id) {
      toast({
        title: "Unique ID required",
        description: "Enter the Unique ID printed on the AARAMBHATHON certificate.",
        variant: "destructive",
      });
      return;
    }

    setUid(id);
    setSearchedId(id);
    setLoading(true);
    setChecked(false);
    setResult(null);

    try {
      const { data: member, error: memberError } = await supabase.rpc("verify_member_lookup" as any, { _member_id: id });

      if (memberError) throw memberError;

      if (member) {
        const m = member as any;

        const [{ data: team }, { data: marks }] = await Promise.all([
          supabase
            .from("public_teams" as any)
            .select("team_name, is_finalist, is_winner, winner_rank, room_number, marks, member_details")
            .eq("team_id", m.team_id)
            .maybeSingle(),

          supabase.rpc("public_team_marks" as any, {
            _team_id: m.team_id,
          }),
        ]);

        const teamData = team as any;

        const memberDetails: PublicMemberDetail[] = Array.isArray(teamData?.member_details)
          ? teamData.member_details
          : [];

        const normalizedMemberName = String(m.member_name || "")
          .trim()
          .toLowerCase();

        const participantDetail =
          memberDetails.find(
            (detail) =>
              String(detail?.name || "")
                .trim()
                .toLowerCase() === normalizedMemberName,
          ) ||
          memberDetails.find((detail) => {
            const detailName = String(detail?.name || "")
              .trim()
              .toLowerCase();

            return detailName.includes(normalizedMemberName) || normalizedMemberName.includes(detailName);
          }) ||
          null;

        const publicMarks = marks && (marks as any).success && (marks as any).released ? (marks as PublicMarks) : null;

        setResult({
          ...m,
          ...(teamData || {}),
          participant_detail: participantDetail,
          participant_photo_url: participantDetail?.photo_url || null,
          publicMarks,
        });
      }
    } catch {
      toast({
        title: "Verification unavailable",
        description: "Please check your connection and try again.",
        variant: "destructive",
      });
    } finally {
      setLoading(false);
      setChecked(true);
    }
  };

  useEffect(() => {
    const id = searchParams.get("id");

    if (id) {
      void runVerify(id);
    }

    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  /* ================================================================
     DERIVED DATA
  ================================================================= */

  const shareUrl = result ? `${window.location.origin}/verify?id=${encodeURIComponent(result.member_id)}` : "";

  const rounds = result?.publicMarks?.rounds || [];

  const total = Number(result?.publicMarks?.total || 0);
  const maxTotal = Number(result?.publicMarks?.max_total || 0);

  const percentage = maxTotal > 0 ? Math.round((total / maxTotal) * 100) : null;

  const standing = result?.winner_rank
    ? `Rank ${result.winner_rank}`
    : result?.is_finalist
      ? "Finalist"
      : "Participant";

  const standingLabel = result?.winner_rank ? "Winner" : result?.is_finalist ? "Finalist" : "Participant";

  const credentialStatus = result?.certificate_url ? "Certificate issued" : "Registered participant";

  const participantInitials = result ? getInitials(result.member_name) : "?";

  const participantImage = result?.participant_photo_url || null;

  const details = useMemo(() => {
    if (!result) return [];

    return [
      {
        label: "Member ID",
        value: result.member_id,
        tone: "primary",
      },
      {
        label: "Team ID",
        value: result.team_id,
        tone: "secondary",
      },
      ...(result.team_name
        ? [
            {
              label: "Team Name",
              value: result.team_name,
              tone: "accent",
            },
          ]
        : []),
      {
        label: "Standing",
        value: standing,
        tone: result.winner_rank ? "accent" : result.is_finalist ? "secondary" : "primary",
      },
      {
        label: "Credential",
        value: credentialStatus,
        tone: "primary",
      },
      ...(result.participant_detail?.roll
        ? [
            {
              label: "Roll Number",
              value: result.participant_detail.roll,
              tone: "secondary",
            },
          ]
        : []),
      ...(result.participant_detail?.university_name ? [{ label: "University", value: result.participant_detail.university_name }] : []),
      ...(result.participant_detail?.course
        ? [
            {
              label: "Course",
              value: result.participant_detail.course,
              tone: "accent",
            },
          ]
        : []),
      ...(result.participant_detail?.branch
        ? [
            {
              label: "Branch",
              value: result.participant_detail.branch,
              tone: "primary",
            },
          ]
        : []),
      ...(result.room_number
        ? [
            {
              label: "Assigned Room",
              value: result.room_number,
              tone: "secondary",
            },
          ]
        : []),
      ...(result.certificate_issued_at
        ? [
            {
              label: "Issued On",
              value: safeDate(result.certificate_issued_at),
              tone: "accent",
            },
          ]
        : []),
    ];
  }, [result, standing, credentialStatus]);

  /* ================================================================
     ACTIONS
  ================================================================= */

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(shareUrl);

      toast({
        title: "Verification link copied",
        description: "The official verification link is now on your clipboard.",
      });
    } catch {
      toast({
        title: "Copy unavailable",
        description: shareUrl,
      });
    }
  };

  const share = async () => {
    if (navigator.share) {
      try {
        await navigator.share({
          title: "AARAMBHATHON verified credential",
          url: shareUrl,
        });

        return;
      } catch {
        return;
      }
    }

    await copy();
  };

  /* ================================================================
     UI
  ================================================================= */

  return (
    <div className="relative min-h-screen overflow-hidden bg-background">
      {/* No grid overlay intentionally. */}

      <main className="relative z-10 px-4 py-8 sm:px-6 sm:py-12 lg:py-16">
        <div className="mx-auto max-w-6xl">
          {/* ========================================================
              HEADER
          ========================================================= */}

          <motion.header
            initial={{ opacity: 0, y: -15 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.5 }}
            className="mb-8 text-center sm:mb-10"
          >
            <img
              src={logo}
              alt="AARAMBHATHON"
              className="mx-auto mb-5 h-14 w-auto object-contain drop-shadow-[0_0_20px_hsl(var(--primary)/0.16)] sm:h-16"
            />

            <p className="mb-2 text-[10px] font-bold uppercase tracking-[0.35em] text-primary sm:text-xs">
              Credential Verification
            </p>

            <h1 className="text-3xl font-black tracking-tight glow-text-primary sm:text-5xl lg:text-6xl">
              Verify AARAMBHATHON
            </h1>

            <p className="mx-auto mt-4 max-w-2xl text-sm leading-relaxed text-muted-foreground sm:text-base">
              Verify an official participant credential using the Unique ID printed on the certificate or scan its QR
              code.
            </p>
          </motion.header>

          {/* ========================================================
              MAIN VERIFICATION CARD
          ========================================================= */}

          <motion.section
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.08, duration: 0.55 }}
            className="overflow-hidden rounded-3xl border border-border/70 bg-card/35 shadow-[0_35px_110px_-55px_hsl(var(--primary)/0.35)] backdrop-blur-xl"
          >
            {/* HEADER */}

            <div className="border-b border-border/60 px-5 py-5 sm:px-8">
              <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
                <div>
                  <p className="text-[9px] font-bold uppercase tracking-[0.3em] text-primary">Official Verification</p>

                  <h2 className="mt-1 text-xl font-bold sm:text-2xl">Check a credential</h2>

                  <p className="mt-1 text-xs text-muted-foreground sm:text-sm">
                    Enter the Unique ID exactly as printed on the certificate.
                  </p>
                </div>

                <div className="hidden items-center gap-2 rounded-full border border-border bg-background/40 px-4 py-2 sm:flex">
                  <CircleCheck className="h-3.5 w-3.5 text-primary" />

                  <span className="text-[9px] font-bold uppercase tracking-[0.2em] text-muted-foreground">
                    AARAMBHATHON 2.0
                  </span>
                </div>
              </div>
            </div>

            {/* SEARCH */}

            <div className="px-5 py-6 sm:px-8 sm:py-7">
              <form
                onSubmit={(event) => {
                  event.preventDefault();
                  void runVerify();
                }}
                className="grid gap-3 lg:grid-cols-[minmax(0,1fr)_auto_auto]"
              >
                <div className="relative">
                  <span className="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 font-mono text-sm font-bold text-primary">
                    #
                  </span>

                  <Input
                    aria-label="Unique ID"
                    placeholder="AARAMBHKM001-482"
                    value={uid}
                    onChange={(event) => setUid(event.target.value.toUpperCase())}
                    className="h-13 rounded-xl border-border/70 bg-background/55 pl-10 font-mono text-sm tracking-wider shadow-none"
                  />
                </div>

                <Button
                  type="button"
                  variant="outline"
                  className="h-13 rounded-xl px-5"
                  onClick={() => setScanning((value) => !value)}
                >
                  <ScanLine className="mr-2 h-4 w-4" />

                  {scanning ? "Close Scanner" : "Scan QR"}
                </Button>

                <Button type="submit" variant="hero" className="h-13 rounded-xl px-8" disabled={loading}>
                  {loading ? (
                    <span className="mr-2 h-4 w-4 animate-spin rounded-full border-2 border-current border-t-transparent" />
                  ) : (
                    <CircleCheck className="mr-2 h-4 w-4" />
                  )}

                  {loading ? "Verifying…" : "Verify"}
                </Button>
              </form>

              {/* SCANNER */}

              <AnimatePresence>
                {scanning && (
                  <motion.div
                    initial={{
                      opacity: 0,
                      height: 0,
                      marginTop: 0,
                    }}
                    animate={{
                      opacity: 1,
                      height: "auto",
                      marginTop: 16,
                    }}
                    exit={{
                      opacity: 0,
                      height: 0,
                      marginTop: 0,
                    }}
                    className="overflow-hidden"
                  >
                    <div className="overflow-hidden rounded-2xl border border-primary/20 bg-background">
                      <QrCameraScanner
                        onResult={(text) => {
                          let id = text.trim();

                          try {
                            id = new URL(text).searchParams.get("id") || id;
                          } catch {
                            // Plain QR value.
                          }

                          setScanning(false);
                          setUid(id.toUpperCase());
                          void runVerify(id);
                        }}
                      />
                    </div>
                  </motion.div>
                )}
              </AnimatePresence>

              <AnimatePresence mode="wait">
                {/* ==================================================
                    VERIFIED
                ================================================== */}

                {checked && result && (
                  <motion.div
                    key="verified"
                    initial={{ opacity: 0, y: 18 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0 }}
                    transition={{ duration: 0.45 }}
                    className="mt-7 overflow-hidden rounded-2xl border border-border/70 bg-background/40"
                  >
                    {/* PARTICIPANT HEADER */}

                    <div className="relative overflow-hidden border-b border-border/60 px-5 py-6 sm:px-7 sm:py-8">
                      <div className="absolute right-[-100px] top-[-100px] h-64 w-64 rounded-full bg-primary/[0.025] blur-3xl" />

                      <div className="relative flex flex-col gap-6 sm:flex-row sm:items-center sm:justify-between">
                        <div className="flex min-w-0 items-center gap-4 sm:gap-5">
                          {/* SMALL CIRCULAR AVATAR */}

                          <div className="relative h-[72px] w-[72px] shrink-0 sm:h-[78px] sm:w-[78px]">
                            <div className="absolute inset-0 rounded-full bg-gradient-to-br from-primary/40 via-border to-secondary/25 p-[2px]">
                              <div className="h-full w-full overflow-hidden rounded-full bg-card">
                                {participantImage ? (
                                  <img
                                    src={participantImage}
                                    alt={result.member_name}
                                    loading="eager"
                                    decoding="async"
                                    className="h-full w-full rounded-full object-cover"
                                    onError={(event) => {
                                      event.currentTarget.style.display = "none";

                                      const fallback = event.currentTarget.nextElementSibling as HTMLElement | null;

                                      if (fallback) {
                                        fallback.style.display = "flex";
                                      }
                                    }}
                                  />
                                ) : null}

                                <div
                                  className={`h-full w-full items-center justify-center rounded-full bg-gradient-to-br from-primary/10 via-card to-secondary/10 ${
                                    participantImage ? "hidden" : "flex"
                                  }`}
                                >
                                  <UserRound className="h-7 w-7 text-primary/60" />
                                </div>
                              </div>
                            </div>

                            <div className="absolute bottom-0 right-0 grid h-7 w-7 place-items-center rounded-full border-[3px] border-background bg-primary text-primary-foreground">
                              <BadgeCheck className="h-3.5 w-3.5" />
                            </div>
                          </div>

                          <div className="min-w-0">
                            <div className="mb-1.5 flex flex-wrap items-center gap-2">
                              <p className="text-[9px] font-bold uppercase tracking-[0.3em] text-primary">
                                Credential Verified
                              </p>

                              <span className="h-1 w-1 rounded-full bg-primary/50" />

                              <span className="text-[9px] font-bold uppercase tracking-[0.2em] text-muted-foreground">
                                Official Record
                              </span>
                            </div>

                            <h2 className="truncate text-2xl font-black tracking-tight sm:text-4xl">
                              {result.member_name}
                            </h2>

                            <div className="mt-2 flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
                              <span>{result.team_name || result.team_id}</span>

                              <span className="text-border">•</span>

                              <span>{standingLabel}</span>
                            </div>
                          </div>
                        </div>

                        {/* STATUS */}

                        <div className="flex shrink-0 items-center gap-3 rounded-xl border border-primary/15 bg-primary/[0.025] px-4 py-3">
                          <div className="grid h-8 w-8 place-items-center rounded-lg bg-primary/[0.08]">
                            <BadgeCheck className="h-4 w-4 text-primary" />
                          </div>

                          <div>
                            <p className="text-[9px] font-bold uppercase tracking-wider text-primary">Status</p>

                            <p className="text-sm font-bold">Verified</p>
                          </div>
                        </div>
                      </div>
                    </div>

                    {/* ==================================================
                        DETAILS + QR
                    ================================================== */}

                    <div className="grid items-start gap-6 p-5 sm:p-7 lg:grid-cols-[minmax(0,1fr)_230px]">
                      {/* LEFT CONTENT */}

                      <div className="min-w-0">
                        <div className="mb-5">
                          <p className="text-[9px] font-bold uppercase tracking-[0.3em] text-primary">
                            Credential Information
                          </p>

                          <h3 className="mt-1 text-lg font-bold">Participant record</h3>
                        </div>

                        {/* DETAILS */}

                        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                          {details.map((item, index) => (
                            <motion.div
                              key={item.label}
                              initial={{
                                opacity: 0,
                                y: 8,
                              }}
                              animate={{
                                opacity: 1,
                                y: 0,
                              }}
                              transition={{
                                delay: index * 0.04,
                              }}
                              whileHover={{
                                y: -3,
                              }}
                              className={`group rounded-xl border border-border bg-card/25 p-4 transition-all duration-300 hover:border-border/90 hover:bg-card/40 ${toneGlowClass[item.tone]}`}
                            >
                              <div className={`mb-3 h-1 w-9 rounded-full opacity-75 ${toneClass[item.tone]}`} />

                              <p className="text-[9px] font-bold uppercase tracking-wider text-muted-foreground">
                                {item.label}
                              </p>

                              <p
                                className={`mt-1.5 break-words font-mono text-xs font-bold leading-relaxed ${toneTextClass[item.tone]}`}
                              >
                                {item.value}
                              </p>
                            </motion.div>
                          ))}
                        </div>

                        {/* ==================================================
                            VERIFICATION SUMMARY
                        ================================================== */}

                        <div className="mt-5 rounded-xl border border-border bg-card/20 p-4">
                          <div className="flex items-start gap-3">
                            <div className="grid h-9 w-9 shrink-0 place-items-center rounded-lg bg-secondary/10">
                              <BadgeCheck className="h-4 w-4 text-secondary" />
                            </div>

                            <div className="min-w-0">
                              <p className="text-xs font-bold">Registry match confirmed</p>

                              <p className="mt-1 text-xs leading-relaxed text-muted-foreground">
                                This credential corresponds to the participant record currently available through the
                                official AARAMBHATHON public verification registry.
                              </p>
                            </div>
                          </div>
                        </div>

                        {/* ==================================================
                            PERFORMANCE
                        ================================================== */}

                        {result.publicMarks?.released && rounds.length > 0 ? (
                          <div className="mt-7 border-t border-border/60 pt-6">
                            <div className="mb-5 flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
                              <div>
                                <p className="text-[9px] font-bold uppercase tracking-[0.28em] text-primary">
                                  Released Performance
                                </p>

                                <h3 className="mt-1 text-lg font-bold">Round-wise result</h3>
                              </div>

                              {percentage !== null && (
                                <div className="flex items-end justify-between gap-4 sm:block sm:text-right">
                                  <div>
                                    <p className="font-mono text-3xl font-black text-primary">{percentage}%</p>

                                    <p className="text-[9px] text-muted-foreground">
                                      {total} / {maxTotal}
                                    </p>
                                  </div>

                                  <div className="hidden text-right sm:hidden">
                                    <span />
                                  </div>
                                </div>
                              )}
                            </div>

                            {/* PERFORMANCE SUMMARY */}

                            <div className="mb-4 grid grid-cols-2 gap-3">
                              <div className="rounded-xl border border-border bg-card/25 p-4">
                                <p className="text-[9px] font-bold uppercase tracking-wider text-muted-foreground">
                                  Rounds Released
                                </p>

                                <p className="mt-2 font-mono text-xl font-black">{rounds.length}</p>
                              </div>

                              <div className="rounded-xl border border-border bg-card/25 p-4">
                                <p className="text-[9px] font-bold uppercase tracking-wider text-muted-foreground">
                                  Total Score
                                </p>

                                <p className="mt-2 font-mono text-xl font-black">
                                  {total}
                                  <span className="text-sm text-muted-foreground"> / {maxTotal}</span>
                                </p>
                              </div>
                            </div>

                            <div className="space-y-3">
                              {rounds.map((round, index) => {
                                const value =
                                  round.max_total > 0
                                    ? Math.min(100, Math.round((round.total / round.max_total) * 100))
                                    : 0;

                                const fill =
                                  index % 3 === 1 ? "bg-secondary" : index % 3 === 2 ? "bg-accent" : "bg-primary";

                                return (
                                  <motion.div
                                    key={round.round}
                                    initial={{
                                      opacity: 0,
                                      y: 8,
                                    }}
                                    animate={{
                                      opacity: 1,
                                      y: 0,
                                    }}
                                    transition={{
                                      delay: index * 0.06,
                                    }}
                                    className={`rounded-xl border border-border bg-card/20 p-4 ${
                                      toneGlowClass[
                                        index % 3 === 0 ? "primary" : index % 3 === 1 ? "secondary" : "accent"
                                      ]
                                    }`}
                                  >
                                    <div className="mb-3 flex items-center justify-between">
                                      <div className="flex items-center gap-2.5">
                                        <div className="grid h-7 w-7 place-items-center rounded-lg border border-border bg-background/50">
                                          <span className="font-mono text-[9px] font-bold text-muted-foreground">
                                            {String(round.round).padStart(2, "0")}
                                          </span>
                                        </div>

                                        <span className="text-xs font-bold">
                                          Round {String(round.round).padStart(2, "0")}
                                        </span>
                                      </div>

                                      <span className="font-mono text-xs font-bold text-foreground">
                                        {round.total}
                                        <span className="mx-1.5 text-muted-foreground">/</span>
                                        <span className="text-muted-foreground">{round.max_total}</span>
                                      </span>
                                    </div>

                                    <div className="h-1.5 overflow-hidden rounded-full bg-muted/70">
                                      <motion.div
                                        initial={{
                                          width: 0,
                                        }}
                                        animate={{
                                          width: `${value}%`,
                                        }}
                                        transition={{
                                          duration: 0.75,
                                          ease: "easeOut",
                                        }}
                                        className={`h-full rounded-full opacity-90 ${fill}`}
                                      />
                                    </div>
                                  </motion.div>
                                );
                              })}
                            </div>
                          </div>
                        ) : (
                          <div className="mt-6 rounded-xl border border-border bg-card/20 p-4">
                            <div className="flex items-start gap-3">
                              <div className="grid h-9 w-9 shrink-0 place-items-center rounded-lg bg-primary/10">
                                <CircleCheck className="h-4 w-4 text-primary" />
                              </div>

                              <div>
                                <p className="text-xs font-bold">Performance results are not publicly released</p>

                                <p className="mt-1 text-xs leading-relaxed text-muted-foreground">
                                  Results will appear here when officially released by the event team.
                                </p>
                              </div>
                            </div>
                          </div>
                        )}
                      </div>

                      {/* ==================================================
                          QR PANEL
                      ================================================== */}

                      <aside className="self-start rounded-2xl border border-border bg-card/25 p-4 shadow-[0_0_40px_-30px_hsl(var(--secondary)/0.5)]">
                        <div className="mb-4">
                          <p className="text-[9px] font-bold uppercase tracking-[0.27em] text-primary">
                            Registry Proof
                          </p>

                          <div className="mt-1 flex items-center gap-2">
                            <QrCode className="h-4 w-4 text-secondary" />

                            <h3 className="text-sm font-bold">Verification QR</h3>
                          </div>
                        </div>

                        <div className="flex justify-center">
                          <div className="rounded-xl bg-white p-3 shadow-[0_0_26px_hsl(var(--secondary)/0.08)]">
                            <QRCodeSVG value={shareUrl} size={148} level="H" bgColor="#ffffff" fgColor="#000000" />
                          </div>
                        </div>

                        <div className="mt-4 rounded-xl border border-border bg-background/45 p-4 text-center">
                          <div className="mx-auto mb-2 grid h-8 w-8 place-items-center rounded-lg bg-secondary/10">
                            <ScanLine className="h-4 w-4 text-secondary" />
                          </div>

                          <p className="text-xs font-bold leading-relaxed">
                            Scan to open the official verification record.
                          </p>

                          <p className="mt-2 break-all font-mono text-[8px] leading-relaxed text-muted-foreground">
                            {shareUrl}
                          </p>
                        </div>

                        <div className="mt-3 flex items-center justify-center gap-2 rounded-lg border border-border/60 bg-card/30 px-3 py-2">
                          <CircleCheck className="h-3 w-3 text-secondary" />

                          <span className="text-[8px] font-bold uppercase tracking-[0.18em] text-muted-foreground">
                            Unique credential record
                          </span>
                        </div>
                      </aside>
                    </div>

                    {/* ACTION FOOTER */}

                    <div className="border-t border-border/60 bg-card/20 px-5 py-5 sm:px-7">
                      <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
                        <div>
                          <div className="flex items-center gap-2">
                            <CircleCheck className="h-4 w-4 text-secondary" />

                            <p className="text-sm font-bold">Credential successfully verified</p>
                          </div>

                          <p className="mt-1 text-xs text-muted-foreground">
                            This verification record is associated with the Unique ID shown above.
                          </p>
                        </div>

                        <div className="flex flex-wrap gap-2">
                          {result.certificate_url && (
                            <Button asChild size="sm" variant="hero" className="rounded-lg">
                              <Link to={`/certificate?member_id=${encodeURIComponent(result.member_id)}`}>
                                <Download className="mr-2 h-4 w-4" />
                                Certificate
                              </Link>
                            </Button>
                          )}

                          <Button size="sm" variant="outline" className="rounded-lg" onClick={() => void copy()}>
                            <Copy className="mr-2 h-4 w-4" />
                            Copy Link
                          </Button>

                          <Button size="sm" variant="outline" className="rounded-lg" onClick={() => void share()}>
                            <Share2 className="mr-2 h-4 w-4" />
                            Share
                          </Button>
                        </div>
                      </div>
                    </div>
                  </motion.div>
                )}

                {/* ==================================================
                    INVALID
                ================================================== */}

                {checked && !result && (
                  <motion.div
                    key="invalid"
                    initial={{
                      opacity: 0,
                      y: 18,
                    }}
                    animate={{
                      opacity: 1,
                      y: 0,
                    }}
                    exit={{
                      opacity: 0,
                    }}
                    className="mt-7 overflow-hidden rounded-2xl border border-destructive/30 bg-background/40"
                  >
                    <div className="border-b border-destructive/15 bg-destructive/[0.035] px-5 py-8 text-center sm:px-7">
                      <div className="mx-auto grid h-14 w-14 place-items-center rounded-2xl border border-destructive/25 bg-destructive/10">
                        <CircleCheck className="h-6 w-6 rotate-45 text-destructive" />
                      </div>

                      <p className="mt-4 text-[9px] font-bold uppercase tracking-[0.3em] text-destructive">
                        Verification Result
                      </p>

                      <h2 className="mt-1 text-2xl font-black">Credential Not Verified</h2>

                      <p className="mx-auto mt-2 max-w-lg text-sm leading-relaxed text-muted-foreground">
                        No matching credential was found for the Unique ID provided.
                      </p>
                    </div>

                    <div className="grid gap-5 p-5 sm:p-7 lg:grid-cols-[1fr_auto]">
                      <div>
                        <div className="rounded-xl border border-border bg-card/25 p-4">
                          <p className="text-[9px] font-bold uppercase tracking-wider text-muted-foreground">
                            Searched Unique ID
                          </p>

                          <p className="mt-2 break-all font-mono text-sm font-bold">{searchedId}</p>
                        </div>

                        <div className="mt-4 grid gap-3 sm:grid-cols-2">
                          <div className="rounded-xl border border-border bg-card/20 p-4">
                            <div className="mb-3 h-1 w-9 rounded-full bg-primary/80" />

                            <p className="text-xs font-bold">Check the printed ID</p>

                            <p className="mt-1 text-xs leading-relaxed text-muted-foreground">
                              Compare every letter and number with the certificate.
                            </p>
                          </div>

                          <div className="rounded-xl border border-border bg-card/20 p-4">
                            <div className="mb-3 h-1 w-9 rounded-full bg-secondary/80" />

                            <p className="text-xs font-bold">Scan the certificate</p>

                            <p className="mt-1 text-xs leading-relaxed text-muted-foreground">
                              Use the QR scanner to avoid typing mistakes.
                            </p>
                          </div>
                        </div>
                      </div>

                      <div className="flex flex-col justify-center gap-2 sm:min-w-[170px]">
                        <Button
                          variant="outline"
                          className="rounded-lg"
                          onClick={() => {
                            setChecked(false);
                            setResult(null);
                          }}
                        >
                          <RefreshCw className="mr-2 h-4 w-4" />
                          Try Again
                        </Button>

                        <Button variant="outline" className="rounded-lg" onClick={() => setScanning(true)}>
                          <ScanLine className="mr-2 h-4 w-4" />
                          Scan QR
                        </Button>

                        <Button asChild variant="ghost" className="rounded-lg">
                          <Link to="/?contact=certificate">Contact Support</Link>
                        </Button>
                      </div>
                    </div>
                  </motion.div>
                )}
              </AnimatePresence>
            </div>
          </motion.section>

          {/* ========================================================
              WHY VERIFY
          ========================================================= */}

          <section className="mt-14 sm:mt-18">
            <motion.div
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
                amount: 0.2,
              }}
              transition={{
                duration: 0.45,
              }}
              className="mb-9 text-center"
            >
              <p className="mb-3 text-xs font-semibold uppercase tracking-[0.3em] text-primary">Why Verify</p>

              <h2 className="text-3xl font-bold tracking-tight sm:text-4xl md:text-5xl">
                A trusted way to validate credentials
              </h2>

              <div className="mx-auto mt-5 h-1 w-16 rounded-full bg-gradient-to-r from-primary via-secondary to-accent" />

              <p className="mx-auto mt-5 max-w-2xl text-sm leading-relaxed text-muted-foreground sm:text-base">
                A simple verification experience designed to make every official AARAMBHATHON credential easy to
                validate.
              </p>
            </motion.div>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
              {whyVerify.map((item, index) => {
                const Icon = item.icon;

                return (
                  <motion.article
                    key={item.title}
                    initial={{
                      opacity: 0,
                      y: 18,
                    }}
                    whileInView={{
                      opacity: 1,
                      y: 0,
                    }}
                    viewport={{
                      once: true,
                      amount: 0.15,
                    }}
                    transition={{
                      delay: index * 0.08,
                      duration: 0.45,
                    }}
                    whileHover={{
                      y: -7,
                    }}
                    className={`group h-full rounded-xl border border-border bg-card/30 p-5 backdrop-blur-sm transition-all duration-300 hover:bg-card/40 sm:p-6 ${toneGlowClass[item.tone]}`}
                  >
                    <div className={`mb-5 h-1 w-10 rounded-full opacity-80 ${toneClass[item.tone]}`} />

                    <div className="mb-5 flex items-center justify-between">
                      <div
                        className={`grid h-11 w-11 place-items-center rounded-xl border bg-background/45 ${toneBorderClass[item.tone]}`}
                      >
                        <Icon className={`h-5 w-5 ${toneTextClass[item.tone]}`} strokeWidth={1.8} />
                      </div>

                      <span className={`font-mono text-[10px] font-bold ${toneTextClass[item.tone]} opacity-55`}>
                        {item.number}
                      </span>
                    </div>

                    <h3 className="mb-2 text-base font-bold text-foreground sm:text-lg">{item.title}</h3>

                    <p className="text-xs leading-relaxed text-muted-foreground sm:text-sm">{item.description}</p>
                  </motion.article>
                );
              })}
            </div>
          </section>

          {/* ========================================================
              FOOTER
          ========================================================= */}

          <footer className="mt-14 sm:mt-18">
            {/* BRAND ROW — LOGO DIRECTLY BESIDE AARAMBHATHON 2.0 */}

            <div className="flex flex-col gap-7 border-t border-border/60 pt-8 sm:flex-row sm:items-center sm:justify-between">
              <div className="flex items-center gap-3.5">
                <img src={logo} alt="AARAMBHATHON" className="h-12 w-auto object-contain sm:h-14" />

                <div>
                  <p className="text-sm font-black tracking-tight sm:text-base">AARAMBHATHON 2.0</p>

                  <p className="mt-1 text-xs text-muted-foreground">Official credential verification portal</p>
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-x-5 gap-y-2 text-[9px] font-medium uppercase tracking-[0.16em] text-muted-foreground">
                <span className="flex items-center gap-1.5">
                  <BadgeCheck className="h-3 w-3 text-primary" />
                  Unique ID Verification
                </span>

                <span className="hidden text-border sm:inline">•</span>

                <span className="flex items-center gap-1.5">
                  <QrCode className="h-3 w-3 text-secondary" />
                  QR Enabled
                </span>

                <span className="hidden text-border sm:inline">•</span>

                <span className="flex items-center gap-1.5">
                  <CircleCheck className="h-3 w-3 text-accent" />
                  Official Registry
                </span>
              </div>
            </div>

            {/* FOOTER BOTTOM */}

            <div className="mt-6 flex flex-col gap-2 border-t border-border/40 pt-5 text-[10px] text-muted-foreground sm:flex-row sm:items-center sm:justify-between">
              <span>Verify before accepting an AARAMBHATHON certificate as authentic.</span>

              <span className="font-mono opacity-60">/verify</span>
            </div>
          </footer>
        </div>
      </main>
    </div>
  );
};

export default Verify;
