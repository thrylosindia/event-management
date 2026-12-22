import { useEffect, useMemo, useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { supabase } from "@/integrations/supabase/client";
import ScrollReveal from "./ScrollReveal";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Badge } from "@/components/ui/badge";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { useToast } from "@/hooks/use-toast";
import {
  Handshake,
  Sparkles,
  Users,
  Search,
  Check,
  X,
  Inbox,
  Send,
  Star,
  Mail,
  BadgeCheckIcon,
  Lock,
} from "lucide-react";

type Post = any;
type Req = any;

// Aarambhathon 2.0 is exclusive to 1st-year students — no year picking needed.
const ONLY_YEAR = "1st Year";

const generateAccessCode = () =>
  Array.from(crypto.getRandomValues(new Uint32Array(10)), (n) => "ABCDEFGHJKMNPQRSTUVWXYZ23456789"[n % 31]).join("");

const splitTags = (v: string) =>
  v
    .split(",")
    .map((s) => s.trim())
    .filter(Boolean);

const TeamFinder = () => {
  const { toast } = useToast();
  const [posts, setPosts] = useState<Post[]>([]);
  const [requests, setRequests] = useState<Req[]>([]);
  const [submitting, setSubmitting] = useState(false);
  const [requestingPost, setRequestingPost] = useState<string | null>(null);
  const [tab, setTab] = useState<"browse" | "post" | "manage">("browse");

  // Filters
  const [search, setSearch] = useState("");
  const [mySkills, setMySkills] = useState("");

  // Owner manage
  const [ownerEmail, setOwnerEmail] = useState("");
  const [ownerCode, setOwnerCode] = useState("");
  const [verifiedOwnerEmail, setVerifiedOwnerEmail] = useState<string | null>(null);
  const [sendingCode, setSendingCode] = useState(false);

  const [postForm, setPostForm] = useState({
    full_name: "",
    email: "",
    phone: "",
    branch: "",
    year_label: ONLY_YEAR,
    skills: "",
    interests: "",
    looking_for: "",
    bio: "",
    availability: "",
    preferred_contact: "WhatsApp",
  });
  const [courseError, setCourseError] = useState(false);
  const [postStep, setPostStep] = useState<"form" | "review">("form");
  const [fieldErrors, setFieldErrors] = useState<Record<string, boolean>>({});
  const [requestForm, setRequestForm] = useState({
    requester_name: "",
    requester_email: "",
    requester_skills: "",
    message: "",
  });
  const [lastAccessCode, setLastAccessCode] = useState<string | null>(null);

  const POST_COLS = "id, full_name, email, phone, branch, year_label, skills, interests, looking_for, bio, availability, preferred_contact, status, approved, created_at, updated_at";
  const loadInbox = async (email: string, code: string) => {
    const { data } = await (supabase as any).rpc("team_finder_inbox", { _email: email, _code: code });
    if (!data?.success) return false;
    setRequests([...(data.incoming || []), ...(data.mine || [])]);
    return true;
  };
  const loadAll = async () => {
    const { data: p } = await supabase.from("team_finder_posts" as any).select(POST_COLS).order("created_at", { ascending: false });
    if (p) setPosts(p as any[]);
    if (verifiedOwnerEmail && ownerCode) await loadInbox(verifiedOwnerEmail, ownerCode.trim().toUpperCase());
  };
  useEffect(() => {
    loadAll();
  }, []);

  // Course cards — coordinator-managed list, same source as the registration form.
  const [courseOptions, setCourseOptions] = useState<string[]>([]);
  useEffect(() => {
    supabase
      .from("courses" as any)
      .select("name")
      .eq("active", true)
      .order("display_order", { ascending: true })
      .then(({ data }) => setCourseOptions(((data as any[]) || []).map((c: any) => c.name)));
  }, []);

  // Match score (overlap %)
  const matchScore = (postSkills: string[] = [], my: string[]) => {
    if (!my.length || !postSkills.length) return 0;
    const setA = new Set(postSkills.map((s) => s.toLowerCase()));
    const overlap = my.filter((s) => setA.has(s.toLowerCase())).length;
    return Math.round((overlap / Math.max(postSkills.length, my.length)) * 100);
  };

  const mySkillList = useMemo(() => splitTags(mySkills), [mySkills]);

  const filteredPosts = useMemo(() => {
    const q = search.trim().toLowerCase();
    return posts
      .filter((post) => post.status === "open" && post.approved !== false)
      .filter((post) => {
        if (!q) return true;
        const hay = [
          post.full_name,
          post.branch,
          post.bio,
          post.looking_for,
          ...(post.skills || []),
          ...(post.interests || []),
        ]
          .filter(Boolean)
          .join(" ")
          .toLowerCase();
        return hay.includes(q);
      })
      .map((p) => ({ ...p, _score: matchScore(p.skills, mySkillList) }))
      .sort((a, b) => b._score - a._score);
  }, [posts, search, mySkillList]);

  // Every field is mandatory — a half-filled profile helps nobody find a squad.
  const REQUIRED_POST_FIELDS: { key: keyof typeof postForm; label: string }[] = [
    { key: "full_name", label: "Full name" },
    { key: "email", label: "Email" },
    { key: "phone", label: "Phone / WhatsApp" },
    { key: "skills", label: "Skills" },
    { key: "interests", label: "Interests / domains" },
    { key: "looking_for", label: "Looking for" },
    { key: "availability", label: "Availability" },
    { key: "bio", label: "Short bio" },
  ];

  const setF = (key: keyof typeof postForm, value: string) => {
    setPostForm((p) => ({ ...p, [key]: value }));
    setFieldErrors((p) => (p[key] ? { ...p, [key]: false } : p));
  };

  const inputErr = (key: string) => (fieldErrors[key] ? "border-destructive ring-1 ring-destructive/60" : "");

  const validatePost = () => {
    const errs: Record<string, boolean> = {};
    for (const f of REQUIRED_POST_FIELDS) if (!String(postForm[f.key]).trim()) errs[f.key] = true;
    if (!postForm.branch.trim()) errs.branch = true;
    if (postForm.email.trim() && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(postForm.email.trim())) errs.email = true;
    setFieldErrors(errs);
    return errs;
  };

  const goToReview = (e: React.FormEvent) => {
    e.preventDefault();
    const errs = validatePost();
    if (Object.keys(errs).length > 0) {
      if (errs.branch) {
        setCourseError(true);
        document.getElementById("tf-course-picker")?.scrollIntoView({ behavior: "smooth", block: "center" });
      }
      toast({
        title: "Missing details",
        description: "All fields are required — fill the highlighted ones to continue.",
        variant: "destructive",
      });
      return;
    }
    setCourseError(false);
    setPostStep("review");
  };

  const handleCreatePost = async () => {
    // Final review gate — the same course validation applies here too.
    if (!postForm.branch.trim()) {
      setCourseError(true);
      setPostStep("form");
      toast({
        title: "Select your course",
        description: "Please pick a course card before publishing your post.",
        variant: "destructive",
      });
      setTimeout(
        () => document.getElementById("tf-course-picker")?.scrollIntoView({ behavior: "smooth", block: "center" }),
        60,
      );
      return;
    }
    setSubmitting(true);
    try {
      const accessCode = generateAccessCode();
      const { error } = await supabase.from("team_finder_posts" as any).insert({
        full_name: postForm.full_name.trim(),
        email: postForm.email.trim(),
        phone: postForm.phone.trim(),
        branch: postForm.branch,
        year_label: postForm.year_label,
        skills: splitTags(postForm.skills),
        interests: splitTags(postForm.interests),
        looking_for: postForm.looking_for.trim(),
        bio: postForm.bio.trim(),
        availability: postForm.availability.trim(),
        preferred_contact: postForm.preferred_contact,
        status: "open",
        owner_access_code: accessCode,
      });
      if (error) throw error;
      setLastAccessCode(accessCode);
      // Email the access code with a "check back for matches" reminder
      supabase.functions
        .invoke("send-email", {
          body: {
            type: "team_finder_post",
            to_email: postForm.email,
            to_name: postForm.full_name,
            data: { full_name: postForm.full_name, email: postForm.email, access_code: accessCode },
          },
        })
        .catch(() => {});
      toast({ title: "Posted!", description: "Access code sent to your email." });
      setPostForm({
        full_name: "",
        email: "",
        phone: "",
        branch: "",
        year_label: ONLY_YEAR,
        skills: "",
        interests: "",
        looking_for: "",
        bio: "",
        availability: "",
        preferred_contact: "WhatsApp",
      });
      setFieldErrors({});
      setPostStep("form");
      loadAll();
    } catch (e: any) {
      toast({ title: "Error", description: e.message, variant: "destructive" });
    } finally {
      setSubmitting(false);
    }
  };

  const handleSendRequest = async (postId: string) => {
    if (!requestForm.requester_name.trim() || !requestForm.requester_email.trim()) {
      toast({ title: "Fill your name and email", variant: "destructive" });
      return;
    }
    try {
      const { error } = await supabase.from("team_finder_requests" as any).insert({
        post_id: postId,
        requester_name: requestForm.requester_name,
        requester_email: requestForm.requester_email,
        requester_skills: splitTags(requestForm.requester_skills),
        message: requestForm.message || null,
      });
      if (error) throw error;
      // Notify the post owner so they re-check their inbox for the new match
      const owner = posts.find((p) => p.id === postId);
      if (owner?.email) {
        supabase.functions
          .invoke("send-email", {
            body: {
              type: "team_finder_request",
              to_email: owner.email,
              to_name: owner.full_name,
              data: {
                requester_name: requestForm.requester_name,
                requester_email: requestForm.requester_email,
                requester_skills: splitTags(requestForm.requester_skills),
                message: requestForm.message || "",
              },
            },
          })
          .catch(() => {});
      }
      toast({ title: "Request sent ✨", description: "The post owner will get notified." });
      setRequestForm({ requester_name: "", requester_email: "", requester_skills: "", message: "" });
      setRequestingPost(null);
      loadAll();
    } catch (e: any) {
      toast({ title: "Error", description: e.message, variant: "destructive" });
    }
  };

  const resendAccessCode = async () => {
    const email = ownerEmail.trim().toLowerCase();
    if (!email) {
      toast({ title: "Enter your email first", variant: "destructive" });
      return;
    }
    setSendingCode(true);
    try {
      await supabase.functions.invoke("send-email", { body: { type: "team_finder_resend", data: { email } } });
      toast({ title: "Access code sent", description: `If a post exists for ${email}, the code is on its way.` });
    } catch (e: any) {
      toast({ title: "Couldn't send code", description: e.message, variant: "destructive" });
    } finally {
      setSendingCode(false);
    }
  };

  const verifyOwner = async () => {
    const ok = await loadInbox(ownerEmail.trim().toLowerCase(), ownerCode.trim().toUpperCase());
    if (!ok) {
      toast({ title: "Invalid code", description: "Email + access code don't match any post.", variant: "destructive" });
      return;
    }
    setVerifiedOwnerEmail(ownerEmail.trim().toLowerCase());
    toast({ title: "Verified", description: "Showing requests for your posts." });
  };

  const updateRequestStatus = async (req: Req, status: "accepted" | "rejected") => {
    try {
      const { data: rs, error } = await (supabase as any).rpc("team_finder_respond", {
        _email: verifiedOwnerEmail, _code: ownerCode.trim().toUpperCase(), _request_id: req.id, _status: status,
      });
      if (error) throw error;
      if (!rs?.success) throw new Error("Could not update this request");
      // Notify the requester so both sides know
      const post = posts.find((p) => p.id === req.post_id);
      if (req.requester_email) {
        supabase.functions
          .invoke("send-email", {
            body: {
              type: status === "accepted" ? "team_finder_accepted" : "team_finder_rejected",
              to_email: req.requester_email,
              to_name: req.requester_name,
              data: { owner_name: post?.full_name, owner_email: post?.email, response_note: null },
            },
          })
          .catch(() => {});
      }
      toast({ title: `Marked ${status}`, description: `${req.requester_name} has been notified by email.` });
      loadAll();
    } catch (e: any) {
      toast({ title: "Error", description: e.message, variant: "destructive" });
    }
  };

  // Owner's posts + requests on those posts
  const ownerPosts = useMemo(
    () => (verifiedOwnerEmail ? posts.filter((p) => p.email?.toLowerCase() === verifiedOwnerEmail) : []),
    [posts, verifiedOwnerEmail],
  );
  const ownerPostIds = ownerPosts.map((p) => p.id);
  const ownerRequests = useMemo(
    () => requests.filter((r) => ownerPostIds.includes(r.post_id)),
    [requests, ownerPostIds],
  );
  const myRequests = useMemo(
    () => (verifiedOwnerEmail ? requests.filter((r) => r.requester_email?.toLowerCase() === verifiedOwnerEmail) : []),
    [requests, verifiedOwnerEmail],
  );

  return (
    <section className="relative overflow-hidden py-16 sm:py-24" id="team-finder">
      <div className="container mx-auto px-4">
        <ScrollReveal>
          <div className="mb-10 text-center sm:mb-14">
            <p className="mb-3 text-xs font-semibold uppercase tracking-[0.32em] text-secondary">Team Finder</p>
            <h2 className="text-3xl font-bold glow-text-primary sm:text-5xl">Find your build squad</h2>
            <p className="mx-auto mt-4 max-w-2xl text-sm text-muted-foreground sm:text-base">
              Post your skills, discover other builders, send match requests, and manage your inbox — all in one place.
            </p>
          </div>
        </ScrollReveal>

        <Tabs value={tab} onValueChange={(v) => setTab(v as any)} className="w-full">
          <TabsList className="mx-auto mb-8 grid w-full max-w-xl grid-cols-3">
            <TabsTrigger value="browse">
              <Search className="mr-2 h-4 w-4" /> Browse
            </TabsTrigger>
            <TabsTrigger value="post">
              <BadgeCheckIcon className="mr-2 h-4 w-4" /> Post
            </TabsTrigger>
            <TabsTrigger value="manage">
              <Inbox className="mr-2 h-4 w-4" /> Inbox
            </TabsTrigger>
          </TabsList>

          {/* ============ BROWSE ============ */}
          <TabsContent value="browse">
            <div className="mb-6 rounded-2xl border border-primary/20 bg-card/40 p-4 backdrop-blur-xl sm:p-5">
              <div className="grid gap-3 sm:grid-cols-2">
                <div className="relative">
                  <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                  <Input
                    className="pl-9"
                    placeholder="Search skills, names, interests…"
                    value={search}
                    onChange={(e) => setSearch(e.target.value)}
                  />
                </div>
                <div className="relative">
                  <Star className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-primary" />
                  <Input
                    className="pl-9"
                    placeholder="Your skills (for match %)"
                    value={mySkills}
                    onChange={(e) => setMySkills(e.target.value)}
                  />
                </div>
              </div>

              <div className="mt-3 text-[11px] text-muted-foreground">
                <Badge variant="outline" className="mr-2 border-primary/40 text-primary text-[10px]">
                  1st Year exclusive
                </Badge>
                Team Finder is open to first-year students only.
              </div>
            </div>

            <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
              {filteredPosts.map((post, i) => (
                <ScrollReveal key={post.id} delay={i * 0.04}>
                  <motion.div
                    whileHover={{ y: -6 }}
                    className="group relative h-full overflow-hidden rounded-3xl border border-primary/20 bg-gradient-to-br from-card/70 via-card/40 to-card/20 p-5 backdrop-blur-xl"
                  >
                    <div className="absolute inset-x-0 top-0 h-[2px] bg-gradient-to-r from-transparent via-primary to-transparent opacity-60" />
                    {post._score > 0 && (
                      <div className="absolute right-4 top-4 rounded-full border border-primary/30 bg-primary/10 px-3 py-1 text-[11px] font-bold text-primary">
                        {post._score}% match
                      </div>
                    )}
                    <div className="mb-4">
                      <h3 className="text-lg font-bold">{post.full_name}</h3>
                      <p className="text-xs text-muted-foreground">
                        {post.branch || "Open branches"} • {post.year_label}
                      </p>
                    </div>
                    {post.bio && <p className="mb-4 line-clamp-3 text-sm text-foreground/80">{post.bio}</p>}
                    <div className="mb-3 flex flex-wrap gap-1.5">
                      {(post.skills || []).slice(0, 6).map((s: string) => {
                        const matched = mySkillList.some((x) => x.toLowerCase() === s.toLowerCase());
                        return (
                          <Badge
                            key={s}
                            variant="outline"
                            className={`rounded-full text-[10px] ${matched ? "border-primary bg-primary/20 text-primary" : "border-border"}`}
                          >
                            {s}
                          </Badge>
                        );
                      })}
                    </div>
                    {post.looking_for && (
                      <div className="mb-4 rounded-xl border border-secondary/20 bg-secondary/5 p-3">
                        <p className="text-[10px] uppercase tracking-widest text-secondary">Looking for</p>
                        <p className="text-sm">{post.looking_for}</p>
                      </div>
                    )}
                    <Button
                      size="sm"
                      className="w-full"
                      onClick={() => setRequestingPost(requestingPost === post.id ? null : post.id)}
                    >
                      <Handshake className="mr-2 h-4 w-4" />{" "}
                      {requestingPost === post.id ? "Cancel" : "Send Match Request"}
                    </Button>
                    <AnimatePresence>
                      {requestingPost === post.id && (
                        <motion.div
                          initial={{ height: 0, opacity: 0 }}
                          animate={{ height: "auto", opacity: 1 }}
                          exit={{ height: 0, opacity: 0 }}
                          className="mt-4 space-y-2 overflow-hidden rounded-2xl border border-primary/20 bg-primary/5 p-3"
                        >
                          <Input
                            placeholder="Your name"
                            value={requestForm.requester_name}
                            onChange={(e) => setRequestForm({ ...requestForm, requester_name: e.target.value })}
                          />
                          <Input
                            type="email"
                            placeholder="Your email"
                            value={requestForm.requester_email}
                            onChange={(e) => setRequestForm({ ...requestForm, requester_email: e.target.value })}
                          />
                          <Input
                            placeholder="Your skills (comma-separated)"
                            value={requestForm.requester_skills}
                            onChange={(e) => setRequestForm({ ...requestForm, requester_skills: e.target.value })}
                          />
                          <Textarea
                            rows={2}
                            placeholder="Short note (optional)"
                            value={requestForm.message}
                            onChange={(e) => setRequestForm({ ...requestForm, message: e.target.value })}
                          />
                          <Button size="sm" className="w-full" onClick={() => handleSendRequest(post.id)}>
                            <Send className="mr-2 h-4 w-4" /> Send Request
                          </Button>
                        </motion.div>
                      )}
                    </AnimatePresence>
                  </motion.div>
                </ScrollReveal>
              ))}
            </div>

            {filteredPosts.length === 0 && (
              <div className="mt-6 rounded-3xl border border-dashed border-border bg-card/25 p-10 text-center">
                <Users className="mx-auto mb-3 h-10 w-10 text-muted-foreground" />
                <p className="font-semibold">No matching posts</p>
                <p className="mt-1 text-sm text-muted-foreground">Try clearing filters or be the first to post.</p>
              </div>
            )}
          </TabsContent>

          {/* ============ POST ============ */}
          <TabsContent value="post">
            <div className="mx-auto max-w-3xl rounded-3xl border border-primary/20 bg-card/55 p-6 backdrop-blur-xl">
              {lastAccessCode && (
                <div className="mb-5 rounded-2xl border border-secondary/40 bg-secondary/10 p-4 text-center">
                  <p className="text-xs uppercase tracking-widest text-secondary">Save this access code</p>
                  <p className="mt-2 font-mono text-2xl font-bold tracking-[6px] text-foreground">{lastAccessCode}</p>
                  <p className="mt-2 text-xs text-muted-foreground">
                    You'll need email + this code to manage incoming requests in the Inbox tab.
                  </p>
                </div>
              )}
              {postStep === "review" ? (
                /* ============ FINAL REVIEW ============ */
                <div className="space-y-4">
                  <div className="text-center">
                    <h3 className="text-lg font-bold">Review your profile</h3>
                    <p className="mt-1 text-xs text-muted-foreground">
                      Confirm everything looks right before publishing.
                    </p>
                  </div>
                  <div className="space-y-2.5 rounded-2xl border border-border bg-background/40 p-4 text-sm">
                    {[
                      ["Name", postForm.full_name],
                      ["Email", postForm.email],
                      ["Phone / WhatsApp", postForm.phone],
                      ["Year", ONLY_YEAR],
                      ["Preferred contact", postForm.preferred_contact],
                      ["Skills", postForm.skills],
                      ["Interests", postForm.interests],
                      ["Looking for", postForm.looking_for],
                      ["Availability", postForm.availability],
                      ["Bio", postForm.bio],
                    ].map(([label, value]) => (
                      <div key={label} className="flex items-start justify-between gap-4">
                        <span className="shrink-0 text-[10px] font-semibold uppercase tracking-[0.2em] text-muted-foreground pt-0.5">
                          {label}
                        </span>
                        <span className="text-right text-foreground break-words">{value}</span>
                      </div>
                    ))}
                    <div className="flex items-center justify-between gap-4 border-t border-border pt-2.5">
                      <span className="text-[10px] font-semibold uppercase tracking-[0.2em] text-muted-foreground">
                        Course
                      </span>
                      {postForm.branch ? (
                        <Badge className="border-primary/50 bg-primary/15 text-primary" variant="outline">
                          {postForm.branch}
                        </Badge>
                      ) : (
                        <span className="text-xs font-medium text-destructive">
                          No course selected — go back and pick a course card.
                        </span>
                      )}
                    </div>
                  </div>
                  {!postForm.branch && (
                    <p className="text-center text-xs font-medium text-destructive">Select your course to continue.</p>
                  )}
                  <div className="flex gap-2">
                    <Button type="button" variant="outline" className="flex-1" onClick={() => setPostStep("form")}>
                      Edit details
                    </Button>
                    <Button type="button" className="flex-1" disabled={submitting} onClick={handleCreatePost}>
                      {submitting ? "Publishing…" : "Confirm & Publish"}
                    </Button>
                  </div>
                </div>
              ) : (
                <form onSubmit={goToReview} className="space-y-4">
                  <p className="text-[11px] text-muted-foreground">All fields are required.</p>
                  <div className="grid gap-3 sm:grid-cols-2">
                    <Input
                      placeholder="Full name *"
                      value={postForm.full_name}
                      onChange={(e) => setF("full_name", e.target.value)}
                      className={inputErr("full_name")}
                    />
                    <Input
                      type="email"
                      placeholder="Email *"
                      value={postForm.email}
                      onChange={(e) => setF("email", e.target.value)}
                      className={inputErr("email")}
                    />
                    <Input
                      placeholder="Phone / WhatsApp *"
                      value={postForm.phone}
                      onChange={(e) => setF("phone", e.target.value)}
                      className={inputErr("phone")}
                    />
                  </div>

                  {/* Course / branch — coordinator-managed card selection (same source as registration) */}
                  <div
                    id="tf-course-picker"
                    className={`rounded-2xl transition-shadow ${(courseError || fieldErrors.branch) && !postForm.branch ? "p-2 -m-2 ring-2 ring-destructive/70" : ""}`}
                  >
                    <p className="mb-2 text-[10px] font-semibold uppercase tracking-[0.2em] text-muted-foreground">
                      Course / Branch <span className="text-destructive">*</span>
                    </p>
                    {courseOptions.length > 0 ? (
                      <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
                        {courseOptions.map((course) => {
                          const active = postForm.branch === course;
                          return (
                            <button
                              key={course}
                              type="button"
                              aria-pressed={active}
                              onClick={() => {
                                setCourseError(false);
                                setF("branch", active ? "" : course);
                              }}
                              className={`rounded-xl border px-3 py-3 text-xs font-semibold transition-all ${
                                active
                                  ? "border-primary bg-primary/15 text-primary shadow-[0_0_18px_-6px_hsl(var(--primary))]"
                                  : courseError || fieldErrors.branch
                                    ? "border-destructive/50 bg-background/40 text-muted-foreground hover:border-primary/40 hover:text-foreground"
                                    : "border-border bg-background/40 text-muted-foreground hover:border-primary/40 hover:text-foreground"
                              }`}
                            >
                              {course}
                            </button>
                          );
                        })}
                      </div>
                    ) : (
                      <Input
                        placeholder="Branch *"
                        value={postForm.branch}
                        onChange={(e) => setF("branch", e.target.value)}
                        className={inputErr("branch")}
                      />
                    )}
                    {(courseError || fieldErrors.branch) && !postForm.branch && (
                      <p className="mt-2 text-xs font-medium text-destructive">Select a course card to continue.</p>
                    )}
                  </div>

                  {/* Year — fixed: the event is exclusive to 1st-year students */}
                  <div>
                    <p className="mb-2 text-[10px] font-semibold uppercase tracking-[0.2em] text-muted-foreground">
                      Year of study
                    </p>
                    <div className="flex items-center gap-2 rounded-xl border border-primary/30 bg-primary/10 px-4 py-3">
                      <Badge variant="outline" className="border-primary/50 text-primary">
                        {ONLY_YEAR}
                      </Badge>
                      <span className="text-xs text-muted-foreground">
                        Aarambhathon 2.0 is open to 1st-year students only.
                      </span>
                    </div>
                  </div>

                  {/* Preferred contact — card selection */}
                  <div>
                    <p className="mb-2 text-[10px] font-semibold uppercase tracking-[0.2em] text-muted-foreground">
                      Preferred contact
                    </p>
                    <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
                      {["WhatsApp", "Email", "Phone call", "Discord"].map((c) => {
                        const active = postForm.preferred_contact === c;
                        return (
                          <button
                            key={c}
                            type="button"
                            onClick={() => setPostForm({ ...postForm, preferred_contact: c })}
                            className={`rounded-xl border px-3 py-3 text-xs font-semibold transition-all ${
                              active
                                ? "border-secondary bg-secondary/15 text-secondary shadow-[0_0_18px_-6px_hsl(var(--secondary))]"
                                : "border-border bg-background/40 text-muted-foreground hover:border-secondary/40 hover:text-foreground"
                            }`}
                          >
                            {c}
                          </button>
                        );
                      })}
                    </div>
                  </div>
                  <Input
                    placeholder="Skills (comma separated) *"
                    value={postForm.skills}
                    onChange={(e) => setF("skills", e.target.value)}
                    className={inputErr("skills")}
                  />
                  <Input
                    placeholder="Interests / domains (comma separated) *"
                    value={postForm.interests}
                    onChange={(e) => setF("interests", e.target.value)}
                    className={inputErr("interests")}
                  />
                  <Input
                    placeholder="Looking for (e.g. UI designer, Python dev) *"
                    value={postForm.looking_for}
                    onChange={(e) => setF("looking_for", e.target.value)}
                    className={inputErr("looking_for")}
                  />
                  <Input
                    placeholder="Availability *"
                    value={postForm.availability}
                    onChange={(e) => setF("availability", e.target.value)}
                    className={inputErr("availability")}
                  />
                  <Textarea
                    rows={3}
                    placeholder="Short bio *"
                    value={postForm.bio}
                    onChange={(e) => setF("bio", e.target.value)}
                    className={inputErr("bio")}
                  />
                  <Button type="submit" className="w-full">
                    Review details
                  </Button>
                </form>
              )}
            </div>
          </TabsContent>

          {/* ============ MANAGE / INBOX ============ */}
          <TabsContent value="manage">
            {!verifiedOwnerEmail ? (
              <div className="mx-auto max-w-md rounded-3xl border border-primary/20 bg-card/55 p-6 text-center backdrop-blur-xl">
                <Lock className="mx-auto mb-3 h-8 w-8 text-primary" />
                <h3 className="text-lg font-bold">Owner verification</h3>
                <p className="mb-4 text-sm text-muted-foreground">
                  Enter your email and the access code shown when you posted.
                </p>
                <div className="space-y-3">
                  <Input
                    type="email"
                    placeholder="Email used in your post"
                    value={ownerEmail}
                    onChange={(e) => setOwnerEmail(e.target.value)}
                  />
                  <Input
                    placeholder="Access code"
                    value={ownerCode}
                    onChange={(e) => setOwnerCode(e.target.value.toUpperCase())}
                    className="text-center font-mono tracking-[4px]"
                  />
                  <Button className="w-full" onClick={verifyOwner}>
                    Verify
                  </Button>
                  <Button
                    variant="ghost"
                    size="sm"
                    className="w-full text-xs"
                    disabled={sendingCode}
                    onClick={resendAccessCode}
                  >
                    {sendingCode ? "Sending…" : "Forgot access code? Email it to me"}
                  </Button>
                </div>
              </div>
            ) : (
              <div className="space-y-8">
                <div className="flex items-center justify-between">
                  <div>
                    <p className="text-xs uppercase tracking-widest text-muted-foreground">Signed in as</p>
                    <p className="font-mono text-sm">{verifiedOwnerEmail}</p>
                  </div>
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={() => {
                      setVerifiedOwnerEmail(null);
                      setOwnerCode("");
                    }}
                  >
                    Sign out
                  </Button>
                </div>

                {/* Incoming */}
                <div>
                  <h3 className="mb-4 flex items-center gap-2 text-lg font-bold">
                    <Inbox className="h-5 w-5 text-primary" /> Incoming requests ({ownerRequests.length})
                  </h3>
                  {ownerRequests.length === 0 ? (
                    <p className="rounded-2xl border border-dashed border-border bg-card/20 p-6 text-center text-sm text-muted-foreground">
                      No requests yet.
                    </p>
                  ) : (
                    <div className="grid gap-3 md:grid-cols-2">
                      {ownerRequests.map((r) => (
                        <div key={r.id} className="rounded-2xl border border-border bg-card/50 p-4 backdrop-blur-sm">
                          <div className="mb-2 flex items-start justify-between">
                            <div>
                              <p className="font-semibold">{r.requester_name}</p>
                              <p className="text-xs text-muted-foreground">{r.requester_email}</p>
                            </div>
                            <Badge
                              variant={
                                r.status === "accepted"
                                  ? "default"
                                  : r.status === "rejected"
                                    ? "destructive"
                                    : "secondary"
                              }
                            >
                              {r.status}
                            </Badge>
                          </div>
                          {r.requester_skills?.length > 0 && (
                            <div className="mb-2 flex flex-wrap gap-1">
                              {r.requester_skills.map((s: string) => (
                                <Badge key={s} variant="outline" className="text-[10px]">
                                  {s}
                                </Badge>
                              ))}
                            </div>
                          )}
                          {r.message && <p className="mb-3 text-sm text-foreground/80">{r.message}</p>}
                          {r.status === "pending" && (
                            <div className="flex gap-2">
                              <Button size="sm" className="flex-1" onClick={() => updateRequestStatus(r, "accepted")}>
                                <Check className="mr-1 h-4 w-4" /> Accept
                              </Button>
                              <Button
                                size="sm"
                                variant="outline"
                                className="flex-1"
                                onClick={() => updateRequestStatus(r, "rejected")}
                              >
                                <X className="mr-1 h-4 w-4" /> Reject
                              </Button>
                            </div>
                          )}
                          {r.status === "accepted" && (
                            <a
                              href={`mailto:${r.requester_email}`}
                              className="mt-2 flex items-center justify-center gap-1 rounded-lg border border-primary/30 bg-primary/10 px-3 py-2 text-xs text-primary"
                            >
                              <Mail className="h-3 w-3" /> Reply by email
                            </a>
                          )}
                        </div>
                      ))}
                    </div>
                  )}
                </div>

                {/* Sent */}
                <div>
                  <h3 className="mb-4 flex items-center gap-2 text-lg font-bold">
                    <Send className="h-5 w-5 text-secondary" /> My sent requests ({myRequests.length})
                  </h3>
                  {myRequests.length === 0 ? (
                    <p className="rounded-2xl border border-dashed border-border bg-card/20 p-6 text-center text-sm text-muted-foreground">
                      You haven't sent any yet.
                    </p>
                  ) : (
                    <div className="grid gap-3 md:grid-cols-2">
                      {myRequests.map((r) => {
                        const post = posts.find((p) => p.id === r.post_id);
                        return (
                          <div key={r.id} className="rounded-2xl border border-border bg-card/50 p-4">
                            <div className="mb-1 flex items-center justify-between">
                              <p className="font-semibold">To: {post?.full_name || "Unknown"}</p>
                              <Badge
                                variant={
                                  r.status === "accepted"
                                    ? "default"
                                    : r.status === "rejected"
                                      ? "destructive"
                                      : "secondary"
                                }
                              >
                                {r.status}
                              </Badge>
                            </div>
                            <p className="text-xs text-muted-foreground">{post?.email}</p>
                            {r.status === "accepted" && post?.email && (
                              <a
                                href={`mailto:${post.email}`}
                                className="mt-2 inline-flex items-center gap-1 text-xs text-primary underline"
                              >
                                <Mail className="h-3 w-3" /> Contact them
                              </a>
                            )}
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>
              </div>
            )}
          </TabsContent>
        </Tabs>
      </div>
    </section>
  );
};

export default TeamFinder;
