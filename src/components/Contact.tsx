import { Mail, Phone, ArrowUpRight } from "lucide-react";
import { motion } from "framer-motion";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { supabase } from "@/integrations/supabase/client";
import { useToast } from "@/hooks/use-toast";
import ScrollReveal from "./ScrollReveal";

const organizers = [
  {
    name: "Utsav Ratan",
    firstName: "Utsav",
    lastName: "Ratan",
    photo: "/utsav.webp",
    email: "misterutsav@gmail.com",
    phone: "9871831555",
    phoneAccent: "cyan",
  },
  {
    name: "Mrinal Prakash",
    firstName: "Mrinal",
    lastName: "Prakash",
    photo: "/mrinal.webp",
    email: "prakashmrinal9@gmail.com",
    phone: "8920380253",
    phoneAccent: "amber",
  },
];

const Contact = () => {
  const { toast } = useToast();

  const [loading, setLoading] = useState(false);

  const [formData, setFormData] = useState({
    name: "",
    email: "",
    message: "",
  });

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    if (!formData.name.trim() || !formData.email.trim() || !formData.message.trim()) {
      toast({
        title: "Error",
        description: "All fields are required",
        variant: "destructive",
      });

      return;
    }

    setLoading(true);

    try {
      const { error } = await supabase.from("contact_messages").insert({
        name: formData.name.trim(),
        email: formData.email.trim(),
        message: formData.message.trim(),
      });

      if (error) throw error;

      toast({
        title: "Message Sent!",
        description: "We'll get back to you soon.",
      });

      setFormData({
        name: "",
        email: "",
        message: "",
      });
    } catch (err: any) {
      toast({
        title: "Error",
        description: err.message,
        variant: "destructive",
      });
    } finally {
      setLoading(false);
    }
  };

  return (
    <section
      id="contact"
      className="
        relative
        overflow-hidden
        bg-background
        py-16
        sm:py-20
        lg:py-24
      "
    >
      {/* ================================================================
          GLOBAL BACKGROUND
          ================================================================ */}

      <div className="pointer-events-none absolute inset-0 overflow-hidden">
        <div
          className="
            absolute
            -left-[280px]
            top-[260px]
            h-[620px]
            w-[620px]
            rounded-full
            bg-primary/[0.018]
            blur-[152px]
          "
        />

        <div
          className="
            absolute
            -right-[300px]
            top-[580px]
            h-[620px]
            w-[620px]
            rounded-full
            bg-primary/[0.015]
            blur-[150px]
          "
        />
      </div>

      <div className="container relative z-10 mx-auto px-4 sm:px-6">
        {/* ================================================================
            ORGANIZERS SECTION
            ================================================================ */}

        <div className="relative">
          {/* ============================================================
              LEFT DECORATION
              ============================================================ */}

          <div
            className="
              pointer-events-none
              absolute
              left-0
              top-5
              hidden
              xl:block
            "
          >
            <div className="mb-5 flex gap-[5px]">
              <span className="h-3.5 w-[5px] -skew-x-[28deg] bg-primary/80" />
              <span className="h-3.5 w-[5px] -skew-x-[28deg] bg-primary/80" />
              <span className="h-3.5 w-[5px] -skew-x-[28deg] bg-primary/80" />
              <span className="h-3.5 w-[5px] -skew-x-[28deg] bg-primary/80" />
              <span className="h-3.5 w-[5px] -skew-x-[28deg] bg-primary/80" />
            </div>

            <div className="space-y-1">
              <p className="text-[11px] font-medium uppercase tracking-[0.32em] text-muted-foreground">People</p>

              <p className="text-[11px] font-medium uppercase tracking-[0.32em] text-muted-foreground">Ideas</p>

              <p className="text-[11px] font-medium uppercase tracking-[0.32em] text-muted-foreground">Impact</p>
            </div>

            <div className="mt-5 h-[2px] w-7 bg-primary" />
          </div>

          {/* ============================================================
              BUILDING A BETTER TOMORROW
              ============================================================ */}

          <div
            className="
              pointer-events-none
              absolute
              right-0
              top-[105px]
              z-20
              hidden
              w-[180px]
              rotate-[-7deg]
              text-right
              xl:block
            "
          >
            <p
              className="
                text-[32px]
                leading-[0.92]
                text-white/50
              "
              style={{
                fontFamily: '"Brush Script MT", "Segoe Script", "Bradley Hand", cursive',
                fontStyle: "italic",
                fontWeight: 400,
              }}
            >
              Building
              <br />
              a better
              <br />
              tomorrow
            </p>
          </div>

          {/* ============================================================
              HEADER
              ============================================================ */}

          <ScrollReveal>
            <div className="mx-auto mb-10 max-w-4xl text-center sm:mb-12">
              <div className="mb-5 flex items-center justify-center gap-4">
                <span className="h-px w-12 bg-gradient-to-r from-transparent to-primary" />

                <div
                  className="
                    rounded-full
                    border
                    border-primary/40
                    bg-[#070b0f]/80
                    px-5
                    py-2
                  "
                >
                  <span
                    className="
                      text-[9px]
                      font-semibold
                      uppercase
                      tracking-[0.38em]
                      text-primary
                      sm:text-[10px]
                    "
                  >
                    The People Behind It
                  </span>
                </div>

                <span className="h-px w-12 bg-gradient-to-l from-transparent to-primary" />
              </div>

              {/* ORGANIZERS — ORBITRON */}

              <h2
                className="
                  text-[48px]
                  font-black
                  uppercase
                  leading-[0.88]
                  tracking-[-0.055em]
                  text-foreground
                  sm:text-[64px]
                  md:text-[78px]
                "
                style={{
                  fontFamily: '"Orbitron", "Arial Black", sans-serif',
                }}
              >
                Organi
                <span className="text-primary">zers</span>
              </h2>

              <div className="mt-5 flex items-center justify-center gap-3">
                <span className="text-[10px] uppercase tracking-[0.40em] text-muted-foreground sm:text-xs">Ideas</span>

                <span className="h-1 w-1 rounded-full bg-primary" />

                <span className="text-[10px] uppercase tracking-[0.40em] text-muted-foreground sm:text-xs">Effort</span>

                <span className="h-1 w-1 rounded-full bg-primary" />

                <span className="text-[10px] uppercase tracking-[0.40em] text-muted-foreground sm:text-xs">
                  Execution
                </span>
              </div>
            </div>
          </ScrollReveal>

          {/* ================================================================
              ORGANIZER CARDS
              ================================================================ */}

          <div className="hidden lg:grid lg:grid-cols-2 gap-6">
            {organizers.map((org, index) => (
              <ScrollReveal key={org.name} direction={index === 0 ? "left" : "right"} delay={index * 0.08}>
                <motion.article
                  whileHover={{ y: -3 }}
                  transition={{
                    duration: 0.4,
                    ease: [0.16, 1, 0.3, 1],
                  }}
                  className="
                    group
                    relative
                    h-[500px]
                    overflow-hidden
                    rounded-[25px]
                    border
                    border-white/[0.095]
                    bg-[#080d11]
                    shadow-[0_24px_70px_rgba(0,0,0,.36)]
                    transition-all
                    duration-500
                    hover:border-primary/[0.30]
                  "
                >
                  {/* ======================================================
                      CARD BACKGROUND
                      ====================================================== */}

                  <div className="pointer-events-none absolute inset-0">
                    <div
                      className="
                        absolute
                        -left-[100px]
                        -top-[120px]
                        h-[360px]
                        w-[360px]
                        rounded-full
                        bg-primary/[0.035]
                        blur-[110px]
                      "
                    />

                    <div
                      className="
                        absolute
                        -bottom-[170px]
                        -right-[130px]
                        h-[350px]
                        w-[350px]
                        rounded-full
                        bg-primary/[0.015]
                        blur-[110px]
                      "
                    />

                    {/* TECHNICAL CIRCLES */}

                    <div
                      className="
                        absolute
                        left-[7%]
                        top-[19%]
                        h-[275px]
                        w-[275px]
                        rounded-full
                        border
                        border-primary/[0.065]
                      "
                    />

                    <div
                      className="
                        absolute
                        left-[10%]
                        top-[22%]
                        h-[245px]
                        w-[245px]
                        rounded-full
                        border
                        border-primary/[0.085]
                      "
                    />

                    <div
                      className="
                        absolute
                        left-[15%]
                        top-[27%]
                        h-[205px]
                        w-[205px]
                        rounded-full
                        border
                        border-primary/[0.055]
                      "
                    />

                    <span
                      className="
                        absolute
                        left-[-8%]
                        top-[47%]
                        h-px
                        w-[62%]
                        rotate-[-27deg]
                        bg-gradient-to-r
                        from-transparent
                        via-primary/15
                        to-transparent
                      "
                    />

                    <span
                      className="
                        absolute
                        left-[13%]
                        top-[37%]
                        h-px
                        w-[170px]
                        rotate-[23deg]
                        bg-primary/[0.06]
                      "
                    />

                    <span className="absolute left-[14%] top-[18%] h-1.5 w-1.5 rounded-full bg-primary/60" />

                    <span className="absolute left-[24%] top-[24%] h-1 w-1 rounded-full bg-primary/35" />

                    <span className="absolute left-[34%] top-[15%] h-1.5 w-1.5 rounded-full bg-primary/40" />

                    <span className="absolute left-[45%] top-[26%] h-1 w-1 rounded-full bg-primary/30" />

                    <span className="absolute left-[18%] top-[49%] h-1 w-1 rounded-full bg-primary/30" />

                    <div
                      className="
                        absolute
                        left-10
                        right-10
                        top-0
                        h-px
                        bg-gradient-to-r
                        from-transparent
                        via-primary/40
                        to-transparent
                      "
                    />
                  </div>

                  {/* ======================================================
                      CARD CONTENT
                      ====================================================== */}

                  <div className="relative z-10 h-full">
                    {/* LEAD ORGANISER */}

                    <div
                      className="
                        absolute
                        right-7
                        top-7
                        z-40
                        flex
                        items-center
                        gap-3
                      "
                    >
                      <span className="h-px w-9 bg-primary/65" />

                      <span
                        className="
                          text-[9px]
                          font-semibold
                          uppercase
                          tracking-[0.34em]
                          text-primary
                        "
                      >
                        Lead Organiser
                      </span>
                    </div>

                    {/* ====================================================
                        PROFILE AREA
                        ==================================================== */}

                    <div
                      className="
                        absolute
                        inset-x-0
                        top-[55px]
                        h-[350px]
                      "
                    >
                      {/* ==================================================
                          SINGLE PORTRAIT CLIP
                          ================================================== */}

                      <svg className="pointer-events-none absolute h-0 w-0" aria-hidden="true">
                        <defs>
                          <clipPath id={`organizerPortraitClip-${index}`} clipPathUnits="objectBoundingBox">
                            {/*
                              ONE continuous portrait silhouette.
                              The top is completely open so the head rises
                              outside the circular frame. The bottom follows
                              one smooth curve so the body sits naturally
                              inside the circle — no second image and no
                              horizontal seam.
                            */}
                            <path
                              d="
                                M 0 0
                                H 1
                                V 0.60
                                C 0.93 0.76, 0.78 0.88, 0.50 0.91
                                C 0.22 0.88, 0.07 0.76, 0 0.60
                                Z
                              "
                            />
                          </clipPath>
                        </defs>
                      </svg>

                      {/* ==================================================
                          CIRCLE / PORTRAIT BACKDROP
                          ================================================== */}

                      <div
                        className="
                          absolute
                          left-[3%]
                          top-[5px]
                          h-[325px]
                          w-[355px]
                        "
                      >
                        {/* Soft aura */}
                        <div
                          className="
                            absolute
                            inset-[-18px]
                            rounded-full
                            bg-primary/[0.018]
                            blur-[38px]
                          "
                        />

                        {/* Outer ring */}
                        <div
                          className="
                            absolute
                            inset-0
                            rounded-full
                            border
                            border-primary/[0.11]
                          "
                        />

                        {/* Main ring */}
                        <div
                          className="
                            absolute
                            inset-[8px]
                            rounded-full
                            border-[4px]
                            border-primary/75
                            bg-[#071017]/20
                          "
                        />

                        {/* Inner ring */}
                        <div
                          className="
                            absolute
                            inset-[18px]
                            rounded-full
                            border
                            border-primary/[0.11]
                          "
                        />

                        {/* Accent arc */}
                        <div
                          className="
                            absolute
                            inset-[6px]
                            rotate-[-40deg]
                            rounded-full
                            border-[3px]
                            border-transparent
                            border-t-primary
                            border-r-primary/20
                          "
                        />
                      </div>

                      {/* ==================================================
                          ONE IMAGE ONLY
                          Transparent portrait rises above the frame.
                          The lower body is clipped to the circular boundary.
                          ================================================== */}

                      <div
                        className="
                          pointer-events-none
                          absolute
                          left-[1.5%]
                          top-[-15px]
                          z-20
                          h-[360px]
                          w-[56%]
                          overflow-visible
                        "
                      >
                        <motion.img
                          src={org.photo}
                          alt={org.name}
                          loading="lazy"
                          draggable={false}
                          whileHover={{
                            scale: 1.01,
                            y: -2,
                          }}
                          transition={{
                            duration: 0.45,
                            ease: [0.16, 1, 0.3, 1],
                          }}
                          className="
                            absolute
                            bottom-[0px]
                            left-1/2
                            h-[360px]
                            w-[340px]
                            max-w-none
                            -translate-x-1/2
                            object-contain
                            object-bottom
                            drop-shadow-[0_18px_26px_rgba(0,0,0,.72)]
                          "
                          style={{
                            clipPath: `url(#organizerPortraitClip-${index})`,
                          }}
                        />
                      </div>

                      {/* ==================================================
                          NAME COLUMN
                          ================================================== */}

                      <div
                        className="
                          absolute
                          left-[65%]
                          top-[115px]
                          z-30
                          w-[38%]
                        "
                      >
                        <div
                          className="
                            mb-4
                            h-[2px]
                            w-12
                            bg-primary
                            shadow-[0_0_10px_hsl(var(--primary)/.22)]
                          "
                        />

                        <h3
                          className="
                            text-[42px]
                            font-black
                            leading-[0.86]
                            tracking-[-0.058em]
                            text-foreground
                            sm:text-[46px]
                          "
                        >
                          <span className="block">{org.firstName}</span>

                          <span className="block text-primary">{org.lastName}</span>
                        </h3>

                        <div
                          className="
                            mt-4
                            flex
                            items-center
                            gap-2.5
                          "
                        >
                          <span className="h-px w-7 bg-primary/45" />

                          <span
                            className="
                              text-[8px]
                              font-semibold
                              uppercase
                              tracking-[0.34em]
                              text-muted-foreground
                            "
                          >
                            BTech CSE Core
                          </span>
                        </div>
                      </div>
                    </div>

                    {/* ====================================================
                        CONTACT CARDS
                        ==================================================== */}

                    <div
                      className="
                        absolute
                        bottom-[40px]
                        left-7
                        right-7
                        grid
                        grid-cols-1
                        gap-3
                        sm:grid-cols-2
                      "
                    >
                      {/* EMAIL */}

                      <a
                        href={`mailto:${org.email}`}
                        aria-label={`Email ${org.name}`}
                        className="
                          group/contact
                          flex
                          min-w-0
                          items-center
                          gap-3
                          rounded-[16px]
                          border
                          border-cyan-400/[0.16]
                          bg-[#080e13]
                          px-3
                          py-3
                          transition-all
                          duration-300
                          hover:border-cyan-400/35
                          hover:bg-[#0a1116]
                        "
                      >
                        <span
                          className="
                            flex
                            h-10
                            w-10
                            shrink-0
                            items-center
                            justify-center
                            rounded-[11px]
                            border
                            border-cyan-400/25
                            bg-cyan-400/[0.035]
                            transition-all
                            duration-300
                            group-hover/contact:bg-cyan-400/[0.07]
                          "
                        >
                          <Mail className="h-[17px] w-[17px] text-cyan-400" />
                        </span>

                        <span className="min-w-0 text-left">
                          <span
                            className="
                              block
                              text-[7px]
                              font-semibold
                              uppercase
                              tracking-[0.30em]
                              text-cyan-400/75
                            "
                          >
                            Email
                          </span>

                          <span
                            className="
                              mt-1
                              block
                              truncate
                              text-[11px]
                              font-medium
                              text-foreground/85
                            "
                          >
                            {org.email}
                          </span>
                        </span>
                      </a>

                      {/* PHONE */}

                      <a
                        href={`tel:${org.phone}`}
                        aria-label={`Call ${org.name}`}
                        className={`
                          group/contact
                          flex
                          min-w-0
                          items-center
                          gap-3
                          rounded-[16px]
                          bg-[#080e13]
                          px-3
                          py-3
                          transition-all
                          duration-300
                          ${
                            org.phoneAccent === "amber"
                              ? "border border-amber-400/[0.16] hover:border-amber-400/35"
                              : "border border-emerald-400/[0.16] hover:border-emerald-400/35"
                          }
                        `}
                      >
                        <span
                          className={`
                            flex
                            h-10
                            w-10
                            shrink-0
                            items-center
                            justify-center
                            rounded-[11px]
                            transition-all
                            duration-300
                            ${
                              org.phoneAccent === "amber"
                                ? "border border-amber-400/25 bg-amber-400/[0.035] group-hover/contact:bg-amber-400/[0.07]"
                                : "border border-emerald-400/25 bg-emerald-400/[0.035] group-hover/contact:bg-emerald-400/[0.07]"
                            }
                          `}
                        >
                          <Phone
                            className={`
                              h-[17px]
                              w-[17px]
                              ${org.phoneAccent === "amber" ? "text-amber-400" : "text-emerald-400"}
                            `}
                          />
                        </span>

                        <span className="min-w-0 text-left">
                          <span
                            className={`
                              block
                              text-[7px]
                              font-semibold
                              uppercase
                              tracking-[0.30em]
                              ${org.phoneAccent === "amber" ? "text-amber-400/75" : "text-emerald-400/75"}
                            `}
                          >
                            Phone
                          </span>

                          <span
                            className="
                              mt-1
                              block
                              text-[11px]
                              font-medium
                              text-foreground/85
                            "
                          >
                            {org.phone}
                          </span>
                        </span>
                      </a>
                    </div>

                    {/* ====================================================
                        BOTTOM DETAIL
                        ==================================================== */}
                  </div>
                </motion.article>
              </ScrollReveal>
            ))}
          </div>

          {/* ================================================================
              MOBILE ORGANIZER CARDS
              Separate mobile-only layout. Desktop implementation above is
              untouched and remains visible at lg and above.
              ================================================================ */}
          <div className="grid grid-cols-1 gap-5 lg:hidden">
            {organizers.map((org) => (
              <ScrollReveal key={`mobile-${org.name}`}>
                <motion.article
                  whileTap={{ scale: 0.995 }}
                  transition={{ duration: 0.25 }}
                  className="
                    relative
                    overflow-hidden
                    rounded-[24px]
                    border
                    border-white/[0.095]
                    bg-[#080d11]
                    shadow-[0_20px_55px_rgba(0,0,0,.34)]
                  "
                >
                  <div className="pointer-events-none absolute inset-0">
                    <div
                      className="
                        absolute
                        -left-[100px]
                        -top-[100px]
                        h-[300px]
                        w-[300px]
                        rounded-full
                        bg-primary/[0.035]
                        blur-[95px]
                      "
                    />
                    <div
                      className="
                        absolute
                        -bottom-[130px]
                        -right-[110px]
                        h-[300px]
                        w-[300px]
                        rounded-full
                        bg-primary/[0.015]
                        blur-[100px]
                      "
                    />
                    <div
                      className="
                        absolute
                        left-5
                        right-5
                        top-0
                        h-px
                        bg-gradient-to-r
                        from-transparent
                        via-primary/40
                        to-transparent
                      "
                    />
                  </div>

                  <div
                    className="
                      relative
                      z-20
                      flex
                      items-center
                      justify-end
                      gap-2.5
                      px-5
                      pt-5
                    "
                  >
                    <span className="h-px w-7 bg-primary/65" />
                    <span
                      className="
                        text-[8px]
                        font-semibold
                        uppercase
                        tracking-[0.30em]
                        text-primary
                      "
                    >
                      Lead Organiser
                    </span>
                  </div>

                  <div className="relative z-10 mx-auto mt-2 h-[325px] w-full max-w-[390px]">
                    <div
                      className="
                        absolute
                        left-1/2
                        top-[34px]
                        h-[255px]
                        w-[255px]
                        -translate-x-1/2
                        rounded-full
                        border
                        border-primary/[0.065]
                      "
                    />
                    <div
                      className="
                        absolute
                        left-1/2
                        top-[45px]
                        h-[235px]
                        w-[235px]
                        -translate-x-1/2
                        rounded-full
                        border
                        border-primary/[0.085]
                      "
                    />
                    <div
                      className="
                        absolute
                        left-1/2
                        top-[62px]
                        h-[205px]
                        w-[205px]
                        -translate-x-1/2
                        rounded-full
                        border
                        border-primary/[0.055]
                      "
                    />

                    <span
                      className="
                        absolute
                        left-[5%]
                        top-[48%]
                        h-px
                        w-[55%]
                        rotate-[-27deg]
                        bg-gradient-to-r
                        from-transparent
                        via-primary/15
                        to-transparent
                      "
                    />

                    <span className="absolute left-[18%] top-[20%] h-1.5 w-1.5 rounded-full bg-primary/60" />
                    <span className="absolute left-[28%] top-[27%] h-1 w-1 rounded-full bg-primary/35" />
                    <span className="absolute left-[72%] top-[22%] h-1.5 w-1.5 rounded-full bg-primary/40" />
                    <span className="absolute left-[78%] top-[37%] h-1 w-1 rounded-full bg-primary/30" />

                    <div
                      className="
                        absolute
                        left-1/2
                        top-[35px]
                        h-[270px]
                        w-[270px]
                        -translate-x-1/2
                        rounded-full
                        border
                        border-primary/[0.11]
                      "
                    >
                      <div
                        className="
                          absolute
                          inset-[7px]
                          rounded-full
                          border-[3px]
                          border-primary/75
                          bg-[#071017]/20
                        "
                      />
                      <div
                        className="
                          absolute
                          inset-[17px]
                          rounded-full
                          border
                          border-primary/[0.11]
                        "
                      />
                      <div
                        className="
                          absolute
                          inset-[5px]
                          rotate-[-40deg]
                          rounded-full
                          border-[2px]
                          border-transparent
                          border-t-primary
                          border-r-primary/20
                        "
                      />
                      <div
                        className="
                          absolute
                          inset-[-15px]
                          rounded-full
                          bg-primary/[0.018]
                          blur-[34px]
                        "
                      />
                    </div>

                    <div
                      className="
                        absolute
                        left-1/2
                        top-0
                        z-10
                        h-[310px]
                        w-[310px]
                        -translate-x-1/2
                        overflow-hidden
                        rounded-full
                      "
                    >
                      <motion.img
                        src={org.photo}
                        alt={org.name}
                        loading="lazy"
                        draggable={false}
                        className="
                          absolute
                          left-1/2
                          top-[-8px]
                          h-[330px]
                          w-[310px]
                          max-w-none
                          -translate-x-1/2
                          object-contain
                          object-bottom
                          drop-shadow-[0_16px_24px_rgba(0,0,0,.72)]
                        "
                      />
                    </div>
                  </div>

                  <div className="relative z-20 px-6 pb-5 text-center">
                    <div className="mx-auto mb-3 h-[2px] w-10 bg-primary shadow-[0_0_10px_hsl(var(--primary)/.22)]" />

                    <h3
                      className="
                        text-[38px]
                        font-black
                        leading-[0.88]
                        tracking-[-0.055em]
                        text-foreground
                      "
                    >
                      <span className="block">{org.firstName}</span>
                      <span className="block text-primary">{org.lastName}</span>
                    </h3>

                    <div className="mt-3 flex items-center justify-center gap-2">
                      <span className="h-px w-6 bg-primary/45" />
                      <span
                        className="
                          text-[7px]
                          font-semibold
                          uppercase
                          tracking-[0.30em]
                          text-muted-foreground
                        "
                      >
                        BTech CSE Core
                      </span>
                      <span className="h-px w-6 bg-primary/45" />
                    </div>
                  </div>

                  <div className="relative z-20 grid grid-cols-1 gap-3 px-5 pb-5">
                    <a
                      href={`mailto:${org.email}`}
                      aria-label={`Email ${org.name}`}
                      className="
                        group/contact
                        flex
                        min-w-0
                        items-center
                        gap-3
                        rounded-[16px]
                        border
                        border-cyan-400/[0.16]
                        bg-[#080e13]
                        px-3
                        py-3
                        transition-all
                        duration-300
                        hover:border-cyan-400/35
                        hover:bg-[#0a1116]
                      "
                    >
                      <span
                        className="
                          flex
                          h-10
                          w-10
                          shrink-0
                          items-center
                          justify-center
                          rounded-[11px]
                          border
                          border-cyan-400/25
                          bg-cyan-400/[0.035]
                        "
                      >
                        <Mail className="h-[17px] w-[17px] text-cyan-400" />
                      </span>

                      <span className="min-w-0 text-left">
                        <span
                          className="
                            block
                            text-[7px]
                            font-semibold
                            uppercase
                            tracking-[0.30em]
                            text-cyan-400/75
                          "
                        >
                          Email
                        </span>
                        <span
                          className="
                            mt-1
                            block
                            truncate
                            text-[11px]
                            font-medium
                            text-foreground/85
                          "
                        >
                          {org.email}
                        </span>
                      </span>
                    </a>

                    <a
                      href={`tel:${org.phone}`}
                      aria-label={`Call ${org.name}`}
                      className={`
                        group/contact
                        flex
                        min-w-0
                        items-center
                        gap-3
                        rounded-[16px]
                        bg-[#080e13]
                        px-3
                        py-3
                        transition-all
                        duration-300
                        ${
                          org.phoneAccent === "amber"
                            ? "border border-amber-400/[0.16] hover:border-amber-400/35"
                            : "border border-emerald-400/[0.16] hover:border-emerald-400/35"
                        }
                      `}
                    >
                      <span
                        className={`
                          flex
                          h-10
                          w-10
                          shrink-0
                          items-center
                          justify-center
                          rounded-[11px]
                          ${
                            org.phoneAccent === "amber"
                              ? "border border-amber-400/25 bg-amber-400/[0.035]"
                              : "border border-emerald-400/25 bg-emerald-400/[0.035]"
                          }
                        `}
                      >
                        <Phone
                          className={`
                            h-[17px]
                            w-[17px]
                            ${org.phoneAccent === "amber" ? "text-amber-400" : "text-emerald-400"}
                          `}
                        />
                      </span>

                      <span className="min-w-0 text-left">
                        <span
                          className={`
                            block
                            text-[7px]
                            font-semibold
                            uppercase
                            tracking-[0.30em]
                            ${org.phoneAccent === "amber" ? "text-amber-400/75" : "text-emerald-400/75"}
                          `}
                        >
                          Phone
                        </span>
                        <span
                          className="
                            mt-1
                            block
                            text-[11px]
                            font-medium
                            text-foreground/85
                          "
                        >
                          {org.phone}
                        </span>
                      </span>
                    </a>
                  </div>
                </motion.article>
              </ScrollReveal>
            ))}
          </div>

          {/* ================================================================
              ORGANIZER FOOTER
              ================================================================ */}

          <div className="mt-9 flex flex-col items-center">
            <div
              className="
                h-[2px]
                w-12
                rounded-full
                bg-primary
                shadow-[0_0_10px_hsl(var(--primary)/.30)]
              "
            />

            <p
              className="
                mt-4
                text-[8px]
                font-medium
                uppercase
                tracking-[0.40em]
                text-muted-foreground/50
              "
            >
              Same Vision. A Brighter Tomorrow.
            </p>
          </div>
        </div>

        {/* ================================================================
            CONTACT FORM
            ================================================================ */}

        <ScrollReveal delay={0.15}>
          <div className="mt-20 sm:mt-24">
            <div className="mb-10 flex items-center gap-5">
              <span className="h-px flex-1 bg-gradient-to-r from-transparent to-border" />

              <span
                className="
                  text-[10px]
                  font-semibold
                  uppercase
                  tracking-[0.30em]
                  text-muted-foreground
                "
              >
                Get In Touch
              </span>

              <span className="h-px flex-1 bg-gradient-to-l from-transparent to-border" />
            </div>

            <div className="mx-auto max-w-4xl">
              <div className="mb-8 text-center">
                <div className="mb-3 flex items-center justify-center gap-3">
                  <span className="h-px w-7 bg-primary/70" />

                  <span
                    className="
                      text-[10px]
                      font-semibold
                      uppercase
                      tracking-[0.25em]
                      text-muted-foreground
                    "
                  >
                    Send a message
                  </span>

                  <span className="h-px w-7 bg-primary/70" />
                </div>

                <h3
                  className="
                    text-3xl
                    font-bold
                    tracking-tight
                    text-foreground
                    sm:text-4xl
                  "
                >
                  Let's talk.
                </h3>

                <p
                  className="
                    mx-auto
                    mt-3
                    max-w-md
                    text-sm
                    leading-6
                    text-muted-foreground
                  "
                >
                  Have a question, idea, or something you'd like to discuss? Reach out and we'll get back to you.
                </p>
              </div>

              <form onSubmit={handleSubmit} className="mx-auto max-w-2xl space-y-5">
                {/* NAME */}

                <div>
                  <label
                    className="
                      mb-2
                      block
                      text-[11px]
                      font-medium
                      uppercase
                      tracking-wider
                      text-muted-foreground
                    "
                  >
                    Name
                  </label>

                  <Input
                    placeholder="Your name"
                    value={formData.name}
                    onChange={(e) =>
                      setFormData({
                        ...formData,
                        name: e.target.value,
                      })
                    }
                    required
                    maxLength={100}
                    className="
                      h-12
                      rounded-xl
                      border-border/70
                      bg-card/20
                      transition-colors
                      focus:border-primary/50
                      focus:ring-primary/15
                    "
                  />
                </div>

                {/* EMAIL */}

                <div>
                  <label
                    className="
                      mb-2
                      block
                      text-[11px]
                      font-medium
                      uppercase
                      tracking-wider
                      text-muted-foreground
                    "
                  >
                    Email
                  </label>

                  <Input
                    type="email"
                    placeholder="Your email"
                    value={formData.email}
                    onChange={(e) =>
                      setFormData({
                        ...formData,
                        email: e.target.value,
                      })
                    }
                    required
                    maxLength={255}
                    className="
                      h-12
                      rounded-xl
                      border-border/70
                      bg-card/20
                      transition-colors
                      focus:border-primary/50
                      focus:ring-primary/15
                    "
                  />
                </div>

                {/* MESSAGE */}

                <div>
                  <label
                    className="
                      mb-2
                      block
                      text-[11px]
                      font-medium
                      uppercase
                      tracking-wider
                      text-muted-foreground
                    "
                  >
                    Message
                  </label>

                  <Textarea
                    placeholder="Your message..."
                    value={formData.message}
                    onChange={(e) =>
                      setFormData({
                        ...formData,
                        message: e.target.value,
                      })
                    }
                    required
                    rows={5}
                    maxLength={1000}
                    className="
                      resize-none
                      rounded-xl
                      border-border/70
                      bg-card/20
                      py-3
                      transition-colors
                      focus:border-primary/50
                      focus:ring-primary/15
                    "
                  />
                </div>

                {/* SUBMIT */}

                <Button type="submit" disabled={loading} size="lg" className="group h-12 w-full rounded-xl">
                  {loading ? (
                    "Sending..."
                  ) : (
                    <>
                      Send Message
                      <ArrowUpRight
                        className="
                          ml-2
                          h-4
                          w-4
                          transition-transform
                          duration-300
                          group-hover:-translate-y-0.5
                          group-hover:translate-x-0.5
                        "
                      />
                    </>
                  )}
                </Button>
              </form>
            </div>
          </div>
        </ScrollReveal>
      </div>
    </section>
  );
};

export default Contact;
