import { useRef } from "react";
import { Scanner, type IDetectedBarcode } from "@yudiel/react-qr-scanner";

interface Props {
  /** Called with the decoded text of every accepted scan. */
  onResult: (value: string) => void;
  onError?: (error: unknown) => void;
  /** Ignore the same code if re-read within this window (ms). */
  dedupeMs?: number;
  /** Pause decoding (camera stays on) — useful while a check-in is saving. */
  paused?: boolean;
  className?: string;
}

/**
 * Shared continuous QR scanner.
 *
 * Keeps decoding one code after another without the operator having to stop and
 * restart the camera: the underlying scanner never unmounts, and repeats of the
 * same code are suppressed for `dedupeMs` instead of freezing the stream.
 */
const QrCameraScanner = ({ onResult, onError, dedupeMs = 2500, paused = false, className }: Props) => {
  const last = useRef<{ code: string; at: number }>({ code: "", at: 0 });

  return (
    <div className={className}>
      <Scanner
        formats={["qr_code"]}
        constraints={{ facingMode: "environment" }}
        scanDelay={250}
        allowMultiple
        paused={paused}
        components={{ finder: false, torch: true }}
        styles={{ container: { width: "100%" }, video: { width: "100%", objectFit: "cover" } }}
        onError={(e) => onError?.(e)}
        onScan={(codes: IDetectedBarcode[]) => {
          const value = codes?.[0]?.rawValue?.trim();
          if (!value) return;
          const now = Date.now();
          if (last.current.code === value && now - last.current.at < dedupeMs) return;
          last.current = { code: value, at: now };
          onResult(value);
        }}
      />
    </div>
  );
};

export default QrCameraScanner;
