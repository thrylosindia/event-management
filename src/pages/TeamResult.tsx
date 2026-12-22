import { useEffect, useState } from "react";
import { useParams, Link } from "react-router-dom";
import { supabase } from "@/integrations/supabase/client";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { motion } from "framer-motion";
import { Download, Loader2, Lock, Trophy, Users, ArrowLeft, FileText } from "lucide-react";
import { exportTeamResultPdf } from "@/lib/result-pdf";
import { toast } from "@/hooks/use-toast";
import logo from "@/assets/aarambhathon-logo.png";
import ResilientImage from "@/components/ResilientImage";

/**
 * Private, link-only result sheet for a single team.
 *
 * Responsive behavior:
 * - Compact official branding on mobile
 * - Team name never breaks awkwardly
 * - Mobile team header stacks cleanly
 * - Score cards use a 2x2 layout on phones
 * - Full-width PDF button with readable label
 * - Long IDs / names / filenames safely wrap
 * - Prevents horizontal page overflow
 */
const TeamResult = () => {
  const { token } = useParams();

  const [loading, setLoading] = useState(true);
  const [data, setData] = useState<any>(null);
  const [error, setError] = useState<string | null>(null);
  const [pdfBusy, setPdfBusy] = useState(false);

  useEffect(() => {
    let mounted = true;

    const loadResult = async () => {
      setLoading(true);
      setError(null);

      try {
        const { data: res, error: err } = await supabase.rpc("team_result_by_token" as any, {
          _token: token,
        });

        if (!mounted) return;

        if (err) {
          setError(err.message);
        } else if ((res as any)?.success) {
          setData(res);
        } else {
          setError((res as any)?.error || "This result link is not valid.");
        }
      } catch (err: any) {
        if (!mounted) return;

        setError(err?.message || "Something went wrong while loading this result.");
      } finally {
        if (mounted) {
          setLoading(false);
        }
      }
    };

    loadResult();

    return () => {
      mounted = false;
    };
  }, [token]);

  const downloadPdf = async () => {
    if (!data || pdfBusy) return;

    setPdfBusy(true);

    try {
      await exportTeamResultPdf(data);
    } catch (e: any) {
      toast({
        title: "Could not build the PDF",
        description: e?.message || "Please try again.",
        variant: "destructive",
      });
    } finally {
      setPdfBusy(false);
    }
  };

  const getGradeFromPercentage = (total: number, maxTotal: number) => {
    if (!maxTotal || maxTotal <= 0) return "F";

    const percent = Math.max(0, Math.min(100, (total / maxTotal) * 100));

    if (percent >= 90) return "A+";
    if (percent >= 80) return "A";
    if (percent >= 70) return "B+";
    if (percent >= 60) return "B";
    if (percent >= 50) return "C";
    if (percent >= 40) return "D";
    return "F";
  };

  const pct =
    data?.max_total && Number(data.max_total) > 0
      ? Math.round((Number(data.total || 0) / Number(data.max_total)) * 100)
      : 0;

  const displayGrade = data?.grade || getGradeFromPercentage(Number(data?.total || 0), Number(data?.max_total || 0));

  const statusLabel = data
    ? data.is_winner
      ? `Winner${data.winner_rank ? ` — Rank ${data.winner_rank}` : ""}`
      : data.is_finalist
        ? "Finalist"
        : "Participant"
    : "";

  return (
    <div className="min-h-screen w-full overflow-x-hidden bg-background text-foreground">
      <div
        className="
          mx-auto
          w-full
          max-w-3xl
          px-4
          py-7
          sm:px-6
          sm:py-12
          lg:px-8
          lg:py-14
        "
      >
        {/* =========================================================
            BACK NAVIGATION
        ========================================================== */}
        <Link
          to="/"
          className="
            mb-7
            inline-flex
            min-h-[40px]
            items-center
            gap-2
            rounded-full
            text-sm
            text-muted-foreground
            transition-colors
            hover:text-primary
            sm:mb-8
          "
        >
          <ArrowLeft className="h-4 w-4 shrink-0" />
          <span>Back to aarambhathon.in</span>
        </Link>

        {/* =========================================================
            OFFICIAL BRANDING

            IMPORTANT:
            This is deliberately controlled in size.
            The previous max-w-full approach made the logo huge
            on mobile.
        ========================================================== */}
        <div
          className="
            mb-8
            flex
            flex-col
            items-center
            text-center
            sm:mb-10
          "
        >
          <img
            src={logo}
            alt="Aarambhathon"
            className="
    block
    h-auto
    w-[60px]
    object-contain
    sm:w-[70px]
    md:w-[80px]
    lg:w-[95px]
    xl:w-[105px]
    2xl:w-[115px]
  "
          />

          <p
            className="
              mt-3
              whitespace-nowrap
              text-[8px]
              font-medium
              tracking-[0.18em]
              text-muted-foreground
              sm:mt-4
              sm:text-[11px]
              sm:tracking-[0.35em]
            "
          >
            OFFICIAL EVALUATION RESULT
          </p>
        </div>

        {/* =========================================================
            LOADING STATE
        ========================================================== */}
        {loading && (
          <Card
            className="
              flex
              min-h-[180px]
              flex-col
              items-center
              justify-center
              gap-3
              rounded-2xl
              p-8
              sm:p-12
            "
          >
            <Loader2 className="h-6 w-6 animate-spin text-primary" />

            <p className="text-center text-sm text-muted-foreground">Loading your result…</p>
          </Card>
        )}

        {/* =========================================================
            ERROR STATE
        ========================================================== */}
        {!loading && error && (
          <Card
            className="
              rounded-2xl
              p-7
              text-center
              sm:p-10
            "
          >
            <div className="flex flex-col items-center">
              <Lock className="mb-4 h-8 w-8 text-muted-foreground" />

              <h1 className="text-xl font-bold sm:text-2xl">Result unavailable</h1>

              <p
                className="
                  mt-3
                  max-w-md
                  break-words
                  text-sm
                  leading-6
                  text-muted-foreground
                "
              >
                {error}
              </p>

              <Button
                variant="outline"
                asChild
                className="
                  mt-5
                  min-h-[44px]
                  rounded-full
                  px-5
                "
              >
                <Link to="/participants">Browse participants</Link>
              </Button>
            </div>
          </Card>
        )}

        {/* =========================================================
            RESULT CONTENT
        ========================================================== */}
        {!loading && data && (
          <motion.div
            initial={{
              opacity: 0,
              y: 16,
            }}
            animate={{
              opacity: 1,
              y: 0,
            }}
            transition={{
              duration: 0.45,
              ease: "easeOut",
            }}
            className="space-y-4 sm:space-y-6"
          >
            {/* =====================================================
                MAIN RESULT CARD
            ====================================================== */}
            <Card
              className="
                glow-border
                overflow-hidden
                rounded-2xl
                p-5
                sm:p-7
                lg:p-8
              "
            >
              {/* ===================================================
                  TEAM HEADER

                  Mobile:
                  logo
                  team name
                  metadata
                  badge

                  Desktop:
                  logo + information       badge
              ==================================================== */}
              <div
                className="
                  flex
                  flex-col
                  gap-5
                  sm:flex-row
                  sm:items-start
                  sm:justify-between
                "
              >
                {/* Team information */}
                <div
                  className="
                    flex
                    min-w-0
                    flex-1
                    flex-col
                    items-center
                    text-center
                    sm:flex-row
                    sm:items-start
                    sm:text-left
                  "
                >
                  {/* Team logo */}
                  {data.team_logo_url && (
                    <div
                      className="
                        h-16
                        w-16
                        shrink-0
                        overflow-hidden
                        rounded-xl
                        border
                        border-border
                        bg-muted/30
                        sm:h-16
                        sm:w-16
                      "
                    >
                      <ResilientImage
                        src={data.team_logo_url}
                        alt={`${data.team_name} logo`}
                        className="h-full w-full object-cover"
                      />
                    </div>
                  )}

                  {/* Team text */}
                  <div
                    className="
                      mt-4
                      min-w-0
                      max-w-full
                      sm:ml-4
                      sm:mt-0
                    "
                  >
                    {/* =================================================
                        TEAM NAME

                        No break-words here.

                        On mobile the name gets its own full-width
                        line, so AARAMBHATHON never becomes:
                        AARAMBHATH
                        ON
                    ================================================== */}
                    <h1
                      className="
                        whitespace-nowrap
                        text-[clamp(1.25rem,7.2vw,1.875rem)]
                        font-bold
                        leading-none
                        tracking-[-0.02em]
                        sm:text-3xl
                      "
                    >
                      {data.team_name}
                    </h1>

                    {/* Metadata */}
                    <div
                      className="
                        mt-3
                        space-y-0.5
                        text-xs
                        leading-5
                        text-muted-foreground
                        sm:text-sm
                      "
                    >
                      <p className="break-all">
                        Team ID <span className="font-mono">{data.team_id}</span>
                      </p>

                      {data.team_leader && (
                        <p className="break-words">
                          Led by <span className="font-medium">{data.team_leader}</span>
                        </p>
                      )}

                      {data.room_number && (
                        <p>
                          Room <span className="font-medium">{data.room_number}</span>
                        </p>
                      )}
                    </div>
                  </div>
                </div>

                {/* ===================================================
                    STATUS BADGE
                ==================================================== */}
                <Badge
                  variant="secondary"
                  className="
                    w-fit
                    shrink-0
                    self-center
                    rounded-full
                    px-4
                    py-2
                    text-[10px]
                    font-semibold
                    sm:self-start
                    sm:text-xs
                  "
                >
                  {statusLabel}
                </Badge>
              </div>

              {/* =====================================================
                  SCORE STATISTICS
              ====================================================== */}
              <div
                className="
                  mt-6
                  grid
                  grid-cols-2
                  gap-2.5
                  sm:mt-8
                  sm:grid-cols-4
                  sm:gap-3
                "
              >
                {[
                  {
                    k: "Total score",
                    v: `${data.total} / ${data.max_total}`,
                  },
                  {
                    k: "Percentage",
                    v: `${pct}%`,
                  },
                  {
                    k: "Rank",
                    v: data.rank ? `#${data.rank}${data.ranked_of ? ` / ${data.ranked_of}` : ""}` : "—",
                  },
                  {
                    k: "Grade",
                    v: displayGrade || "—",
                  },
                ].map((item) => (
                  <div
                    key={item.k}
                    className="
                      min-w-0
                      rounded-xl
                      border
                      border-border/60
                      bg-card/50
                      px-2.5
                      py-3
                      text-center
                      sm:px-3
                      sm:py-4
                    "
                  >
                    <p
                      className="
                        whitespace-nowrap
                        text-[8px]
                        font-medium
                        uppercase
                        tracking-[0.12em]
                        text-muted-foreground
                        sm:text-[10px]
                        sm:tracking-[0.2em]
                      "
                    >
                      {item.k}
                    </p>

                    <p
                      className="
                        mt-1.5
                        break-words
                        text-lg
                        font-bold
                        leading-tight
                        sm:mt-2
                        sm:text-2xl
                      "
                    >
                      {item.v}
                    </p>
                  </div>
                ))}
              </div>

              {/* =====================================================
                  DOWNLOAD PDF BUTTON

                  IMPORTANT:
                  No truncate.
                  No overflow-hidden.
                  Full label is visible.
              ====================================================== */}
              <Button
                variant="hero"
                onClick={downloadPdf}
                disabled={pdfBusy}
                className="
                  mt-4
                  min-h-[48px]
                  w-full
                  rounded-full
                  px-3
                  text-[10px]
                  font-semibold
                  sm:mt-6
                  sm:min-h-[50px]
                  sm:px-4
                  sm:text-sm
                "
              >
                {pdfBusy ? (
                  <Loader2 className="mr-2 h-4 w-4 shrink-0 animate-spin" />
                ) : (
                  <Download className="mr-2 h-4 w-4 shrink-0" />
                )}

                <span
                  className="
                    whitespace-nowrap
                    leading-none
                  "
                >
                  {pdfBusy ? "Preparing PDF…" : "Download detailed result PDF"}
                </span>
              </Button>
            </Card>

            {/* =====================================================
                CRITERION-WISE BREAKDOWN
            ====================================================== */}
            <Card
              className="
                rounded-2xl
                p-5
                sm:p-7
                lg:p-8
              "
            >
              <div
                className="
                  mb-6
                  flex
                  items-center
                  gap-2.5
                  sm:mb-7
                "
              >
                <h2 className="text-base font-bold sm:text-lg">Criterion-wise breakdown</h2>
              </div>

              {(data.rounds || []).length > 0 && (
                <div className="mb-6 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                  {(data.rounds || []).map((r: any) => (
                    <div key={r.round} className="rounded-xl border border-primary/25 bg-primary/5 p-4">
                      <p className="text-xs font-semibold uppercase tracking-wide text-primary">
                        Round {r.round} result
                      </p>
                      <p className="mt-1 font-mono text-lg font-bold">
                        {Number(r.total || 0)} / {Number(r.max_total || 0)}
                      </p>
                    </div>
                  ))}
                </div>
              )}


              <div className="space-y-6 sm:space-y-5">
                {(data.criteria || []).map((criterion: any, index: number) => {
                  const maxMarks = Number(criterion.max_marks || 0);

                  const marks = Number(criterion.marks || 0);

                  const percentage = maxMarks > 0 ? Math.min(100, Math.round((marks / maxMarks) * 100)) : 0;

                  return (
                    <div key={criterion.id ?? criterion.name ?? index} className="min-w-0">
                      <div
                        className="
                            flex
                            flex-col
                            gap-1.5
                            sm:flex-row
                            sm:items-baseline
                            sm:justify-between
                            sm:gap-4
                          "
                      >
                        <p
                          className="
                              break-words
                              text-sm
                              font-semibold
                              sm:text-base
                            "
                        >
                          {criterion.round ? (
                            <span className="mr-2 rounded-full border border-primary/30 bg-primary/10 px-2 py-0.5 text-[10px] font-bold uppercase tracking-wide text-primary">
                              Round {criterion.round}
                            </span>
                          ) : null}
                          {criterion.name}
                        </p>

                        <p
                          className="
                              shrink-0
                              text-xs
                              font-mono
                              text-muted-foreground
                              sm:text-sm
                            "
                        >
                          {marks} / {criterion.max_marks}
                        </p>
                      </div>

                      <div
                        className="
                            mt-2
                            h-2
                            w-full
                            overflow-hidden
                            rounded-full
                            bg-muted
                          "
                      >
                        <motion.div
                          className="
                              h-full
                              rounded-full
                              bg-primary
                            "
                          initial={{
                            width: 0,
                          }}
                          animate={{
                            width: `${percentage}%`,
                          }}
                          transition={{
                            duration: 0.7,
                            delay: index * 0.06,
                            ease: "easeOut",
                          }}
                        />
                      </div>

                      {criterion.remarks && (
                        <p
                          className="
                              mt-2
                              break-words
                              text-xs
                              leading-5
                              italic
                              text-muted-foreground
                            "
                        >
                          “{criterion.remarks}”
                        </p>
                      )}
                    </div>
                  );
                })}

                {(data.criteria || []).length === 0 && (
                  <p className="text-sm leading-6 text-muted-foreground">
                    No criterion breakdown was recorded for this team.
                  </p>
                )}
              </div>
            </Card>

            {/* =====================================================
                TEAM MEMBERS
            ====================================================== */}
            {(data.members || []).length > 0 && (
              <Card
                className="
                  rounded-2xl
                  p-5
                  sm:p-7
                  lg:p-8
                "
              >
                <div
                  className="
                    mb-5
                    flex
                    items-center
                    gap-2.5
                  "
                >
                  <h2 className="text-base font-bold sm:text-lg">Team members</h2>
                </div>

                <div
                  className="
                    grid
                    gap-2.5
                    sm:grid-cols-2
                    sm:gap-3
                  "
                >
                  {data.members.map((member: any) => (
                    <div
                      key={member.member_id}
                      className="
                        flex
                        min-w-0
                        flex-col
                        gap-1.5
                        rounded-xl
                        border
                        border-border/60
                        px-4
                        py-3
                        sm:flex-row
                        sm:items-center
                        sm:justify-between
                        sm:gap-3
                      "
                    >
                      <span
                        className="
                          min-w-0
                          break-words
                          text-sm
                          font-medium
                        "
                      >
                        {member.name}
                      </span>

                      <span
                        className="
                          min-w-0
                          break-all
                          text-[10px]
                          font-mono
                          text-muted-foreground
                          sm:text-xs
                          sm:text-right
                        "
                      >
                        {member.member_id}
                      </span>
                    </div>
                  ))}
                </div>
              </Card>
            )}

            {/* =====================================================
                EVALUATED SUBMISSION
            ====================================================== */}
            {data.submission?.file_name && (
              <Card
                className="
                  flex
                  min-w-0
                  items-start
                  gap-3
                  rounded-2xl
                  p-4
                  sm:items-center
                  sm:p-6
                "
              >
                <FileText
                  className="
                    mt-0.5
                    h-4
                    w-4
                    shrink-0
                    text-primary
                    sm:mt-0
                  "
                />

                <p
                  className="
                    min-w-0
                    break-words
                    text-xs
                    leading-5
                    text-muted-foreground
                    sm:text-sm
                  "
                >
                  Evaluated submission: <span className="font-medium text-foreground">{data.submission.file_name}</span>
                </p>
              </Card>
            )}
          </motion.div>
        )}
      </div>
    </div>
  );
};

export default TeamResult;
