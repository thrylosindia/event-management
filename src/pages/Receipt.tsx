import { useEffect, useRef, useState } from "react";
import { useParams, Link } from "react-router-dom";
import { QRCodeSVG } from "qrcode.react";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { toast } from "sonner";
import logo from "@/assets/aarambhathon-logo.png";

type R = {
  found: boolean;
  receipt_no?: string;
  team_id?: string;
  team_name?: string;
  team_leader?: string;
  leader_roll?: string;
  amount?: number;
  transaction_id?: string;
  verified_at?: string;
  registered_at?: string;
  members?: string[];
};

const fmt = (d?: string) =>
  d
    ? new Date(d).toLocaleString("en-IN", {
        dateStyle: "medium",
        timeStyle: "short",
        timeZone: "Asia/Kolkata",
      })
    : "—";

/** Exactly one icon in the entire receipt: the verified tick beside PAID. */
const VerifiedTick = () => (
  <svg width="19" height="19" viewBox="0 0 20 20" aria-hidden="true">
    <circle cx="10" cy="10" r="9" fill="#16A34A" />
    <path
      d="M5.7 10.2 8.55 13l5.75-6"
      fill="none"
      stroke="#fff"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
    />
  </svg>
);

const Receipt = () => {
  const { token = "" } = useParams();
  const [r, setR] = useState<R | null>(null);
  const [busy, setBusy] = useState(false);
  const receiptRef = useRef<HTMLDivElement>(null);
  const frameRef = useRef<HTMLDivElement>(null);
  const [frameW, setFrameW] = useState(794);
  useEffect(() => {
    const el = frameRef.current;
    if (!el) return;
    const ro = new ResizeObserver(([e]) => setFrameW(e.contentRect.width));
    ro.observe(el);
    return () => ro.disconnect();
  }, [r]);
  const scale = Math.min(1, frameW / 794);

  useEffect(() => {
    document.title = "Payment Receipt — AARAMBHATHON 2.0";
    supabase.rpc("get_payment_receipt" as any, { _token: token }).then(({ data, error }) => {
      setR(error ? { found: false } : (data as any) || { found: false });
    });
  }, [token]);

  const download = async () => {
    if (!receiptRef.current || !r?.found || busy) return;
    setBusy(true);

    try {
      const [{ toPng }, { jsPDF }] = await Promise.all([import("html-to-image"), import("jspdf")]);

      const node = receiptRef.current;
      await new Promise<void>((resolve) => requestAnimationFrame(() => resolve()));

      const png = await toPng(node, {
        pixelRatio: 3,
        backgroundColor: "#ffffff",
        cacheBust: true,
        width: 794,
        height: 1123,
        style: {
          width: "794px",
          height: "1123px",
          margin: "0",
          transform: "none",
        },
      });

      const pdf = new jsPDF({
        orientation: "portrait",
        unit: "mm",
        format: "a4",
        compress: true,
      });

      pdf.addImage(png, "PNG", 0, 0, 210, 297, undefined, "FAST");
      pdf.save(`AARAMBHATHON-Receipt-${r.receipt_no || "receipt"}.pdf`);
      toast.success("Receipt PDF downloaded");
    } catch (error) {
      console.error("Receipt PDF generation failed:", error);
      toast.error("Could not generate the PDF. Please try again.");
    } finally {
      setBusy(false);
    }
  };

  if (!r) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[#edf0f3] px-5">
        <div className="text-center">
          <div className="mx-auto mb-4 h-8 w-8 animate-spin rounded-full border-[3px] border-[#d5d9de] border-t-[#111111]" />
          <p className="text-sm font-medium text-[#4b5563]">Preparing your receipt…</p>
        </div>
      </div>
    );
  }

  if (!r.found) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[#edf0f3] px-5 py-10">
        <div className="w-full max-w-[460px] rounded-[28px] border border-black/[0.08] bg-white p-8 text-center shadow-[0_24px_70px_rgba(0,0,0,.12)]">
          <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-[#111111] text-lg font-bold text-white">
            !
          </div>
          <h1 className="mt-5 text-[24px] font-bold tracking-[-0.03em] text-[#111111]">Receipt not found</h1>
          <p className="mt-2 text-[14px] leading-6 text-[#667085]">
            This receipt link is invalid, or the payment has not been verified yet.
          </p>
          <Button asChild className="mt-6 rounded-full bg-[#111111] px-6 hover:bg-black">
            <Link to="/">Go to homepage</Link>
          </Button>
        </div>
      </div>
    );
  }

  const detailCard = (label: string, value?: string | number | null, mono = false) => (
    <div
      style={{
        minHeight: 76,
        padding: "14px 16px 13px",
        borderRadius: 17,
        border: "1px solid #E5E7EB",
        background: "#FFFFFF",
        boxShadow: "0 2px 8px rgba(15,23,42,.035)",
        display: "flex",
        flexDirection: "column",
        justifyContent: "center",
      }}
    >
      <div
        style={{
          color: "#737B87",
          fontSize: 9,
          lineHeight: "13px",
          fontWeight: 800,
          letterSpacing: ".12em",
          textTransform: "uppercase",
        }}
      >
        {label}
      </div>
      <div
        style={{
          marginTop: 6,
          color: "#111827",
          fontSize: 12.5,
          lineHeight: "17px",
          fontWeight: 750,
          overflowWrap: "anywhere",
          fontFamily: mono ? "ui-monospace, SFMono-Regular, Menlo, monospace" : "Inter, Segoe UI, Arial, sans-serif",
        }}
      >
        {value ?? "—"}
      </div>
    </div>
  );

  return (
    <div className="min-h-screen bg-[#edf0f3] px-4 py-8 sm:px-6 sm:py-10">
      <div className="mx-auto flex max-w-[920px] flex-col items-center">
        <div className="mb-7 flex w-full justify-center">
          <Button
            type="button"
            onClick={download}
            disabled={busy}
            className="h-12 rounded-full bg-[#0d0d0d] px-7 text-[14px] font-bold text-white shadow-[0_12px_30px_rgba(0,0,0,.2)] transition hover:-translate-y-0.5 hover:bg-black disabled:cursor-wait disabled:opacity-70"
          >
            {busy ? "Generating PDF…" : "Download Receipt PDF"}
          </Button>
        </div>

        <div ref={frameRef} className="w-full" style={{ height: 1123 * scale }}>
          <div
            style={{
              width: 794,
              transform: `scale(${scale})`,
              transformOrigin: "top left",
              marginLeft: Math.max(0, (frameW - 794 * scale) / 2),
            }}
          >
            <div
              ref={receiptRef}
              style={{
                width: 794,
                height: 1123,
                background: "#F7F8FA",
                color: "#111827",
                overflow: "hidden",
                fontFamily: "Inter, Segoe UI, Arial, sans-serif",
                boxShadow: "0 28px 90px rgba(15,23,42,.18)",
                position: "relative",
              }}
            >
              {/* BLACK HEADER */}
              <header
                style={{
                  height: 151,
                  padding: "31px 52px 27px",
                  background: "#080808",
                  color: "#FFFFFF",
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "space-between",
                  gap: 28,
                }}
              >
                <div style={{ display: "flex", alignItems: "center", gap: 16, minWidth: 0 }}>
                  <div
                    style={{
                      height: 58,
                      minWidth: 58,
                      display: "flex",
                      alignItems: "center",
                      justifyContent: "flex-start",
                    }}
                  >
                    <img
                      src={logo}
                      alt="Aarambhathon"
                      crossOrigin="anonymous"
                      style={{
                        height: 52,
                        width: "auto",
                        maxWidth: 150,
                        objectFit: "contain",
                        display: "block",
                      }}
                    />
                  </div>
                  <div style={{ minWidth: 0 }}>
                    <div style={{ fontSize: 17, lineHeight: "21px", fontWeight: 900, letterSpacing: ".07em" }}>
                      AARAMBHATHON 2.0
                    </div>
                    <div
                      style={{
                        marginTop: 5,
                        fontSize: 10,
                        lineHeight: "14px",
                        fontWeight: 600,
                        color: "#B7BDC6",
                        letterSpacing: ".06em",
                      }}
                    >
                      K.R. MANGALAM UNIVERSITY
                    </div>
                  </div>
                </div>

                <div style={{ textAlign: "right", flexShrink: 0 }}>
                  <div style={{ fontSize: 9, fontWeight: 850, letterSpacing: ".18em", color: "#FFFFFF" }}>
                    PAYMENT RECEIPT
                  </div>
                  <div
                    style={{
                      marginTop: 8,
                      fontSize: 14,
                      lineHeight: "18px",
                      fontWeight: 800,
                      color: "#FFFFFF",
                      overflowWrap: "anywhere",
                    }}
                  >
                    {r.receipt_no || "—"}
                  </div>
                  <div style={{ marginTop: 4, fontSize: 9, color: "#8E959F" }}>Official transaction record</div>
                </div>
              </header>

              <div style={{ padding: "27px 52px 0" }}>
                {/* Intro / paid status */}
                <div
                  style={{
                    minHeight: 72,
                    borderRadius: 20,
                    background: "#FFFFFF",
                    border: "1px solid #E1E5EA",
                    boxShadow: "0 3px 12px rgba(15,23,42,.035)",
                    padding: "15px 18px",
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "space-between",
                    gap: 20,
                  }}
                >
                  <div>
                    <div
                      style={{
                        color: "#16181C",
                        fontSize: 10,
                        fontWeight: 900,
                        letterSpacing: ".13em",
                        textTransform: "uppercase",
                      }}
                    >
                      Registration payment
                    </div>
                    <div style={{ marginTop: 5, color: "#6B7280", fontSize: 11, lineHeight: "16px" }}>
                      Successful payment recorded for this hackathon team.
                    </div>
                  </div>
                  <div style={{ display: "flex", alignItems: "center", gap: 7, flexShrink: 0 }}>
                    <VerifiedTick />
                    <span style={{ color: "#15803D", fontSize: 11, fontWeight: 900, letterSpacing: ".12em" }}>
                      PAID
                    </span>
                  </div>
                </div>

                {/* Every detail gets its own curved card */}
                <section style={{ marginTop: 18 }}>
                  <div
                    style={{
                      marginBottom: 9,
                      color: "#30343A",
                      fontSize: 10,
                      fontWeight: 900,
                      letterSpacing: ".14em",
                      textTransform: "uppercase",
                    }}
                  >
                    Registration details
                  </div>
                  <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 10 }}>
                    {detailCard("Receipt number", r.receipt_no, true)}
                    {detailCard("Team ID", r.team_id, true)}
                    {detailCard("Team name", r.team_name)}
                    {detailCard("Team leader", r.team_leader)}
                    {detailCard("Transaction ID", r.transaction_id, true)}
                    {detailCard("Registered on", fmt(r.registered_at))}
                    {detailCard("Verified on", fmt(r.verified_at))}
                    {detailCard("Description", "Hackathon registration fee (per team)")}
                  </div>
                </section>

                {/* Members */}
                {!!r.members?.filter(Boolean).length && (
                  <section
                    style={{
                      marginTop: 17,
                      borderRadius: 20,
                      border: "1px solid #E1E5EA",
                      background: "#FFFFFF",
                      boxShadow: "0 3px 12px rgba(15,23,42,.035)",
                      padding: "16px 18px 17px",
                    }}
                  >
                    <div
                      style={{
                        color: "#737B87",
                        fontSize: 9,
                        fontWeight: 900,
                        letterSpacing: ".13em",
                        textTransform: "uppercase",
                      }}
                    >
                      Team members
                    </div>
                    <div
                      style={{ marginTop: 8, color: "#111827", fontSize: 11.5, lineHeight: "18px", fontWeight: 650 }}
                    >
                      {r.members.filter(Boolean).join("  •  ")}
                    </div>
                  </section>
                )}

                {/* Lower-page confirmation area — fills the page without adding visual clutter */}
                <section
                  style={{
                    marginTop: 18,
                    minHeight: 112,
                    borderRadius: 22,
                    border: "1px solid #E1E5EA",
                    background: "#FFFFFF",
                    overflow: "hidden",
                    position: "relative",
                    boxShadow: "0 3px 12px rgba(15,23,42,.03)",
                  }}
                >
                  <div
                    style={{
                      position: "absolute",
                      right: -34,
                      top: -44,
                      width: 190,
                      height: 190,
                      borderRadius: "50%",
                      background: "#F1F3F5",
                    }}
                  />
                  <div
                    style={{
                      position: "absolute",
                      right: 26,
                      bottom: -62,
                      width: 150,
                      height: 150,
                      borderRadius: "50%",
                      border: "1px solid #E7E9EC",
                    }}
                  />
                  <div style={{ position: "relative", padding: "18px 20px" }}>
                    <div
                      style={{
                        color: "#737B87",
                        fontSize: 9,
                        fontWeight: 900,
                        letterSpacing: ".14em",
                        textTransform: "uppercase",
                      }}
                    >
                      Official payment record
                    </div>
                    <div
                      style={{
                        marginTop: 7,
                        maxWidth: 535,
                        color: "#16181C",
                        fontSize: 12,
                        lineHeight: "18px",
                        fontWeight: 650,
                      }}
                    >
                      This receipt confirms that the registration payment associated with this team has been
                      successfully recorded and verified.
                    </div>
                    <div style={{ marginTop: 11, display: "flex", alignItems: "center", gap: 7 }}>
                      <span
                        style={{
                          height: 5,
                          width: 5,
                          borderRadius: "50%",
                          background: "#16A34A",
                          display: "inline-block",
                        }}
                      />
                      <span style={{ color: "#4B5563", fontSize: 9.5, fontWeight: 750, letterSpacing: ".03em" }}>
                        Keep this receipt for your registration records
                      </span>
                    </div>
                  </div>
                </section>

                {/* Amount card */}
                <section
                  style={{
                    marginTop: 17,
                    borderRadius: 22,
                    background: "#111111",
                    color: "#FFFFFF",
                    overflow: "hidden",
                    display: "grid",
                    gridTemplateColumns: "1fr 156px",
                    minHeight: 150,
                    boxShadow: "0 12px 28px rgba(0,0,0,.12)",
                  }}
                >
                  <div
                    style={{ padding: "22px 24px", display: "flex", flexDirection: "column", justifyContent: "center" }}
                  >
                    <div
                      style={{
                        color: "#AEB4BC",
                        fontSize: 9,
                        fontWeight: 900,
                        letterSpacing: ".15em",
                        textTransform: "uppercase",
                      }}
                    >
                      Total amount paid
                    </div>
                    <div
                      style={{
                        marginTop: 7,
                        color: "#FFFFFF",
                        fontSize: 37,
                        lineHeight: "42px",
                        fontWeight: 900,
                        letterSpacing: "-.045em",
                      }}
                    >
                      ₹{Number(r.amount ?? 500).toLocaleString("en-IN")}.00
                    </div>
                    <div
                      style={{ marginTop: 7, color: "#7EE2A8", fontSize: 9.5, fontWeight: 800, letterSpacing: ".10em" }}
                    >
                      SUCCESSFUL PAYMENT · UPI
                    </div>
                  </div>
                  <div
                    style={{
                      background: "#191919",
                      borderLeft: "1px solid #303030",
                      display: "flex",
                      flexDirection: "column",
                      alignItems: "center",
                      justifyContent: "center",
                      gap: 7,
                    }}
                  >
                    <div style={{ background: "#FFFFFF", padding: 8, borderRadius: 12 }}>
                      <QRCodeSVG
                        value={typeof window !== "undefined" ? window.location.href : ""}
                        size={91}
                        level="M"
                        bgColor="#FFFFFF"
                        fgColor="#111111"
                      />
                    </div>
                    <div style={{ fontSize: 7.5, fontWeight: 800, letterSpacing: ".12em", color: "#B6BCC5" }}>
                      VERIFY RECEIPT
                    </div>
                  </div>
                </section>
              </div>

              {/* BLACK FOOTER */}
              <footer
                style={{
                  position: "absolute",
                  left: 0,
                  right: 0,
                  bottom: 0,
                  height: 92,
                  padding: "17px 52px",
                  background: "#080808",
                  color: "#A8AFB8",
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "space-between",
                  gap: 25,
                }}
              >
                <div style={{ maxWidth: 515, fontSize: 8.5, lineHeight: "14px" }}>
                  This is a computer-generated payment receipt issued for AARAMBHATHON 2.0. No physical signature is
                  required. Please retain this document for your records.
                </div>
                <div style={{ textAlign: "right", whiteSpace: "nowrap" }}>
                  <div style={{ color: "#FFFFFF", fontSize: 9.5, fontWeight: 850, letterSpacing: ".08em" }}>
                    AARAMBHATHON 2.0
                  </div>
                  <div style={{ marginTop: 4, color: "#858C95", fontSize: 8.5 }}>aarambhathon.in</div>
                </div>
              </footer>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

export default Receipt;
