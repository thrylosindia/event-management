import { useMemo, useState } from "react";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { QrCode, Download, ExternalLink } from "lucide-react";

interface Props {
  /** Participants to pick from (member_credentials rows). */
  members?: any[];
}

const SIZES = [300, 500, 800, 1200];

/**
 * Generates a printable verification QR image for certificates. The QR encodes
 * https://aarambhathon.in/verify?id=MEMBER_ID so scanning a printed certificate
 * lands directly on the verification page with the result pre-loaded.
 */
const CertificateQrGenerator = ({ members = [] }: Props) => {
  const [id, setId] = useState("");
  const [size, setSize] = useState(500);
  const [search, setSearch] = useState("");

  const target = id.trim().toUpperCase();
  const verifyUrl = target ? `https://aarambhathon.in/verify?id=${encodeURIComponent(target)}` : "";
  const qrSrc = useMemo(
    () =>
      verifyUrl
        ? `https://api.qrserver.com/v1/create-qr-code/?size=${size}x${size}&margin=8&ecc=H&data=${encodeURIComponent(verifyUrl)}`
        : "",
    [verifyUrl, size],
  );

  const suggestions = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return [];
    return members
      .filter(
        (m) =>
          m.member_id?.toLowerCase().includes(q) ||
          m.member_name?.toLowerCase().includes(q) ||
          m.team_id?.toLowerCase().includes(q),
      )
      .slice(0, 8);
  }, [members, search]);

  const download = async () => {
    if (!qrSrc) return;
    const res = await fetch(qrSrc);
    const blob = await res.blob();
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = `AARAMBHATHON_QR_${target}.png`;
    a.click();
    URL.revokeObjectURL(a.href);
  };

  return (
    <Card className="coordinator-card p-6">
      <div className="flex items-center gap-3 mb-2">
        <QrCode className="h-6 w-6 text-primary" />
        <h2 className="text-xl font-bold">Certificate Verification QR</h2>
      </div>
      <p className="text-sm text-muted-foreground mb-4">
        Create a high-resolution QR image to print on certificates. Scanning it opens the
        /verify page with that participant already verified.
      </p>

      <div className="grid gap-6 lg:grid-cols-[1fr_auto]">
        <div className="space-y-3 max-w-md">
          <Input
            placeholder="Search participant by name, ID or team…"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
          {suggestions.length > 0 && (
            <div className="rounded-xl border divide-y max-h-56 overflow-y-auto">
              {suggestions.map((m) => (
                <button
                  key={m.id || m.member_id}
                  type="button"
                  onClick={() => { setId(m.member_id); setSearch(""); }}
                  className="w-full text-left px-3 py-2 hover:bg-primary/10 transition-colors"
                >
                  <span className="text-sm font-medium">{m.member_name}</span>{" "}
                  <span className="font-mono text-xs text-primary">{m.member_id}</span>
                </button>
              ))}
            </div>
          )}

          <Input
            placeholder="Member ID (e.g. AARAMBHAN005Q9C)"
            value={id}
            onChange={(e) => setId(e.target.value.toUpperCase())}
            className="font-mono tracking-wider"
          />

          <div className="flex flex-wrap gap-2">
            {SIZES.map((s) => (
              <Button key={s} size="sm" variant={size === s ? "default" : "outline"} onClick={() => setSize(s)}>
                {s}px
              </Button>
            ))}
          </div>

          <div className="flex flex-wrap gap-2">
            <Button onClick={download} disabled={!qrSrc}>
              <Download className="mr-2 h-4 w-4" /> Download PNG
            </Button>
            {verifyUrl && (
              <Button variant="outline" asChild>
                <a href={verifyUrl} target="_blank" rel="noreferrer">
                  <ExternalLink className="mr-2 h-4 w-4" /> Test link
                </a>
              </Button>
            )}
          </div>
          {verifyUrl && <p className="text-xs text-muted-foreground break-all">{verifyUrl}</p>}
        </div>

        <div className="flex items-start justify-center">
          {qrSrc ? (
            <img
              src={qrSrc}
              alt={`Verification QR for ${target}`}
              className="h-56 w-56 rounded-xl border border-primary/20 bg-white p-2"
            />
          ) : (
            <div className="h-56 w-56 rounded-xl border border-dashed border-primary/25 grid place-items-center text-xs text-muted-foreground text-center px-4">
              Pick a participant to preview the QR
            </div>
          )}
        </div>
      </div>
    </Card>
  );
};

export default CertificateQrGenerator;
