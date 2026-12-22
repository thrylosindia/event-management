import { Button } from "@/components/ui/button";
import { useState, useEffect } from "react";
const heroBg = "/arambh.webp";
import { motion, AnimatePresence } from "framer-motion";
import { useRegistrationOpen } from "@/hooks/use-registration-open";

const FlipDigit = ({ value, label, isHighlighted }: { value: string; label: string; isHighlighted: boolean }) => {
  const [prev, setPrev] = useState(value);
  const [flip, setFlip] = useState(false);

  useEffect(() => {
    if (value !== prev) {
      setFlip(true);

      const t = setTimeout(() => {
        setPrev(value);
        setFlip(false);
      }, 300);

      return () => clearTimeout(t);
    }
  }, [value, prev]);

  return (
    <div className="flex flex-col items-center">
      <motion.div
        className="relative h-[72px] w-[60px] perspective-[400px] sm:h-[96px] sm:w-[80px]"
        animate={
          isHighlighted
            ? {
                boxShadow: [
                  "0 0 0px hsl(var(--primary) / 0)",
                  "0 0 30px hsl(var(--primary) / 0.5)",
                  "0 0 0px hsl(var(--primary) / 0)",
                ],
              }
            : {}
        }
        transition={{ duration: 2, ease: "easeInOut" }}
      >
        {/* Card background */}
        <div
          className={`absolute inset-0 rounded-xl border shadow-lg backdrop-blur-md transition-all duration-700 ${
            isHighlighted ? "border-primary/50 bg-primary/15" : "border-border bg-card/60"
          }`}
        />

        {/* Glow effect */}
        <AnimatePresence>
          {isHighlighted && (
            <motion.div
              initial={{ opacity: 0, scale: 0.8 }}
              animate={{ opacity: 1, scale: 1.15 }}
              exit={{ opacity: 0, scale: 0.8 }}
              transition={{ duration: 0.8 }}
              className="pointer-events-none absolute -inset-3 rounded-2xl bg-primary/10 blur-xl"
            />
          )}
        </AnimatePresence>

        {/* Current number */}
        <div className="absolute inset-0 flex items-center justify-center">
          <span
            className={`text-2xl font-black tabular-nums transition-colors duration-700 sm:text-4xl ${
              isHighlighted ? "text-primary" : "text-foreground"
            }`}
          >
            {value}
          </span>
        </div>

        {/* Flip animation */}
        <AnimatePresence>
          {flip && (
            <motion.div
              initial={{ rotateX: 0, opacity: 1 }}
              animate={{ rotateX: 90, opacity: 0 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.3, ease: "easeIn" }}
              className="absolute inset-0 flex items-center justify-center rounded-xl border border-primary/30 bg-card/80 backdrop-blur-md"
              style={{
                transformOrigin: "bottom",
                backfaceVisibility: "hidden",
              }}
            >
              <span className="text-2xl font-black tabular-nums text-primary sm:text-4xl">{prev}</span>
            </motion.div>
          )}
        </AnimatePresence>

        {/* Center divider */}
        <div className="absolute left-1 right-1 top-1/2 h-px bg-border/50" />
      </motion.div>

      <span
        className={`mt-2 text-[9px] font-medium uppercase tracking-[0.2em] transition-colors duration-700 sm:text-xs ${
          isHighlighted ? "text-primary" : "text-muted-foreground"
        }`}
      >
        {label}
      </span>
    </div>
  );
};

const Hero = () => {
  const { open: registrationOpen, closedMessage } = useRegistrationOpen();

  const [timeLeft, setTimeLeft] = useState({
    days: 0,
    hours: 0,
    minutes: 0,
    seconds: 0,
  });

  const [registrationTimeLeft, setRegistrationTimeLeft] = useState({
    days: 0,
    hours: 0,
    minutes: 0,
    seconds: 0,
  });

  const [registrationStarted, setRegistrationStarted] = useState(false);

  const [displayText, setDisplayText] = useState("");
  const [currentPhrase, setCurrentPhrase] = useState(0);
  const [highlightIndex, setHighlightIndex] = useState(0);

  const phrases = ["Launch Visions", "Shape Destinies", "Build Tomorrow"];

  /* ---------------------------------------------
     COUNTDOWN
  --------------------------------------------- */
  useEffect(() => {
    const registrationStart = new Date("2026-10-05T14:00:00+05:30").getTime();

    const updateRegistrationCountdown = () => {
      const difference = registrationStart - Date.now();

      if (difference > 0) {
        setRegistrationStarted(false);
        setRegistrationTimeLeft({
          days: Math.floor(difference / (1000 * 60 * 60 * 24)),
          hours: Math.floor((difference % (1000 * 60 * 60 * 24)) / (1000 * 60 * 60)),
          minutes: Math.floor((difference % (1000 * 60 * 60)) / (1000 * 60)),
          seconds: Math.floor((difference % (1000 * 60)) / 1000),
        });
      } else {
        setRegistrationStarted(true);
        setRegistrationTimeLeft({ days: 0, hours: 0, minutes: 0, seconds: 0 });
      }
    };

    updateRegistrationCountdown();
    const registrationTimer = setInterval(updateRegistrationCountdown, 1000);

    return () => clearInterval(registrationTimer);
  }, []);

  useEffect(() => {
    const targetDate = new Date("2026-11-20T09:00:00+05:30").getTime();

    const updateCountdown = () => {
      const now = new Date().getTime();
      const difference = targetDate - now;

      if (difference > 0) {
        setTimeLeft({
          days: Math.floor(difference / (1000 * 60 * 60 * 24)),
          hours: Math.floor((difference % (1000 * 60 * 60 * 24)) / (1000 * 60 * 60)),
          minutes: Math.floor((difference % (1000 * 60 * 60)) / (1000 * 60)),
          seconds: Math.floor((difference % (1000 * 60)) / 1000),
        });
      } else {
        setTimeLeft({
          days: 0,
          hours: 0,
          minutes: 0,
          seconds: 0,
        });
      }
    };

    updateCountdown();

    const timer = setInterval(updateCountdown, 1000);

    return () => clearInterval(timer);
  }, []);

  /* ---------------------------------------------
     COUNTDOWN HIGHLIGHT CYCLING
  --------------------------------------------- */
  useEffect(() => {
    const interval = setInterval(() => {
      setHighlightIndex((prev) => (prev + 1) % 4);
    }, 2000);

    return () => clearInterval(interval);
  }, []);

  /* ---------------------------------------------
     TYPING ANIMATION
  --------------------------------------------- */
  useEffect(() => {
    let currentIndex = 0;
    let isDeleting = false;
    let timeoutId: ReturnType<typeof setTimeout>;

    const type = () => {
      const current = phrases[currentPhrase];

      if (!isDeleting) {
        setDisplayText(current.substring(0, currentIndex + 1));

        currentIndex++;

        if (currentIndex === current.length) {
          timeoutId = setTimeout(() => {
            isDeleting = true;
            type();
          }, 2000);

          return;
        }

        timeoutId = setTimeout(type, 100);
      } else {
        setDisplayText(current.substring(0, currentIndex - 1));

        currentIndex--;

        if (currentIndex === 0) {
          isDeleting = false;

          setCurrentPhrase((prev) => (prev + 1) % phrases.length);
        }

        timeoutId = setTimeout(type, 50);
      }
    };

    timeoutId = setTimeout(type, 500);

    return () => clearTimeout(timeoutId);
  }, [currentPhrase]);

  return (
    <section id="home" className="relative flex min-h-screen items-center justify-center overflow-hidden">
      {/* ---------------------------------------------
          BACKGROUND IMAGE
      --------------------------------------------- */}
      <div className="absolute inset-0 flex items-center justify-center px-6">
        <img
          src={heroBg}
          alt=""
          className="
            w-[88%]
            max-w-xl
            select-none
            object-contain
            opacity-[0.20]
            sm:max-w-2xl
            sm:opacity-[0.30]
          "
        />
      </div>

      {/* Background fade */}
      <div className="absolute inset-0 bg-gradient-to-b from-background/35 via-background/60 to-background" />

      {/* ---------------------------------------------
          FLOATING PARTICLES
      --------------------------------------------- */}
      {[...Array(20)].map((_, i) => (
        <motion.div
          key={i}
          className="absolute rounded-full bg-primary/30"
          style={{
            left: `${10 + Math.random() * 80}%`,
            top: `${10 + Math.random() * 80}%`,
            width: `${2 + Math.random() * 4}px`,
            height: `${2 + Math.random() * 4}px`,
          }}
          animate={{
            y: [0, -40, 0],
            opacity: [0.1, 0.5, 0.1],
          }}
          transition={{
            duration: 4 + Math.random() * 4,
            repeat: Infinity,
            delay: Math.random() * 3,
          }}
        />
      ))}

      {/* ---------------------------------------------
          HERO CONTENT
      --------------------------------------------- */}
      <div
        className="
          relative
          z-10
          mx-auto
          w-full
          max-w-6xl
          px-4
          py-16
          text-center
          sm:px-6
          sm:py-24
          lg:px-8
        "
      >
        <motion.div
          initial={{ opacity: 0, y: 40 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{
            duration: 0.8,
            ease: "easeOut",
          }}
        >
          {/* ---------------------------------------------
              WORDMARK

              IMPORTANT:
              AARAMBHATHON is ALWAYS on line 1.
              2.0 is ALWAYS on line 2.
          --------------------------------------------- */}
          <motion.h1
            className="
              mb-4
              font-black
              leading-[0.86]
              tracking-[-0.045em]
            "
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{
              duration: 0.8,
              ease: "easeOut",
            }}
          >
            {/* Main name */}
            <span
              className="
                block
                whitespace-nowrap
                text-[clamp(2.05rem,8.8vw,7rem)]
              "
            >
              <span className="glow-text-primary">AARAMBHATHON</span>
            </span>

            {/* Version — ALWAYS NEXT LINE */}
            <motion.span
              className="
                mt-1
                block
                whitespace-nowrap
                text-[clamp(1.8rem,6.5vw,5rem)]
                font-black
                leading-none
                text-primary
                glow-text-primary
              "
              initial={{
                opacity: 0,
                y: 12,
                scale: 0.96,
              }}
              animate={{
                opacity: 1,
                y: 0,
                scale: 1,
              }}
              transition={{
                delay: 0.25,
                duration: 0.65,
                ease: "easeOut",
              }}
            >
              2.0
            </motion.span>
          </motion.h1>

          {/* ---------------------------------------------
              TYPING PHRASE
          --------------------------------------------- */}
          <div
            className="
              mx-auto
              flex
              h-12
              max-w-3xl
              items-center
              justify-center
              px-3
              text-base
              font-light
              sm:h-14
              sm:text-2xl
              md:text-3xl
            "
          >
            <span className="font-medium text-primary/90">
              {displayText}

              <motion.span
                animate={{
                  opacity: [1, 0],
                }}
                transition={{
                  duration: 0.5,
                  repeat: Infinity,
                }}
                className="
                  ml-0.5
                  inline-block
                  h-5
                  w-0.5
                  bg-primary
                  sm:h-7
                "
              />
            </span>
          </div>

          {/* ---------------------------------------------
              DESCRIPTION
          --------------------------------------------- */}
          <motion.p
            className="
              mx-auto
              mb-10
              max-w-xl
              px-3
              text-sm
              leading-relaxed
              text-muted-foreground
              sm:mb-14
              sm:px-2
              sm:text-base
            "
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            transition={{
              delay: 0.5,
              duration: 0.7,
            }}
          >
            First-Year Exclusive Hackathon — where ideas become reality through rapid building, mentoring, and campus
            energy.
          </motion.p>

          {/* ---------------------------------------------
              MAIN EVENT COUNTDOWN — 12 NOVEMBER · 9:00 AM
          --------------------------------------------- */}
          <div
            className="
              mb-10
              flex
              flex-wrap
              justify-center
              gap-x-2
              gap-y-5
              px-1
              sm:mb-14
              sm:gap-4
            "
          >
            <FlipDigit
              value={timeLeft.days.toString().padStart(2, "0")}
              label="Days"
              isHighlighted={highlightIndex === 0}
            />

            <div
              className="
                hidden
                items-center
                pt-0
                text-xl
                font-bold
                text-primary/50
                sm:flex
                sm:-mt-6
                sm:text-3xl
              "
            >
              :
            </div>

            <FlipDigit
              value={timeLeft.hours.toString().padStart(2, "0")}
              label="Hours"
              isHighlighted={highlightIndex === 1}
            />

            <div
              className="
                hidden
                items-center
                pt-0
                text-xl
                font-bold
                text-primary/50
                sm:flex
                sm:-mt-6
                sm:text-3xl
              "
            >
              :
            </div>

            <FlipDigit
              value={timeLeft.minutes.toString().padStart(2, "0")}
              label="Minutes"
              isHighlighted={highlightIndex === 2}
            />

            <div
              className="
                hidden
                items-center
                pt-0
                text-xl
                font-bold
                text-primary/50
                sm:flex
                sm:-mt-6
                sm:text-3xl
              "
            >
              :
            </div>

            <FlipDigit
              value={timeLeft.seconds.toString().padStart(2, "0")}
              label="Seconds"
              isHighlighted={highlightIndex === 3}
            />
          </div>

          {/* ---------------------------------------------
              ACTION BUTTONS
          --------------------------------------------- */}
          <div
            className="
              flex
              flex-col
              items-center
              justify-center
              gap-3
              px-2
              sm:flex-row
              sm:gap-4
            "
          >
            <Button
              variant="hero"
              size="lg"
              disabled={!(registrationStarted || registrationOpen) || !registrationOpen}
              title={
                !(registrationStarted || registrationOpen)
                  ? "Registration opens on 30 September 2026"
                  : registrationOpen
                    ? undefined
                    : closedMessage
              }
              className="
                w-full
                max-w-sm
                px-8
                py-5
                text-sm
                disabled:opacity-50
                sm:w-auto
                sm:max-w-none
                sm:px-10
                sm:py-6
                sm:text-base
              "
              onClick={() => {
                window.location.href = "/register";
              }}
            >
              {!(registrationStarted || registrationOpen)
                ? "Coming Soon"
                : registrationOpen
                  ? "Register Now"
                  : "Registrations Closed"}
            </Button>

            <Button
              variant="accent"
              size="lg"
              className="
                w-full
                max-w-sm
                px-8
                py-5
                text-sm
                sm:w-auto
                sm:max-w-none
                sm:px-10
                sm:py-6
                sm:text-base
              "
              onClick={() => window.open("https://chat.whatsapp.com/FGt89vMRa6aG7lPk6t2KLv", "_blank")}
            >
              Join Community
            </Button>
          </div>
        </motion.div>
      </div>
    </section>
  );
};

export default Hero;
