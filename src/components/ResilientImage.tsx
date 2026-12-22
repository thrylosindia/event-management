import { useEffect, useState, type ImgHTMLAttributes, type ReactNode } from "react";
import { useFileMedia } from "@/hooks/use-file-media";

type Props = Omit<ImgHTMLAttributes<HTMLImageElement>, "src"> & {
  src?: string | null;
  fallback?: ReactNode;
};

/** Tries the same-origin media route first, then the stored source. */
const ResilientImage = ({ src, fallback = null, onError, ...props }: Props) => {
  const media = useFileMedia(src);
  const candidates = media?.url ? [media.url] : [];
  const [index, setIndex] = useState(0);
  const [videoMode, setVideoMode] = useState(false);

  useEffect(() => {
    setIndex(0);
    setVideoMode(false);
  }, [src]);
  if (!candidates[index]) return <>{fallback}</>;

  if (videoMode || media?.type.startsWith("video/")) {
    return (
      <video
        src={candidates[index]}
        className={props.className}
        autoPlay
        muted
        loop
        playsInline
        aria-label={props.alt}
        onError={() => setIndex((current) => current + 1)}
      />
    );
  }

  return (
    <img
      {...props}
      src={candidates[index]}
      onError={(event) => {
        onError?.(event);
        if (index < candidates.length - 1) setIndex((current) => current + 1);
        else {
          setIndex(0);
          setVideoMode(true);
        }
      }}
    />
  );
};

export default ResilientImage;