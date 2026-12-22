import whatsappIcon from "@/assets/whatsapp-icon.png.asset.json";

/**
 * Official WhatsApp brand glyph (uploaded asset) — used everywhere a
 * community/group join action appears, instead of the generic message icon.
 */
const WhatsAppIcon = ({ className = "h-4 w-4" }: { className?: string }) => (
  <img
    src={whatsappIcon.url}
    alt=""
    aria-hidden="true"
    loading="lazy"
    className={`inline-block shrink-0 rounded-full object-cover ${className}`}
  />
);

export default WhatsAppIcon;
