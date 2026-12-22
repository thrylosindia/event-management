import jsPDF from "jspdf";
import logoLight from "@/assets/aarambhathon-logo.png";
import logoDark from "@/assets/aarambhathon-logo-dark.png";

/**
 * Shared branded A4 document chrome for every exported PDF:
 * black page frame, header band with the AARAMBHATHON mark, a faint
 * watermark behind the content and a matching footer band.
 * Deliberately free of timestamps so exports read as formal documents.
 */

export type Align = "left" | "center" | "right";

export interface Column {
  key: string;
  label: string;
  /** Relative weight used to distribute the available table width. */
  weight: number;
  align?: Align;
  bold?: boolean;
}

const dataUrlCache = new Map<string, string | null>();

async function loadImage(src: string): Promise<string | null> {
  if (dataUrlCache.has(src)) return dataUrlCache.get(src)!;
  try {
    const res = await fetch(src);
    const blob = await res.blob();
    const out = await new Promise<string>((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => resolve(reader.result as string);
      reader.onerror = reject;
      reader.readAsDataURL(blob);
    });
    dataUrlCache.set(src, out);
    return out;
  } catch {
    dataUrlCache.set(src, null);
    return null;
  }
}

/** Logo aspect ratio (473 x 527) — keeps every placement undistorted. */
const LOGO_RATIO = 473 / 527;

export const M = 0;               // bands run edge-to-edge — no outer frame lines
export const HEADER_H = 138;
export const FOOTER_H = 92;

export interface Chrome {
  doc: jsPDF;
  pageW: number;
  pageH: number;
  bodyX: number;
  bodyW: number;
  headerH: number;
  footerH: number;
  drawChrome: () => void;
}

export async function createBrandedDoc(orientation: "portrait" | "landscape" = "portrait"): Promise<Chrome> {
  const doc = new jsPDF({ orientation, unit: "pt", format: "a4" });
  const pageW = doc.internal.pageSize.getWidth();
  const pageH = doc.internal.pageSize.getHeight();
  const light = await loadImage(logoLight);
  const dark = await loadImage(logoDark);

  // Landscape pages get slimmer bands so more rows fit per page.
  const land = orientation === "landscape";
  const headerH = land ? 104 : HEADER_H;
  const footerH = land ? 68 : FOOTER_H;
  const logoH = land ? 40 : 56;
  const wordSize = land ? 21 : 26;

  const bodyX = 40;
  const bodyW = pageW - 80;

  const drawLogo = (img: string, cx: number, top: number, h: number) => {
    const w = h * LOGO_RATIO;
    doc.addImage(img, "PNG", cx - w / 2, top, w, h);
  };

  /**
   * jsPDF's `align: "center"` ignores `charSpace`, which pushed every tracked
   * line (notably the tagline) visibly to the right. Measure it ourselves.
   */
  const centered = (text: string, cx: number, y: number, charSpace = 0) => {
    const w = doc.getTextWidth(text) + charSpace * Math.max(0, text.length - 1);
    doc.text(text, cx - w / 2, y, { charSpace, baseline: "middle" });
  };

  const drawChrome = () => {
    doc.setFillColor(255, 255, 255);
    doc.rect(0, 0, pageW, pageH, "F");

    // Header band — flush to the page edges, no framing rules above it
    doc.setFillColor(8, 8, 10);
    doc.rect(0, 0, pageW, headerH, "F");
    if (light) drawLogo(light, pageW / 2, 14, logoH);
    doc.setTextColor(255, 255, 255);
    doc.setFont("helvetica", "bold");
    doc.setFontSize(wordSize);
    centered("AARAMBHATHON", pageW / 2, logoH + 32, 2);
    doc.setFont("helvetica", "normal");
    doc.setFontSize(8.5);
    doc.setTextColor(180, 180, 188);
    centered("INNOVATE  •  COLLABORATE  •  ELEVATE", pageW / 2, headerH - 18, 2.4);
    // Brand accent rule closing the header band
    doc.setFillColor(0, 194, 255);
    doc.rect(0, headerH - 3, pageW, 3, "F");

    // Watermark (dark mark, very low opacity, on the white body)
    if (dark) {
      const h = Math.min(pageH, pageW) * 0.62;
      const w = h * LOGO_RATIO;
      const d = doc as any;
      d.saveGraphicsState?.();
      if (d.GState) d.setGState?.(new d.GState({ opacity: 0.045 }));
      doc.addImage(dark, "PNG", (pageW - w) / 2, (pageH - h) / 2 + 20, w, h);
      d.restoreGraphicsState?.();
    }

    // Footer band
    const fy = pageH - footerH;
    doc.setFillColor(8, 8, 10);
    doc.rect(0, fy, pageW, footerH, "F");
    doc.setFillColor(0, 194, 255);
    doc.rect(0, fy, pageW, 3, "F");
    doc.setFont("helvetica", "bold");
    doc.setFontSize(15);
    const wordW = doc.getTextWidth("AARAMBHATHON") + 1.5 * 12;
    const markH = land ? 24 : 30;
    const markW = markH * LOGO_RATIO;
    const groupW = markW + 12 + wordW;
    const gx = pageW / 2 - groupW / 2;
    if (light) doc.addImage(light, "PNG", gx, fy + 12, markW, markH);
    doc.setTextColor(255, 255, 255);
    doc.text("AARAMBHATHON", gx + markW + 12, fy + 12 + markH / 2, { charSpace: 1.5, baseline: "middle" });
    doc.setFont("helvetica", "normal");
    doc.setFontSize(8);
    doc.setTextColor(185, 185, 190);
    centered("INNOVATE  •  COLLABORATE  •  ELEVATE", pageW / 2, fy + footerH - 28, 2.2);
    doc.setTextColor(140, 140, 148);
    centered("aarambhathon.in", pageW / 2, fy + footerH - 14);
  };

  return { doc, pageW, pageH, bodyX, bodyW, headerH, footerH, drawChrome };
}

/** Truncates text so it never bleeds into the neighbouring column. */
export function fit(doc: jsPDF, text: string, maxW: number) {
  let t = String(text ?? "");
  if (doc.getTextWidth(t) <= maxW) return t;
  while (t.length > 1 && doc.getTextWidth(t + "…") > maxW) t = t.slice(0, -1);
  return t + "…";
}

export interface TableOptions {
  title: string;
  subtitle?: string;
  columns: Column[];
  rows: Record<string, string>[];
  fileName: string;
  orientation?: "portrait" | "landscape";
  /** Highlights the last column (used for totals). */
  emphasizeLast?: boolean;
}

/**
 * Renders a fully-aligned branded table document. Column widths are
 * distributed from weights so the table always spans the body exactly —
 * this is what keeps headers and cells perfectly in line.
 */
export async function exportBrandedTable(opts: TableOptions) {
  const orientation = opts.orientation || "portrait";
  const { doc, pageW, pageH, bodyX, bodyW, headerH, footerH, drawChrome } = await createBrandedDoc(orientation);

  const totalWeight = opts.columns.reduce((s, c) => s + c.weight, 0) || 1;
  const widths = opts.columns.map((c) => (c.weight / totalWeight) * bodyW);
  // Absorb rounding into the widest column so the right edge lands exactly on bodyW.
  const drift = bodyW - widths.reduce((s, w) => s + w, 0);
  widths[widths.indexOf(Math.max(...widths))] += drift;

  const TITLE_TOP = M + headerH + 34;
  const HEAD_H = 36;
  const ROW_H = 23;
  const bottomLimit = pageH - M - footerH - 30;

  const cellX = (i: number, align: Align) => {
    const x = bodyX + widths.slice(0, i).reduce((s, w) => s + w, 0);
    if (align === "center") return x + widths[i] / 2;
    if (align === "right") return x + widths[i] - 8;
    return x + 8;
  };

  const drawTitle = () => {
    const y = TITLE_TOP;
    doc.setFont("helvetica", "bold");
    doc.setFontSize(16);
    doc.setTextColor(12, 12, 14);
    doc.text(fit(doc, opts.title, bodyW), bodyX, y, { baseline: "middle" });
    if (opts.subtitle) {
      doc.setFont("helvetica", "normal");
      doc.setFontSize(9.5);
      doc.setTextColor(110, 110, 118);
      doc.text(fit(doc, opts.subtitle, bodyW), bodyX, y + 18, { baseline: "middle" });
    }
    doc.setDrawColor(20, 20, 24);
    doc.setLineWidth(1);
    const ly = y + (opts.subtitle ? 34 : 20);
    doc.line(bodyX, ly, bodyX + bodyW, ly);
    return ly + 22;
  };

  const drawHeaderRow = (y: number) => {
    doc.setFillColor(10, 10, 12);
    doc.rect(bodyX, y, bodyW, HEAD_H, "F");
    doc.setTextColor(255, 255, 255);
    doc.setFont("helvetica", "bold");
    opts.columns.forEach((c, i) => {
      const align = c.align || "left";
      // Wrap on word boundaries, then shrink until the longest line fits.
      const words = String(c.label).split(/\s+/);
      let size = 8.5;
      let lines: string[] = [];
      for (;;) {
        doc.setFontSize(size);
        lines = [];
        let cur = "";
        words.forEach((w) => {
          const t = cur ? `${cur} ${w}` : w;
          if (doc.getTextWidth(t) <= widths[i] - 12) cur = t;
          else { if (cur) lines.push(cur); cur = w; }
        });
        if (cur) lines.push(cur);
        const longest = Math.max(...lines.map((l) => doc.getTextWidth(l)));
        if ((longest <= widths[i] - 12 && lines.length <= 2) || size <= 5.5) break;
        size -= 0.25;
      }
      const lh = size + 2.5;
      const startY = y + HEAD_H / 2 - ((lines.length - 1) * lh) / 2;
      lines.forEach((ln, li) => {
        doc.text(ln, cellX(i, align), startY + li * lh, { align, baseline: "middle" });
      });
    });
    doc.setFontSize(9);
    return y + HEAD_H;
  };

  drawChrome();
  let y = drawTitle();
  y = drawHeaderRow(y);
  const tableTop = y - HEAD_H;
  let sectionTop = tableTop;

  const closeSection = (endY: number) => {
    doc.setDrawColor(20, 20, 24);
    doc.setLineWidth(1);
    doc.rect(bodyX, sectionTop, bodyW, endY - sectionTop, "S");
  };

  opts.rows.forEach((row, i) => {
    if (y + ROW_H > bottomLimit) {
      closeSection(y);
      doc.addPage();
      drawChrome();
      y = drawHeaderRow(M + headerH + 30);
      sectionTop = y - HEAD_H;
    }
    if (i % 2 === 1) {
      doc.setFillColor(245, 245, 249);
      doc.rect(bodyX, y, bodyW, ROW_H, "F");
    }
    doc.setDrawColor(226, 226, 232);
    doc.setLineWidth(0.5);
    doc.line(bodyX, y + ROW_H, bodyX + bodyW, y + ROW_H);

    opts.columns.forEach((c, idx) => {
      const align = c.align || "left";
      const isLast = opts.emphasizeLast && idx === opts.columns.length - 1;
      doc.setFont("helvetica", isLast || c.bold ? "bold" : "normal");
      doc.setFontSize(9);
      doc.setTextColor(isLast ? 10 : 34, isLast ? 10 : 34, isLast ? 12 : 38);
      const value = fit(doc, row[c.key] ?? "", widths[idx] - 16);
      doc.text(value, cellX(idx, align), y + ROW_H / 2, { align, baseline: "middle" });
    });
    y += ROW_H;
  });
  closeSection(y);

  const pages = doc.getNumberOfPages();
  for (let p = 1; p <= pages; p++) {
    doc.setPage(p);
    doc.setFillColor(10, 10, 12);
    const w = 92, h = 16, bx = pageW / 2 - w / 2, by = pageH - M - footerH - 23;
    doc.roundedRect(bx, by, w, h, 3, 3, "F");
    doc.setFont("helvetica", "normal");
    doc.setFontSize(8);
    doc.setTextColor(255, 255, 255);
    doc.text(`Page ${p} of ${pages}`, pageW / 2, by + h / 2, { align: "center", baseline: "middle" });
  }

  doc.save(opts.fileName);
}
