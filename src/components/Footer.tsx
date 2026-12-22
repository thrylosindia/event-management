import { Link } from "react-router-dom";

const Footer = () => (
  <footer className="relative bg-card/20 border-t border-border py-8 sm:py-12">
    <div className="container mx-auto px-4">
      <div className="flex flex-col items-center justify-center space-y-5">
        <div className="text-center">
          <h3 className="text-xl sm:text-2xl font-bold mb-1 glow-text-primary">
            AARAMBHATHON <span className="text-primary">2.0</span>
          </h3>
          <p className="text-muted-foreground text-xs">K.R. Mangalam University's Premier Hackathon</p>
        </div>

        <div className="flex flex-wrap gap-4 sm:gap-6 justify-center text-xs sm:text-sm">
          {[
            { label: "Home", href: "#home" },
            { label: "About", href: "#about" },
            { label: "Themes", href: "#themes" },
            { label: "Timeline", href: "#timeline" },
            { label: "Prizes", href: "#prizes" },
            { label: "Contact", href: "#contact" },
          ].map((l) => (
            <a key={l.href} href={l.href} className="text-muted-foreground hover:text-primary transition-colors">
              {l.label}
            </a>
          ))}
        </div>

        <div className="flex flex-wrap gap-4 sm:gap-6 justify-center text-xs sm:text-sm">
          <Link to="/contact-us" className="text-muted-foreground hover:text-primary transition-colors">
            Contact Us
          </Link>
          <Link to="/terms-and-conditions" className="text-muted-foreground hover:text-primary transition-colors">
            Terms
          </Link>
          <Link to="/refunds-and-cancellations" className="text-muted-foreground hover:text-primary transition-colors">
            Refunds
          </Link>
        </div>

        <div className="w-full max-w-xs h-px bg-gradient-to-r from-transparent via-border to-transparent" />

        <div className="text-center text-xs text-muted-foreground">
          <p>© {new Date().getFullYear()} Aarambhathon. All rights reserved.</p>

          <span className="mt-1 inline-flex flex-wrap items-center justify-center gap-1.5">
            Made with{" "}
            <span
              aria-label="love"
              className="inline-block text-red-500 align-middle"
              style={{
                animation: "heartBeat 1.2s ease-in-out infinite",
                filter: "drop-shadow(0 0 6px rgba(239,68,68,0.65))",
              }}
            >
              ❤
            </span>{" "}
            by{" "}
            <a
              href="https://in.linkedin.com/in/misterutsav"
              target="_blank"
              rel="noopener noreferrer"
              className="font-semibold text-primary hover:text-primary/80 transition-colors underline-offset-2 hover:underline"
            >
              Utsav Ratan
            </a>
          </span>

          <style>{`
            @keyframes heartBeat {
              0%,100% { transform: scale(1) }
              15% { transform: scale(1.25) }
              30% { transform: scale(0.95) }
              45% { transform: scale(1.18) }
              60% { transform: scale(1) }
            }
          `}</style>
        </div>
      </div>
    </div>
  </footer>
);

export default Footer;
