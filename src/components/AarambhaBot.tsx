import { useState, useRef, useEffect, useCallback } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { X, Send, ArrowRight, RotateCcw, Sparkles } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import botAvatar from "@/assets/aarambhabot-avatar.png";

const sections = [
  { label: "Home", href: "/#home", desc: "Go to the homepage", keywords: ["home", "main", "start", "landing"] },
  { label: "About", href: "/#about", desc: "Learn about Aarambhathon", keywords: ["about", "info", "what is", "details"] },
  { label: "Highlights", href: "/#highlights", desc: "Event highlights", keywords: ["highlight", "feature", "key"] },
  { label: "Rules", href: "/#rules", desc: "View hackathon rules", keywords: ["rule", "guideline", "regulation", "policy"] },
  { label: "Submit PPT", href: "/submit-ppt", desc: "Submit your presentation", keywords: ["ppt", "submit", "presentation", "upload", "slide"] },
  { label: "Why Participate", href: "/#why-participate", desc: "Reasons to join", keywords: ["why", "participate", "benefit", "reason", "join"] },
  { label: "Stats", href: "/#stats", desc: "Event statistics", keywords: ["stat", "number", "count", "data"] },
  { label: "Themes", href: "/#themes", desc: "Themes & problem statements", keywords: ["theme", "problem", "topic", "domain", "track", "statement"] },
  { label: "Sponsors", href: "/#sponsors", desc: "Our sponsors", keywords: ["sponsor", "partner", "supporter", "brand"] },
  { label: "Gallery", href: "/#gallery", desc: "Photo gallery", keywords: ["gallery", "photo", "image", "picture", "pic"] },
  { label: "Mentors", href: "/#mentors", desc: "Meet the organisers", keywords: ["mentor", "organiser", "organizer", "guide"] },
  { label: "Judges", href: "/#judges", desc: "Meet the judges", keywords: ["judge", "panel", "jury", "evaluator"] },
  { label: "Timeline", href: "/#timeline", desc: "Event schedule", keywords: ["timeline", "schedule", "time", "when", "date", "agenda", "itinerary"] },
  { label: "Venue", href: "/#venue", desc: "Event location", keywords: ["venue", "location", "where", "place", "address", "map", "direction"] },
  { label: "Prizes", href: "/#prizes", desc: "Prize details", keywords: ["prize", "reward", "award", "win", "cash", "money", "trophy"] },
  { label: "Finalists", href: "/finalists", desc: "View finalist teams", keywords: ["finalist", "final", "shortlist", "selected"] },
  { label: "Winners", href: "/#winners", desc: "See the winners", keywords: ["winner", "champion", "first", "topper", "result"] },
  { label: "Announcements", href: "/#announcements", desc: "Latest updates", keywords: ["announcement", "update", "news", "notice", "latest"] },
  { label: "Certificates", href: "/certificate", desc: "Download certificates", keywords: ["certificate", "cert", "download", "proof"] },
  { label: "Refreshments", href: "/refreshments", desc: "Order refreshments", keywords: ["refreshment", "food", "drink", "eat", "snack", "order", "canteen", "meal"] },
  { label: "FAQ", href: "/#faq", desc: "Frequently asked questions", keywords: ["faq", "question", "doubt", "ask", "query", "help"] },
  { label: "Contact", href: "/#contact", desc: "Get in touch", keywords: ["contact", "reach", "touch", "email", "call", "support", "connect"] },
  { label: "Register", href: "/register", desc: "Register your team", keywords: ["register", "sign up", "signup", "enroll", "apply", "team registration"] },
  { label: "Participants", href: "/participants", desc: "View all participants", keywords: ["participant", "attendee", "people", "member"] },
  { label: "Teams", href: "/teams", desc: "View all teams", keywords: ["team", "group", "squad"] },
];

type Message = { role: "bot" | "user"; text: string; links?: typeof sections };

const SESSION_KEY = "aarambhabot_messages";
const OPEN_KEY = "aarambhabot_open";

const getResponse = (input: string): Message => {
  const q = input.toLowerCase().trim();

  const matched = sections.filter((s) =>
    s.keywords.some((kw) => q.includes(kw)) || q.includes(s.label.toLowerCase())
  );

  if (matched.length > 0 && matched.length <= 5) {
    return { role: "bot", text: "Here's what I found! 🎯 Tap to navigate:", links: matched };
  }

  if (/^(hi|hello|hey|yo|sup|hola|namaste|howdy)\b/.test(q)) {
    return {
      role: "bot",
      text: "👋 Hey there! I'm **AARAMBHABOT** — your event buddy!\n\nI can help you:\n🧭 Navigate anywhere on the site\n📋 Find rules, themes, prizes\n📝 Register or submit PPT\n🍕 Order refreshments\n\nJust ask! Or tap a quick action below 👇",
    };
  }

  if (q.includes("help") || q.includes("what can you do") || q.includes("how")) {
    return {
      role: "bot",
      text: "🤖 I can help with:\n\n🏠 **Navigate** — \"Take me to prizes\"\n📅 **Schedule** — \"When is the event?\"\n📍 **Venue** — \"Where is it?\"\n🏆 **Results** — \"Show winners\"\n📝 **Register** — \"How to register?\"\n📄 **Submit** — \"Submit my PPT\"\n🍔 **Food** — \"Order refreshments\"\n📜 **Certificates** — \"Get certificate\"\n\nTry anything! 💬",
    };
  }

  if (q.includes("thank") || q.includes("thanks") || q.includes("thx")) {
    return { role: "bot", text: "You're welcome! 😊 Let me know if you need anything else. Happy hacking! 🚀" };
  }

  if (q.includes("bye") || q.includes("goodbye") || q.includes("see you")) {
    return { role: "bot", text: "Bye! 👋 Good luck at the hackathon! Feel free to come back anytime! 🌟" };
  }

  return { role: "bot", text: "🤔 I'm not sure about that. Here are all sections you can explore:", links: sections };
};

const INITIAL_MESSAGE: Message = {
  role: "bot",
  text: "👋 Hey! I'm **AARAMBHABOT** — your smart event assistant!\n\nAsk me anything or tap a quick action below to get started! 🚀",
};

const loadMessages = (): Message[] => {
  try {
    const stored = sessionStorage.getItem(SESSION_KEY);
    if (stored) return JSON.parse(stored);
  } catch {}
  return [INITIAL_MESSAGE];
};

const loadOpen = (): boolean => {
  try {
    return sessionStorage.getItem(OPEN_KEY) === "true";
  } catch {}
  return false;
};

const AarambhaBot = () => {
  const [open, setOpen] = useState(loadOpen);
  const [messages, setMessages] = useState<Message[]>(loadMessages);
  const [input, setInput] = useState("");
  const [isTyping, setIsTyping] = useState(false);
  const scrollRef = useRef<HTMLDivElement>(null);

  // Persist messages
  useEffect(() => {
    try { sessionStorage.setItem(SESSION_KEY, JSON.stringify(messages)); } catch {}
  }, [messages]);

  // Persist open state
  useEffect(() => {
    try { sessionStorage.setItem(OPEN_KEY, String(open)); } catch {}
  }, [open]);

  useEffect(() => {
    if (scrollRef.current) scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
  }, [messages, isTyping]);

  const handleSend = useCallback(() => {
    if (!input.trim()) return;
    const userMsg: Message = { role: "user", text: input.trim() };
    setMessages((prev) => [...prev, userMsg]);
    setInput("");
    setIsTyping(true);
    setTimeout(() => {
      setMessages((prev) => [...prev, getResponse(input)]);
      setIsTyping(false);
    }, 400 + Math.random() * 300);
  }, [input]);

  const handleNavigate = (href: string) => {
    if (href.startsWith("/#")) {
      const sectionId = href.slice(2);
      if (window.location.pathname !== "/") {
        window.location.href = href;
      } else {
        const el = document.getElementById(sectionId);
        if (el) {
          el.scrollIntoView({ behavior: "smooth" });
          setOpen(false);
        }
      }
    } else {
      window.location.href = href;
    }
  };

  const handleQuickAction = (q: string) => {
    setMessages((prev) => [...prev, { role: "user", text: q }]);
    setIsTyping(true);
    setTimeout(() => {
      setMessages((prev) => [...prev, getResponse(q)]);
      setIsTyping(false);
    }, 350);
  };

  const handleClearChat = () => {
    setMessages([INITIAL_MESSAGE]);
    setInput("");
  };

  const unreadCount = !open && messages.length > 1 ? messages.filter(m => m.role === "bot").length - 1 : 0;

  return (
    <>
      {/* Floating Button */}
      <motion.button
        className="fixed bottom-3 right-3 sm:bottom-5 sm:right-5 z-[999] w-[54px] h-[54px] sm:w-[62px] sm:h-[62px] rounded-full shadow-2xl flex items-center justify-center overflow-hidden border-2 border-primary/40 bg-background/90 backdrop-blur-md"
        whileHover={{ scale: 1.08 }}
        whileTap={{ scale: 0.92 }}
        onClick={() => setOpen(!open)}
        aria-label="Open AARAMBHABOT"
        style={{
          boxShadow: open
            ? "0 0 0 3px hsl(var(--primary)/0.3), 0 8px 32px hsl(var(--primary)/0.2)"
            : "0 0 24px hsl(var(--primary)/0.35), 0 0 60px hsl(var(--primary)/0.1)",
        }}
      >
        {open ? (
          <X className="w-5 h-5 sm:w-6 sm:h-6 text-foreground" />
        ) : (
          <img src={botAvatar} alt="AARAMBHABOT" className="w-full h-full object-cover rounded-full scale-125" />
        )}
        {!open && (
          <span className="absolute inset-0 rounded-full animate-ping border-2 border-primary/30 pointer-events-none" />
        )}
        {unreadCount > 0 && !open && (
          <span className="absolute -top-1 -right-1 w-5 h-5 rounded-full bg-destructive text-destructive-foreground text-[10px] font-bold flex items-center justify-center shadow-lg">
            {unreadCount > 9 ? "9+" : unreadCount}
          </span>
        )}
      </motion.button>

      {/* Chat Panel */}
      <AnimatePresence>
        {open && (
          <motion.div
            initial={{ opacity: 0, y: 20, scale: 0.95 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 20, scale: 0.95 }}
            transition={{ duration: 0.2, ease: "easeOut" }}
            className="fixed bottom-[4.5rem] sm:bottom-24 right-1 sm:right-5 z-[999] w-[calc(100vw-0.5rem)] sm:w-[380px] max-w-[420px] rounded-2xl border border-border bg-background/95 backdrop-blur-xl shadow-2xl flex flex-col overflow-hidden"
            style={{
              height: "min(82vh, 620px)",
              maxHeight: "calc(100vh - 6rem)",
              boxShadow: "0 16px 56px hsl(var(--primary)/0.12), 0 0 0 1px hsl(var(--border))",
            }}
          >
            {/* Header */}
            <div className="px-3 py-2.5 bg-gradient-to-r from-primary/15 via-primary/8 to-transparent border-b border-border flex items-center gap-2 shrink-0">
              <div className="w-9 h-9 rounded-full overflow-hidden border-2 border-primary/30 shrink-0 shadow-md">
                <img src={botAvatar} alt="Bot" className="w-full h-full object-cover scale-125" />
              </div>
              <div className="flex flex-col min-w-0">
                <span className="font-['Orbitron'] font-bold text-[11px] sm:text-[13px] text-foreground truncate flex items-center gap-1.5">
                  AARAMBHABOT <Sparkles className="w-3.5 h-3.5 text-primary" />
                </span>
                <span className="text-[9px] sm:text-[10px] text-muted-foreground flex items-center gap-1">
                  <span className="w-1.5 h-1.5 rounded-full bg-green-500 inline-block" /> Online — Always here to help
                </span>
              </div>
              <div className="ml-auto flex items-center gap-0.5">
                <button
                  onClick={handleClearChat}
                  className="p-1.5 rounded-full hover:bg-destructive/10 transition-colors group"
                  title="Clear chat"
                >
                  <RotateCcw className="w-3.5 h-3.5 text-muted-foreground group-hover:text-destructive transition-colors" />
                </button>
                <button
                  onClick={() => setOpen(false)}
                  className="p-1.5 rounded-full hover:bg-muted transition-colors"
                >
                  <X className="w-3.5 h-3.5 text-muted-foreground" />
                </button>
              </div>
            </div>

            {/* Messages — flex-1 fills remaining space */}
            <div ref={scrollRef} className="flex-1 overflow-y-auto px-2.5 sm:px-3 py-3 space-y-2.5 overscroll-contain">
              {messages.map((msg, i) => (
                <motion.div
                  key={i}
                  initial={i > 0 ? { opacity: 0, y: 6 } : false}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ duration: 0.18 }}
                  className={`flex gap-1.5 ${msg.role === "user" ? "justify-end" : "justify-start"}`}
                >
                  {msg.role === "bot" && (
                    <div className="w-5 h-5 sm:w-6 sm:h-6 rounded-full overflow-hidden border border-primary/20 shrink-0 mt-0.5">
                      <img src={botAvatar} alt="" className="w-full h-full object-cover scale-125" />
                    </div>
                  )}
                  <div
                    className={`max-w-[82%] rounded-2xl px-3 py-2 text-[11px] sm:text-[13px] whitespace-pre-wrap leading-relaxed ${
                      msg.role === "user"
                        ? "bg-primary text-primary-foreground rounded-br-sm shadow-sm"
                        : "bg-muted/70 text-foreground rounded-bl-sm"
                    }`}
                  >
                    {msg.text}
                    {msg.links && msg.links.length > 0 && (
                      <div className="mt-2 space-y-1">
                        {msg.links.map((link, j) => (
                          <button
                            key={j}
                            onClick={() => handleNavigate(link.href)}
                            className="w-full text-left flex items-center gap-1.5 px-2 py-1.5 rounded-lg bg-background/80 hover:bg-primary/10 transition-all border border-border/50 text-[10px] sm:text-xs group active:scale-[0.98]"
                          >
                            <ArrowRight className="w-3 h-3 text-primary shrink-0 group-hover:translate-x-0.5 transition-transform" />
                            <span className="font-semibold truncate">{link.label}</span>
                            <span className="text-muted-foreground ml-auto truncate hidden sm:inline text-[10px]">{link.desc}</span>
                          </button>
                        ))}
                      </div>
                    )}
                  </div>
                </motion.div>
              ))}

              {isTyping && (
                <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="flex gap-1.5 justify-start">
                  <div className="w-5 h-5 sm:w-6 sm:h-6 rounded-full overflow-hidden border border-primary/20 shrink-0">
                    <img src={botAvatar} alt="" className="w-full h-full object-cover scale-125" />
                  </div>
                  <div className="bg-muted/70 rounded-2xl rounded-bl-sm px-3.5 py-2.5 flex gap-1.5 items-center">
                    <span className="w-1.5 h-1.5 bg-muted-foreground/50 rounded-full animate-bounce [animation-delay:0ms]" />
                    <span className="w-1.5 h-1.5 bg-muted-foreground/50 rounded-full animate-bounce [animation-delay:150ms]" />
                    <span className="w-1.5 h-1.5 bg-muted-foreground/50 rounded-full animate-bounce [animation-delay:300ms]" />
                  </div>
                </motion.div>
              )}
            </div>

            {/* Quick Actions */}
            <div className="px-2.5 sm:px-3 pb-1 pt-1 flex gap-1.5 flex-wrap shrink-0 border-t border-border/30">
              {["Register", "Prizes", "Timeline", "FAQ", "Venue", "Themes", "Contact"].map((q) => (
                <button
                  key={q}
                  onClick={() => handleQuickAction(q)}
                  className="text-[9px] sm:text-[10px] px-2 sm:px-2.5 py-0.5 sm:py-1 rounded-full border border-border bg-muted/30 hover:bg-primary/10 hover:border-primary/30 text-muted-foreground hover:text-foreground transition-all active:scale-95"
                >
                  {q}
                </button>
              ))}
            </div>

            {/* Input */}
            <div className="px-2.5 sm:px-3 py-2 border-t border-border flex gap-1.5 bg-background/60 shrink-0">
              <Input
                value={input}
                onChange={(e) => setInput(e.target.value)}
                onKeyDown={(e) => e.key === "Enter" && handleSend()}
                placeholder="Ask me anything..."
                className="text-[11px] sm:text-sm h-9 sm:h-10 rounded-xl bg-muted/30 border-border/50 focus-visible:ring-primary/30"
              />
              <Button size="sm" className="h-9 sm:h-10 px-3 rounded-xl shrink-0" onClick={handleSend} disabled={!input.trim()}>
                <Send className="w-4 h-4" />
              </Button>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </>
  );
};

export default AarambhaBot;
