import ResilientImage from "@/components/ResilientImage";
import { snapshotRows, snapshotCounts } from "@/lib/snapshot";
import { useEffect, useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { supabase } from "@/integrations/supabase/client";
import ScrollReveal from "./ScrollReveal";
import { Download, X } from "lucide-react";
import { downloadFile } from "@/lib/file-link";
import { Button } from "@/components/ui/button";

const Gallery = () => {
  const [images, setImages] = useState<any[]>([]);
  const [selectedImage, setSelectedImage] = useState<string | null>(null);

  useEffect(() => {
    const fetchImages = async () => {
      const data = await snapshotRows<any>("gallery_images", async () => ((await supabase
        .from("gallery_images")
        .select("*")
        .order("display_order")).data || []) as any[]);
      if (data) setImages(data);
    };
    fetchImages();
  }, []);

  if (images.length === 0) return null;

  const handleDownload = async (url: string) => {
    await downloadFile(url, `gallery-${Date.now()}.jpg`);
  };

  // Split images into two rows
  const mid = Math.ceil(images.length / 2);
  const row1 = images.slice(0, mid);
  const row2 = images.slice(mid);

  // Duplicate for seamless loop
  const row1Doubled = [...row1, ...row1];
  const row2Doubled = [...row2, ...row2];

  return (
    <section className="py-14 sm:py-20 relative overflow-hidden">
      <div className="container mx-auto px-4 relative z-10">
        <ScrollReveal>
          <div className="text-center mb-10 sm:mb-14">
            <p className="text-accent text-xs sm:text-sm font-semibold tracking-widest uppercase mb-3">Moments</p>
            <h2 className="text-3xl sm:text-4xl md:text-6xl font-bold mb-4 glow-text-primary">Gallery</h2>
            <div className="w-20 h-1 mx-auto rounded-full bg-gradient-to-r from-accent to-primary" />
          </div>
        </ScrollReveal>
      </div>

      {/* Marquee container */}
      <div className="w-full overflow-hidden space-y-3 sm:space-y-4">
        {/* Row 1 - scrolls left */}
        <div className="marquee-row">
          <div className="marquee-track marquee-left">
            {row1Doubled.map((img, i) => (
              <div
                key={`r1-${i}`}
                onClick={() => setSelectedImage(img.image_url)}
                className="marquee-card group cursor-pointer"
              >
                <ResilientImage
                  src={img.image_url}
                  alt="Gallery"
                  className="w-full h-full object-cover transition-transform duration-500 group-hover:scale-110"
                  loading="lazy"
                />
                <div className="absolute inset-0 bg-gradient-to-t from-background/60 via-transparent to-transparent opacity-0 group-hover:opacity-100 transition-opacity duration-300" />
                <div className="absolute bottom-2 left-2 right-2 opacity-0 group-hover:opacity-100 transition-opacity duration-300">
                  <div className="flex items-center gap-1.5 text-xs text-foreground/90 font-medium">
                    <Download size={12} />
                    <span>View</span>
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* Row 2 - scrolls right */}
        <div className="marquee-row">
          <div className="marquee-track marquee-right">
            {row2Doubled.map((img, i) => (
              <div
                key={`r2-${i}`}
                onClick={() => setSelectedImage(img.image_url)}
                className="marquee-card group cursor-pointer"
              >
                <ResilientImage
                  src={img.image_url}
                  alt="Gallery"
                  className="w-full h-full object-cover transition-transform duration-500 group-hover:scale-110"
                  loading="lazy"
                />
                <div className="absolute inset-0 bg-gradient-to-t from-background/60 via-transparent to-transparent opacity-0 group-hover:opacity-100 transition-opacity duration-300" />
                <div className="absolute bottom-2 left-2 right-2 opacity-0 group-hover:opacity-100 transition-opacity duration-300">
                  <div className="flex items-center gap-1.5 text-xs text-foreground/90 font-medium">
                    <Download size={12} />
                    <span>View</span>
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Lightbox */}
      <AnimatePresence>
        {selectedImage && (
          <>
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 0.85 }}
              exit={{ opacity: 0 }}
              className="fixed inset-0 bg-background/90 backdrop-blur-sm z-50"
              onClick={() => setSelectedImage(null)}
            />
            <motion.div
              initial={{ opacity: 0, scale: 0.7 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.7 }}
              transition={{ type: "spring", stiffness: 300, damping: 25 }}
              className="fixed inset-0 z-50 flex items-center justify-center p-4"
              onClick={() => setSelectedImage(null)}
            >
              <div
                className="relative max-w-3xl max-h-[85vh] rounded-2xl overflow-hidden border-2 border-accent/50 bg-card shadow-[0_0_40px_hsl(var(--accent)/0.3)]"
                onClick={(e) => e.stopPropagation()}
              >
                <ResilientImage
                  src={selectedImage}
                  alt="Gallery preview"
                  className="max-w-full max-h-[75vh] object-contain"
                />
                <div className="absolute bottom-0 left-0 right-0 bg-gradient-to-t from-background/80 to-transparent p-4 flex items-center justify-center gap-3">
                  <Button
                    onClick={() => handleDownload(selectedImage)}
                    className="flex items-center gap-2 px-5 py-2.5 rounded-full bg-accent hover:bg-accent/80 text-accent-foreground font-semibold transition-colors text-sm"
                  >
                    <Download size={16} />
                    Download
                  </Button>
                  <Button
                    aria-label="Close gallery preview"
                    onClick={() => setSelectedImage(null)}
                    className="w-10 h-10 rounded-full bg-card/80 hover:bg-card flex items-center justify-center text-foreground border border-border transition-colors"
                  >
                    <X size={18} />
                  </Button>
                </div>
              </div>
            </motion.div>
          </>
        )}
      </AnimatePresence>
    </section>
  );
};

export default Gallery;
