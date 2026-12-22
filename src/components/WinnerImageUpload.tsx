import { useState, useRef, useCallback } from "react";
import ReactCrop, { type Crop, type PixelCrop, centerCrop, makeAspectCrop } from "react-image-crop";
import "react-image-crop/dist/ReactCrop.css";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Upload, Crop as CropIcon, Check } from "lucide-react";
import { uploadToStorage } from "@/lib/telegram-upload";
import { toast } from "sonner";

interface WinnerImageUploadProps {
  teamId: string;
  rank: number;
  currentPhotoUrl?: string;
  onUploaded: (url: string) => void;
}

function centerAspectCrop(mediaWidth: number, mediaHeight: number, aspect: number): Crop {
  return centerCrop(
    makeAspectCrop({ unit: "%", width: 90 }, aspect, mediaWidth, mediaHeight),
    mediaWidth,
    mediaHeight
  );
}

async function getCroppedBlob(image: HTMLImageElement, crop: PixelCrop): Promise<Blob> {
  const canvas = document.createElement("canvas");
  const scaleX = image.naturalWidth / image.width;
  const scaleY = image.naturalHeight / image.height;
  canvas.width = crop.width;
  canvas.height = crop.height;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("Image cropping is unavailable");
  ctx.drawImage(
    image,
    crop.x * scaleX,
    crop.y * scaleY,
    crop.width * scaleX,
    crop.height * scaleY,
    0,
    0,
    crop.width,
    crop.height
  );
  return new Promise((resolve, reject) => canvas.toBlob((blob) => blob ? resolve(blob) : reject(new Error("Could not crop image")), "image/jpeg", 0.9));
}

const WinnerImageUpload = ({ teamId, rank, currentPhotoUrl, onUploaded }: WinnerImageUploadProps) => {
  const [open, setOpen] = useState(false);
  const [imgSrc, setImgSrc] = useState("");
  const [crop, setCrop] = useState<Crop>();
  const [completedCrop, setCompletedCrop] = useState<PixelCrop>();
  const [uploading, setUploading] = useState(false);
  const imgRef = useRef<HTMLImageElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  const rankLabels: Record<number, string> = { 1: "🥇 1st Place", 2: "🥈 2nd Place", 3: "🥉 3rd Place" };

  const onFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      setImgSrc(reader.result as string);
      setOpen(true);
    };
    reader.readAsDataURL(file);
  };

  const onImageLoad = useCallback((e: React.SyntheticEvent<HTMLImageElement>) => {
    const { width, height } = e.currentTarget;
    setCrop(centerAspectCrop(width, height, 16 / 9));
  }, []);

  const handleUpload = async () => {
    if (!completedCrop || !imgRef.current) return;
    setUploading(true);
    try {
      const blob = await getCroppedBlob(imgRef.current, completedCrop);
      const file = new File([blob], `rank-${rank}-${teamId}.jpg`, { type: "image/jpeg" });
      onUploaded(await uploadToStorage(file, `winners/${teamId}`));
      setOpen(false);
      setImgSrc("");
      toast.success("Winner photo uploaded!");
    } catch (err: any) {
      toast.error(err.message || "Upload failed");
    } finally {
      setUploading(false);
    }
  };

  return (
    <>
      <input ref={inputRef} type="file" accept="image/*" className="hidden" onChange={onFileChange} />
      <Button
        type="button"
        variant="outline"
        size="sm"
        onClick={() => inputRef.current?.click()}
        className="border-primary/40 hover:border-primary"
      >
        <Upload className="h-4 w-4 mr-2" />
        Upload Photo — {rankLabels[rank] || `Rank ${rank}`}
      </Button>

      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="max-w-2xl bg-card border-primary/30">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2 glow-text-primary">
              <CropIcon className="h-5 w-5" />
              Crop Winner Photo — {rankLabels[rank]}
            </DialogTitle>
          </DialogHeader>

          <div className="space-y-4">
            {imgSrc && (
              <div className="max-h-[500px] overflow-auto rounded-lg border border-primary/20">
                <ReactCrop
                  crop={crop}
                  onChange={(_, percentCrop) => setCrop(percentCrop)}
                  onComplete={(c) => setCompletedCrop(c)}
                  aspect={16 / 9}
                  className="max-w-full"
                >
                  <img
                    ref={imgRef}
                    src={imgSrc}
                    onLoad={onImageLoad}
                    alt="Crop preview"
                    className="max-w-full"
                  />
                </ReactCrop>
              </div>
            )}
            <p className="text-sm text-muted-foreground">Drag to adjust the crop area. Image will be uploaded as 16:9 banner.</p>
            <div className="flex gap-3">
              <Button
                onClick={handleUpload}
                disabled={!completedCrop || uploading}
                variant="hero"
                className="flex-1"
              >
                {uploading ? (
                  "Uploading..."
                ) : (
                  <>
                    <Check className="h-4 w-4 mr-2" />
                    Confirm & Upload
                  </>
                )}
              </Button>
              <Button variant="outline" onClick={() => setOpen(false)}>
                Cancel
              </Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>
    </>
  );
};

export default WinnerImageUpload;
