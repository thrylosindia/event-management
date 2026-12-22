import { useEffect, useMemo, useState } from "react";
import { useSearchParams, useParams } from "react-router-dom";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Download, Loader2, FileText, AlertTriangle } from "lucide-react";
import { resolveSourceUrls } from "@/lib/file-link";
import { fetchFileBlob } from "@/lib/file-bytes";

/**
 * On-domain document viewer: streams the file through the same-origin
 * `/api/file` proxy so the address bar stays on aarambhathon.in and the
 * backend host is never contacted by the browser (some networks block it).
 * Office formats can't be rendered by the browser, so those are handed to
 * Microsoft's Office viewer (it fetches the file server-side) instead of
 * forcing every reviewer to download the deck.
 */
const OFFICE_EXT = ["ppt", "pptx", "doc", "docx", "xls", "xlsx"];

const FileView = () => {
  const [params] = useSearchParams();
  const { assetId } = useParams();
  const sources = useMemo(() => assetId ? new URLSearchParams({ asset: assetId }) : params, [assetId, params]);
  const name = params.get("n") || "document";
  const [blobUrl, setBlobUrl] = useState<string | null>(null);
  const [type, setType] = useState<string>("");
  const [error, setError] = useState<string | null>(null);

  const ext = useMemo(
    () => (name.split("?")[0].split(".").pop() || "").toLowerCase(),
    [name],
  );
  const isOffice = OFFICE_EXT.includes(ext);

  /** Absolute, publicly reachable URL — required by the Office viewer. */
  const publicUrl = useMemo(() => {
    const candidates = resolveSourceUrls(sources);
    const same = candidates.find((c) => c.startsWith("/"));
    if (same) return new URL(same, window.location.origin).toString();
    return candidates[0] || "";
  }, [sources]);

  const [viewer, setViewer] = useState<"office" | "google">("office");
  // Some networks block the third-party Office renderer; if the frame never
  // reports a load we surface a graceful fallback instead of a blank box.
  const [officeReady, setOfficeReady] = useState(false);
  const [officeStalled, setOfficeStalled] = useState(false);

  useEffect(() => {
    if (!isOffice) return;
    setOfficeReady(false);
    setOfficeStalled(false);
    const t = window.setTimeout(() => setOfficeStalled(true), 9000);
    return () => window.clearTimeout(t);
  }, [isOffice, viewer]);
  const officeSrc = publicUrl
    ? viewer === "office"
      ? `https://view.officeapps.live.com/op/embed.aspx?src=${encodeURIComponent(publicUrl)}`
      : `https://docs.google.com/gview?embedded=1&url=${encodeURIComponent(publicUrl)}`
    : "";

  useEffect(() => {
    let revoke: string | null = null;
    let active = true;
    setError(null); setBlobUrl(null); setType("");
    (async () => {
      const candidates = resolveSourceUrls(sources);
      const { data: session } = await supabase.auth.getSession();
      const headers = session.session ? { Authorization: `Bearer ${session.session.access_token}` } : undefined;
      if (candidates.length === 0) { if (active) setError("No file specified."); return; }
      let lastErr = "Could not load this file.";
      for (const src of candidates) {
        try {
          const blob = await fetchFileBlob(src, headers);
          if (!active) return;
          const url = URL.createObjectURL(blob);
          revoke = url;
          setType(blob.type);
          setBlobUrl(url);
          return;
        } catch (e: any) {
          lastErr = e?.message || lastErr;
        }
      }
      if (active) setError(lastErr);
    })();
    return () => { active = false; if (revoke) URL.revokeObjectURL(revoke); };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [sources]);

  const download = () => {
    const a = document.createElement("a");
    a.href = blobUrl || publicUrl;
    a.download = name;
    document.body.appendChild(a); a.click(); a.remove();
  };

  return (
    <div className="min-h-screen px-4 py-8">
      <div className="container mx-auto max-w-5xl space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2 min-w-0">
            <FileText className="h-5 w-5 text-primary shrink-0" />
            <h1 className="text-lg font-bold truncate">{name}</h1>
          </div>
          <div className="flex items-center gap-2">
            {isOffice && (
              <Button
                variant="outline"
                onClick={() => setViewer((v) => (v === "office" ? "google" : "office"))}
              >
                Preview not loading? Switch viewer
              </Button>
            )}
            <Button onClick={download} disabled={!blobUrl && !publicUrl}>
              <Download className="h-4 w-4 mr-2" /> Download
            </Button>
          </div>
        </div>

        {isOffice && officeSrc && (
          <>
            {officeStalled && !officeReady && (
              <Card className="p-4 flex flex-wrap items-center justify-between gap-3 border-primary/30">
                <span className="text-sm text-muted-foreground">
                  The inline preview is taking longer than usual. Try the other viewer or download the file.
                </span>
                <div className="flex gap-2">
                  <Button
                    size="sm"
                    variant="outline"
                    onClick={() => setViewer((v) => (v === "office" ? "google" : "office"))}
                  >
                    Try {viewer === "office" ? "Google" : "Office"} viewer
                  </Button>
                  <Button size="sm" onClick={download}>
                    <Download className="h-4 w-4 mr-2" /> Download
                  </Button>
                </div>
              </Card>
            )}
            <iframe
              key={viewer}
              title={`${name} preview`}
              src={officeSrc}
              onLoad={() => setOfficeReady(true)}
              className="w-full h-[80vh] rounded-lg border bg-white"
            />
          </>
        )}

        {error && !isOffice && (
          <Card className="p-8 text-center text-destructive flex flex-col items-center gap-3">
            <AlertTriangle className="h-6 w-6" /> {error}
          </Card>
        )}

        {!isOffice && !error && !blobUrl && (
          <Card className="p-16 flex items-center justify-center text-muted-foreground">
            <Loader2 className="h-5 w-5 animate-spin mr-2" /> Loading document…
          </Card>
        )}

        {!isOffice && blobUrl && (
          type.startsWith("image/") ? (
            <img src={blobUrl} alt={name} className="w-full rounded-lg border" />
          ) : (
            <iframe title={name} src={blobUrl} className="w-full h-[85vh] rounded-lg border bg-white" />
          )
        )}

      </div>
    </div>
  );
};

export default FileView;
