import { createBrandedDoc, fit } from "./branded-pdf";
import logo from "@/assets/aarambhathon-logo.png";
import logoDark from "@/assets/aarambhathon-logo-dark.png";

export interface ResultCriterion {
  name: string;
  round?: number | null;
  description?: string | null;
  max_marks: number;
  marks: number | null;
  remarks?: string | null;
}

export interface TeamResultData {
  team_id: string;
  team_name: string;
  team_leader?: string | null;
  room_number?: string | null;
  is_finalist?: boolean;
  is_winner?: boolean;
  winner_rank?: number | null;
  total: number;
  max_total: number;
  rank?: number | null;
  ranked_of?: number;
  grade?: string | null;
  members?: {
    member_id: string;
    name: string;
  }[];
  submission?: {
    file_name?: string | null;
    submitted_at?: string | null;
  } | null;
  criteria: ResultCriterion[];
}

/* ==========================================================================
   AARAMBHATHON
   OFFICIAL TEAM RESULT PDF
   ========================================================================== */

type RGB = readonly [number, number, number];

const INK: RGB = [17, 17, 21];
const DARK: RGB = [9, 9, 12];
const WHITE: RGB = [255, 255, 255];

const MUTED: RGB = [91, 91, 105];
const LIGHT: RGB = [143, 143, 155];

const BORDER: RGB = [224, 224, 231];
const SURFACE: RGB = [247, 247, 249];
const SURFACE_ALT: RGB = [251, 251, 252];

const DARK_LINE: RGB = [43, 43, 49];
const BAR_BG: RGB = [226, 226, 233];

const ACCENT: RGB = [0, 225, 160];
const ACCENT_PALE: RGB = [232, 252, 245];

/* ==========================================================================
   MAIN EXPORT
   ========================================================================== */

export async function exportTeamResultPdf(r: TeamResultData) {
  const { doc, pageW, pageH, bodyX, bodyW, headerH, footerH, drawChrome } = await createBrandedDoc("portrait");

  /* =========================================================================
     PAGE GEOMETRY
     ========================================================================= */

  const bodyTop = headerH + 4;

  const bodyBottom = pageH - footerH - 5;

  const TOP = bodyTop + 27;

  const BOTTOM = bodyBottom - 12;

  let y = TOP;

  /* =========================================================================
     BODY PREPARATION
     ========================================================================= */

  const prepareBody = () => {
    /*
     * Clean white body.
     */
    doc.setFillColor(255, 255, 255);

    doc.rect(0, bodyTop, pageW, bodyBottom - bodyTop, "F");

    /*
     * Very thin brand divider.
     */
    doc.setDrawColor(...ACCENT);

    doc.setLineWidth(0.9);

    doc.line(0, bodyTop, pageW, bodyTop);
  };

  drawChrome();
  prepareBody();

  /* =========================================================================
     DATA NORMALIZATION
     ========================================================================= */

  const clean = (value: unknown) => String(value ?? "").trim();

  const teamName = clean(r.team_name) || clean(r.team_id) || "Team";

  const teamId = clean(r.team_id) || "—";

  const leader = clean(r.team_leader) || "—";

  const room = clean(r.room_number) || "—";

  const total = Number(r.total) || 0;

  const maxTotal = Number(r.max_total) || 0;

  const percentage = maxTotal > 0 ? Math.max(0, Math.min(100, Math.round((total / maxTotal) * 100))) : 0;

  const criteria = Array.isArray(r.criteria) ? r.criteria : [];

  const members = Array.isArray(r.members) ? r.members : [];

  /*
   * Official DB grade wins.
   * Otherwise calculate one.
   */
  const resolvedGrade = clean(r.grade) || calculateGrade(percentage);

  const status = r.is_winner
    ? `WINNER${r.winner_rank ? ` • RANK ${r.winner_rank}` : ""}`
    : r.is_finalist
      ? "FINALIST"
      : "PARTICIPANT";

  const motivation = getGradeMotivation(resolvedGrade, percentage, Boolean(r.is_winner), Boolean(r.is_finalist));

  /* =========================================================================
     IMAGE PREPARATION
     ========================================================================= */

  /*
   * Convert the imported Vite image into a real transparent PNG data URL.
   *
   * This is important because `logo` can be a URL string in Vite production
   * builds, and jsPDF does not reliably accept every asset URL directly.
   */
  let watermarkDataUrl: string | null = null;

  try {
    watermarkDataUrl = await createWatermarkDataUrl(logoDark || logo, 0.18);
  } catch {
    watermarkDataUrl = null;
  }

  /* =========================================================================
     DRAW HELPERS
     ========================================================================= */

  const font = (style: "normal" | "bold" | "italic", size: number, color = INK) => {
    doc.setFont("helvetica", style);

    doc.setFontSize(size);

    doc.setTextColor(...color);
  };

  const text = (
    value: string,
    x: number,
    yy: number,
    size: number,
    color = INK,
    style: "normal" | "bold" | "italic" = "normal",
  ) => {
    font(style, size, color);

    doc.text(value, x, yy);
  };

  const rightText = (
    value: string,
    x: number,
    yy: number,
    size: number,
    color = INK,
    style: "normal" | "bold" | "italic" = "normal",
  ) => {
    font(style, size, color);

    doc.text(value, x, yy, {
      align: "right",
    });
  };

  const centerText = (
    value: string,
    cx: number,
    yy: number,
    size: number,
    color = INK,
    style: "normal" | "bold" | "italic" = "normal",
    charSpace = 0,
  ) => {
    font(style, size, color);

    const width = doc.getTextWidth(value) + charSpace * Math.max(0, value.length - 1);

    doc.text(value, cx - width / 2, yy, {
      charSpace,
    });
  };

  const fillBox = (
    x: number,
    yy: number,
    width: number,
    height: number,
    radius: number,
    color: readonly [number, number, number],
  ) => {
    doc.setFillColor(...color);

    doc.roundedRect(x, yy, width, height, radius, radius, "F");
  };

  const strokeBox = (x: number, yy: number, width: number, height: number, radius: number) => {
    doc.setDrawColor(...BORDER);

    doc.setLineWidth(0.4);

    doc.roundedRect(x, yy, width, height, radius, radius, "S");
  };

  const separator = (yy: number, x1 = bodyX, x2 = bodyX + bodyW) => {
    doc.setDrawColor(...BORDER);

    doc.setLineWidth(0.35);

    doc.line(x1, yy, x2, yy);
  };

  const progress = (x: number, yy: number, width: number, value: number, height = 5) => {
    const safe = Math.max(0, Math.min(100, value));

    doc.setFillColor(...BAR_BG);

    doc.roundedRect(x, yy, width, height, height / 2, height / 2, "F");

    if (safe > 0) {
      doc.setFillColor(...ACCENT);

      doc.roundedRect(x, yy, Math.max(height, width * (safe / 100)), height, height / 2, height / 2, "F");
    }
  };

  const sectionHeading = (title: string, detail?: string) => {
    /*
     * Small green vertical marker.
     */
    doc.setFillColor(...ACCENT);

    doc.roundedRect(bodyX, y - 6, 3, 10, 1.5, 1.5, "F");

    text(title.toUpperCase(), bodyX + 10, y + 1, 7.2, MUTED, "bold");

    if (detail) {
      rightText(detail, bodyX + bodyW, y + 1, 7, LIGHT);
    }

    y += 12;
  };

  /* =========================================================================
     WATERMARK
     ========================================================================= */

  const drawWatermark = () => {
    if (!watermarkDataUrl) {
      return;
    }

    try {
      /*
       * Make the watermark comfortably visible without overpowering the
       * document or obstructing the score layout.
       */
      const size = Math.min(170, bodyW * 0.42);

      const x = pageW / 2 - size / 2;

      const watermarkY = pageH * 0.54;

      doc.addImage(watermarkDataUrl, "PNG", x, watermarkY, size, size, "AARAMBHATHON_WATERMARK", "FAST");
    } catch {
      /*
       * Decorative only.
       */
    }
  };

  /*
   * IMPORTANT:
   * Watermark is drawn BEFORE all result content.
   */
  drawWatermark();

  /* =========================================================================
     PAGE MANAGEMENT
     ========================================================================= */

  const newPage = () => {
    doc.addPage();

    drawChrome();

    prepareBody();

    drawWatermark();

    y = TOP;
  };

  const ensureSpace = (height: number) => {
    if (y + height > BOTTOM) {
      newPage();
    }
  };

  /* =========================================================================
     01 — BEAUTIFUL TOP HEADING
     ========================================================================= */

  ensureSpace(77);

  /*
   * -------------------------------------------------------------------------
   * EYEBROW
   * -------------------------------------------------------------------------
   *
   * Deliberately compact and vertically centered.
   */
  const eyebrowY = y;

  doc.setFillColor(...ACCENT);

  doc.roundedRect(bodyX, eyebrowY - 5, 3, 11, 1.5, 1.5, "F");

  text("OFFICIAL TEAM RESULT", bodyX + 11, eyebrowY + 2, 7.3, MUTED, "bold");

  /*
   * -------------------------------------------------------------------------
   * TEAM NAME
   * -------------------------------------------------------------------------
   *
   * Bigger, but not oversized.
   * The top/left edge aligns exactly with the eyebrow.
   */
  y += 29;

  font("bold", 24, INK);

  doc.text(fit(doc, teamName, bodyW), bodyX, y);

  /*
   * -------------------------------------------------------------------------
   * ACCENT RULE
   * -------------------------------------------------------------------------
   */
  y += 15;

  doc.setFillColor(...ACCENT);

  doc.roundedRect(bodyX, y, 42, 3, 1.5, 1.5, "F");

  /*
   * Proper visual breathing room before the hero.
   */
  y += 20;

  /* =========================================================================
     02 — TEAM + SCORE HERO
     ========================================================================= */

  const heroH = 116;

  ensureSpace(heroH + 15);

  const heroGap = 10;

  const identityW = bodyW * 0.54;

  const scoreW = bodyW - identityW - heroGap;

  /* -------------------------------------------------------------------------
     TEAM INFORMATION
     ------------------------------------------------------------------------- */

  fillBox(bodyX, y, identityW, heroH, 10, SURFACE);

  strokeBox(bodyX, y, identityW, heroH, 10);

  text("TEAM INFORMATION", bodyX + 15, y + 17, 6.5, MUTED, "bold");

  font("bold", 16, INK);

  doc.text(fit(doc, teamName, identityW - 30), bodyX + 15, y + 38);

  /*
   * Explicitly formatted colons.
   */
  text(`TEAM ID :  ${fit(doc, teamId, identityW - 95)}`, bodyX + 15, y + 56, 8, MUTED);

  text(`LEADER :  ${fit(doc, leader, identityW - 90)}`, bodyX + 15, y + 69, 8, MUTED);

  text(`ROOM :  ${fit(doc, room, identityW - 75)}`, bodyX + 15, y + 82, 8, MUTED);

  /*
   * Status.
   */
  font("bold", 7);

  const statusWidth = doc.getTextWidth(status) + 20;

  const statusFill = r.is_winner ? ACCENT : r.is_finalist ? ACCENT_PALE : DARK;

  const statusColor = r.is_winner ? DARK : WHITE;

  fillBox(bodyX + 15, y + 89, statusWidth, 19, 9.5, statusFill);

  centerText(status, bodyX + 15 + statusWidth / 2, y + 101.5, 6.9, statusColor, "bold", 0.25);

  /* -------------------------------------------------------------------------
     SCORE CARD
     ------------------------------------------------------------------------- */

  const scoreX = bodyX + identityW + heroGap;

  fillBox(scoreX, y, scoreW, heroH, 10, DARK);

  centerText("FINAL SCORE", scoreX + scoreW / 2, y + 18, 7, [155, 155, 166], "bold", 1.5);

  centerText(`${round(total)} / ${round(maxTotal)}`, scoreX + scoreW / 2, y + 50, 27, WHITE, "bold");

  centerText(`${percentage}% OVERALL`, scoreX + scoreW / 2, y + 67, 7, [175, 175, 185], "bold", 1);

  progress(scoreX + 19, y + 76, scoreW - 38, percentage, 5);

  const half = scoreW / 2;

  doc.setDrawColor(...DARK_LINE);

  doc.setLineWidth(0.5);

  doc.line(scoreX + half, y + 90, scoreX + half, y + heroH - 9);

  centerText("RANK", scoreX + half / 2, y + 98, 6, [145, 145, 155], "bold", 0.8);

  centerText("GRADE", scoreX + half + half / 2, y + 98, 6, [145, 145, 155], "bold", 0.8);

  centerText(
    r.rank ? `#${r.rank}${r.ranked_of ? ` / ${r.ranked_of}` : ""}` : "—",
    scoreX + half / 2,
    y + 108,
    8,
    WHITE,
    "bold",
  );

  centerText(resolvedGrade, scoreX + half + half / 2, y + 108, 8, WHITE, "bold");

  y += heroH + 18;

  /* =========================================================================
     03 — EVALUATION
     ========================================================================= */

  ensureSpace(45 + criteria.length * 31);

  sectionHeading("Evaluation", `${criteria.length} ${criteria.length === 1 ? "criteria" : "criteria"}`);

  const scoreRight = bodyX + bodyW - 58;

  const percentageRight = bodyX + bodyW - 10;

  fillBox(bodyX, y, bodyW, 22, 6, DARK);

  text("CRITERIA", bodyX + 10, y + 14, 6.3, WHITE, "bold");

  rightText("SCORE", scoreRight, y + 14, 6.3, WHITE, "bold");

  rightText("%", percentageRight, y + 14, 6.3, WHITE, "bold");

  y += 22;

  if (criteria.length === 0) {
    fillBox(bodyX, y, bodyW, 36, 6, SURFACE);

    centerText("No criteria breakdown was recorded.", bodyX + bodyW / 2, y + 22, 8, MUTED);

    y += 36;
  }

  for (let i = 0; i < criteria.length; i++) {
    const c = criteria[i];

    const baseName = clean(c.name) || `Criteria ${i + 1}`;

    const name = c.round ? `Round ${c.round} · ${baseName}` : baseName;

    const got = Number(c.marks ?? 0) || 0;

    const maximum = Number(c.max_marks) || 0;

    const pct = maximum > 0 ? Math.max(0, Math.min(100, Math.round((got / maximum) * 100))) : 0;

    const remark = clean(c.remarks);

    const rowH = remark ? 43 : 31;

    if (y + rowH > BOTTOM) {
      newPage();

      sectionHeading("Evaluation", "Continued");

      fillBox(bodyX, y, bodyW, 22, 6, DARK);

      text("CRITERIA", bodyX + 10, y + 14, 6.3, WHITE, "bold");

      rightText("SCORE", scoreRight, y + 14, 6.3, WHITE, "bold");

      rightText("%", percentageRight, y + 14, 6.3, WHITE, "bold");

      y += 22;
    }

    if (i % 2 === 0) {
      fillBox(bodyX, y, bodyW, rowH, 0, SURFACE);
    }

    text(fit(doc, name, bodyW - 130), bodyX + 10, y + 13, 9, INK, "bold");

    rightText(`${round(got)} / ${round(maximum)}`, scoreRight, y + 13, 8.2, INK, "bold");

    rightText(`${pct}%`, percentageRight, y + 13, 8.2, INK, "bold");

    progress(bodyX + 10, y + 19, bodyW - 20, pct, 4);

    if (remark) {
      text(`“${fit(doc, remark, bodyW - 20)}”`, bodyX + 10, y + 36, 6.8, MUTED, "italic");
    }

    y += rowH;

    if (i < criteria.length - 1) {
      separator(y);
    }
  }

  y += 15;

  /* =========================================================================
     04 — TEAM MEMBERS
     ========================================================================= */

  if (members.length) {
    const rowH = 22;

    const rosterHeaderH = 27;

    const rosterHeight = rosterHeaderH + members.length * rowH + 5;

    ensureSpace(rosterHeight + 12);

    sectionHeading("Team members", `${members.length} ${members.length === 1 ? "member" : "members"}`);

    fillBox(bodyX, y, bodyW, rosterHeight, 9, SURFACE);

    strokeBox(bodyX, y, bodyW, rosterHeight, 9);

    text("NO.", bodyX + 12, y + 17, 6.2, MUTED, "bold");

    text("MEMBER", bodyX + 44, y + 17, 6.2, MUTED, "bold");

    rightText("MEMBER ID", bodyX + bodyW - 12, y + 17, 6.2, MUTED, "bold");

    separator(y + rosterHeaderH, bodyX + 10, bodyX + bodyW - 10);

    for (let i = 0; i < members.length; i++) {
      const member = members[i];

      const rowY = y + rosterHeaderH + i * rowH;

      if (i % 2 === 1) {
        doc.setFillColor(...SURFACE_ALT);

        doc.rect(bodyX + 1, rowY, bodyW - 2, rowH, "F");
      }

      const number = String(i + 1).padStart(2, "0");

      doc.setFillColor(...ACCENT_PALE);

      doc.roundedRect(bodyX + 10, rowY + 3, 23, 16, 5, 5, "F");

      centerText(number, bodyX + 21.5, rowY + 14, 6.2, INK, "bold");

      const memberName = clean(member.name) || "Unnamed member";

      text(fit(doc, memberName, bodyW - 155), bodyX + 44, rowY + 14, 8, INK, "bold");

      const memberId = clean(member.member_id) || "—";

      rightText(fit(doc, memberId, 100), bodyX + bodyW - 12, rowY + 14, 6.5, MUTED);

      if (i < members.length - 1) {
        separator(rowY + rowH, bodyX + 10, bodyX + bodyW - 10);
      }
    }

    y += rosterHeight + 14;
  }

  /* =========================================================================
     05 — MOTIVATIONAL EVALUATOR NOTE
     ========================================================================= */

  ensureSpace(65);

  sectionHeading("Evaluator's note");

  const noteH = 49;

  fillBox(bodyX, y, bodyW, noteH, 9, ACCENT_PALE);

  /*
   * Strong but elegant accent rail.
   */
  doc.setFillColor(...ACCENT);

  doc.roundedRect(bodyX, y, 4, noteH, 2, 2, "F");

  text(motivation.title, bodyX + 17, y + 16, 8.4, INK, "bold");

  text(fit(doc, motivation.message, bodyW - 34), bodyX + 17, y + 31, 7.25, MUTED);

  y += noteH + 12;

  /* =========================================================================
     06 — SUBMISSION
     ========================================================================= */

  const fileName = clean(r.submission?.file_name);

  if (fileName) {
    ensureSpace(50);

    sectionHeading("Evaluated submission");

    const submissionH = 32;

    fillBox(bodyX, y, bodyW, submissionH, 7, SURFACE);

    strokeBox(bodyX, y, bodyW, submissionH, 7);

    doc.setFillColor(...ACCENT);

    doc.roundedRect(bodyX + 10, y + 8, 3, 16, 1.5, 1.5, "F");

    text("FILE", bodyX + 20, y + 11, 6.1, MUTED, "bold");

    text(fit(doc, fileName, bodyW - 30), bodyX + 20, y + 23, 8, INK, "bold");

    if (r.submission?.submitted_at) {
      const date = formatSubmittedAt(r.submission.submitted_at);

      if (date) {
        rightText(date, bodyX + bodyW - 10, y + 11, 6.2, MUTED);
      }
    }

    y += submissionH + 10;
  }

  /* =========================================================================
     07 — FINAL RECORD
     ========================================================================= */

  if (y + 23 <= BOTTOM) {
    separator(y);

    y += 12;

    centerText("OFFICIAL AARAMBHATHON EVALUATION RECORD", bodyX + bodyW / 2, y, 6.2, MUTED, "bold", 1.05);
  }

  /* =========================================================================
     SAVE
     ========================================================================= */

  const safeTeamId = teamId.replace(/[^a-zA-Z0-9_-]/g, "_") || "team";

  doc.save(`AARAMBHATHON_Result_${safeTeamId}.pdf`);
}

/* ==========================================================================
   WATERMARK IMAGE
   ========================================================================== */

/**
 * Converts the Aarambhathon logo into a real transparent PNG.
 *
 * This avoids jsPDF/Vite asset URL compatibility problems and guarantees
 * that the watermark is an actual embedded image.
 */
async function createWatermarkDataUrl(source: string, opacity = 0.075): Promise<string> {
  const image = await loadImage(source);

  const naturalWidth = image.naturalWidth || image.width || 512;

  const naturalHeight = image.naturalHeight || image.height || 512;

  /*
   * Render at a modest resolution.
   */
  const maxDimension = 900;

  const scale = Math.min(1, maxDimension / Math.max(naturalWidth, naturalHeight));

  const width = Math.max(1, Math.round(naturalWidth * scale));

  const height = Math.max(1, Math.round(naturalHeight * scale));

  const canvas = document.createElement("canvas");

  canvas.width = width;

  canvas.height = height;

  const ctx = canvas.getContext("2d");

  if (!ctx) {
    throw new Error("Could not prepare the Aarambhathon watermark.");
  }

  /*
   * Transparent canvas.
   */
  ctx.clearRect(0, 0, width, height);

  /*
   * Low-opacity original logo.
   */
  ctx.globalAlpha = Math.max(0, Math.min(1, opacity));

  ctx.drawImage(image, 0, 0, width, height);

  ctx.globalAlpha = 1;

  return canvas.toDataURL("image/png");
}

/* ==========================================================================
   IMAGE LOADER
   ========================================================================== */

function loadImage(source: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const image = new Image();

    image.onload = () => resolve(image);

    image.onerror = () => reject(new Error("Unable to load Aarambhathon logo."));

    /*
     * Vite local assets normally do not require CORS,
     * but setting this before src keeps the loader safe.
     */
    image.crossOrigin = "anonymous";

    image.src = source;
  });
}

/* ==========================================================================
   GRADE
   ========================================================================== */

function calculateGrade(percentage: number) {
  if (percentage >= 90) {
    return "A+";
  }

  if (percentage >= 80) {
    return "A";
  }

  if (percentage >= 70) {
    return "B+";
  }

  if (percentage >= 60) {
    return "B";
  }

  if (percentage >= 50) {
    return "C";
  }

  if (percentage >= 40) {
    return "D";
  }

  return "F";
}

/* ==========================================================================
   GRADE-BASED MOTIVATIONAL MESSAGE
   ========================================================================== */

function getGradeMotivation(grade: string, percentage: number, isWinner: boolean, isFinalist: boolean) {
  const normalized = grade.trim().toUpperCase();

  if (isWinner) {
    return {
      title: "Outstanding achievement — you set the benchmark.",
      message:
        "Your team demonstrated exceptional thinking, execution and collaboration. Keep challenging what is possible and continue turning bold ideas into meaningful impact.",
    };
  }

  if (isFinalist) {
    return {
      title: "Exceptional work — you reached the final stage.",
      message:
        "Your performance reflects strong ideas, disciplined execution and excellent teamwork. Carry this momentum forward and keep building with confidence.",
    };
  }

  switch (normalized) {
    case "A+":
      return {
        title: "Exceptional performance — keep raising the standard.",
        message:
          "A remarkable result reflecting clarity, creativity and excellent execution. Keep challenging yourself to turn great ideas into even greater outcomes.",
      };

    case "A":
      return {
        title: "Excellent work — you are on a very strong path.",
        message:
          "Your team delivered an impressive performance with strong thinking and execution. Keep refining your ideas and aim even higher in the next challenge.",
      };

    case "B+":
      return {
        title: "Very strong performance — keep building.",
        message:
          "You demonstrated solid thinking, creativity and execution. With a little more refinement and confidence, your next result can be even stronger.",
      };

    case "B":
      return {
        title: "Good performance — your potential is clear.",
        message:
          "You have built a strong foundation. Keep learning from every challenge, sharpen your approach and continue moving forward with purpose.",
      };

    case "C":
      return {
        title: "A meaningful step forward — keep improving.",
        message:
          "Every evaluation is part of the journey. Use this experience to strengthen your ideas, improve execution and come back with even greater confidence.",
      };

    case "D":
      return {
        title: "Keep going — every attempt builds experience.",
        message:
          "Use this evaluation as a learning opportunity. Reflect, improve and return with renewed focus. Consistent progress comes from persistence.",
      };

    case "F":
      return {
        title: "Keep believing, keep building.",
        message:
          "One result never defines your potential. Learn from this experience, strengthen your approach and take your next step with determination.",
      };

    default:
      if (percentage >= 90) {
        return {
          title: "Exceptional performance — keep raising the standard.",
          message:
            "Your result reflects excellent effort, creativity and execution. Keep pushing your ideas further and continue aiming higher.",
        };
      }

      return {
        title: "Keep learning, creating and moving forward.",
        message:
          "Every challenge brings an opportunity to improve. Carry this experience forward and keep building with confidence.",
      };
  }
}

/* ==========================================================================
   UTILITIES
   ========================================================================== */

function round(n: number) {
  const value = Number(n) || 0;

  return Number.isInteger(value) ? String(value) : value.toFixed(1);
}

function formatSubmittedAt(value: string) {
  try {
    const date = new Date(value);

    if (Number.isNaN(date.getTime())) {
      return "";
    }

    return date.toLocaleDateString("en-IN", {
      day: "2-digit",
      month: "short",
      year: "numeric",
    });
  } catch {
    return "";
  }
}
