import { useEffect, useState } from "react";
import { brandedFileId, assetStreamUrl } from "@/lib/file-link";
import { fetchFileBlob } from "@/lib/file-bytes";

/** Managed media is rendered from bytes, never from a provider URL in the DOM. */
export function useFileMedia(src?: string | null) {
  const [media, setMedia] = useState<{ source: string; url: string; type: string } | null>(null);
  const asset = brandedFileId(src);
  useEffect(() => {
    if (!src || !asset) return;
    let cancelled = false;
    let objectUrl: string | undefined;
    fetchFileBlob(assetStreamUrl(asset)).then(blob => {
      if (cancelled) return;
      objectUrl = URL.createObjectURL(blob);
      setMedia({ source: src, url: objectUrl, type: blob.type });
    }).catch(() => { if (!cancelled) setMedia({ source: src, url: "", type: "" }); });
    return () => { cancelled = true; if (objectUrl) URL.revokeObjectURL(objectUrl); };
  }, [src, asset]);
  return asset ? media?.source === src ? media : null : { source: src || "", url: src || "", type: "" };
}