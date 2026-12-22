import { useState, useEffect } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { Menu, X, ArrowRight } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useRegistrationOpen } from "@/hooks/use-registration-open";

const navLinks = [
  { label: "Home", href: "#home" },
  { label: "About", href: "#about" },
  { label: "Themes", href: "#themes" },
  { label: "Timeline", href: "#timeline" },
  { label: "Prizes", href: "#prizes" },
  { label: "FAQ", href: "#faq" },
  { label: "Contact", href: "#contact" },
  { label: "Team Status", href: "/team-status" },
];

const Navbar = () => {
  const { open: registrationOpen } = useRegistrationOpen();
  const [scrolled, setScrolled] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 50);
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  return (
    <>
      <motion.nav
        initial={{ y: -100 }}
        animate={{ y: 0 }}
        className={`fixed top-0 left-0 right-0 z-50 transition-all duration-500 ${
          scrolled
            ? "bg-background/80 backdrop-blur-xl border-b border-primary/10 shadow-lg shadow-primary/5"
            : "bg-transparent"
        }`}
      >
        <div className="container mx-auto px-4 h-16 flex items-center justify-between">
          <a href="#home" className="flex items-center gap-2">
            <span className="font-['Orbitron'] font-black text-lg sm:text-xl tracking-tight text-foreground">
              AARAMBHATHON <span className="text-primary">2.0</span>
            </span>
          </a>

          {/* Desktop links */}
          <div className="hidden lg:flex items-center gap-1">
            {navLinks.map((link) => (
              <a
                key={link.href}
                href={link.href}
                className="px-3 py-2 text-sm text-muted-foreground hover:text-primary transition-colors rounded-lg hover:bg-primary/5"
              >
                {link.label}
              </a>
            ))}
          </div>

          <div className="flex items-center gap-3">
            <Button
              variant="hero"
              size="sm"
              className="hidden sm:flex text-sm disabled:opacity-50"
              disabled={!registrationOpen}
              onClick={() => (window.location.href = "/register")}
            >
              {registrationOpen ? <>Register <ArrowRight className="ml-1 h-3.5 w-3.5" /></> : "Closed"}
            </Button>
            <button
              className="lg:hidden p-2 rounded-lg hover:bg-primary/10 transition-colors"
              onClick={() => setMobileOpen(!mobileOpen)}
            >
              {mobileOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
            </button>
          </div>
        </div>
      </motion.nav>

      {/* Mobile menu */}
      <AnimatePresence>
        {mobileOpen && (
          <motion.div
            initial={{ opacity: 0, y: -20 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -20 }}
            className="fixed inset-x-0 top-16 z-50 bg-background/95 backdrop-blur-xl border-b border-primary/10 shadow-2xl lg:hidden"
          >
            <div className="container mx-auto px-4 py-4 flex flex-col gap-1">
              {navLinks.map((link) => (
                <a
                  key={link.href}
                  href={link.href}
                  onClick={() => setMobileOpen(false)}
                  className="px-4 py-3 text-base text-muted-foreground hover:text-primary hover:bg-primary/5 rounded-xl transition-all"
                >
                  {link.label}
                </a>
              ))}
              <Button
                variant="hero"
                className="mt-3 w-full disabled:opacity-50"
                disabled={!registrationOpen}
                onClick={() => {
                  setMobileOpen(false);
                  window.location.href = "/register";
                }}
              >
                {registrationOpen ? <>Register Now <ArrowRight className="ml-2 h-4 w-4" /></> : "Registrations Closed"}
              </Button>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </>
  );
};

export default Navbar;
