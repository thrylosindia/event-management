import { useEffect, useMemo, useState, type ReactNode } from "react";
import { useNavigate } from "react-router-dom";
import { supabase } from "@/integrations/supabase/client";
import { imageSrcCandidates } from "@/lib/file-link";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Slider } from "@/components/ui/slider";
import { Progress } from "@/components/ui/progress";
import { confirmDialog } from "@/lib/dialogs";
import { toast } from "sonner";
import {
  Loader2,
  LogOut,
  Search,
  Users,
  Lock,
  CheckCircle2,
  DoorOpen,
  Gavel,
  ClipboardCheck,
  Clock3,
  ChevronRight,
  LayoutDashboard,
  FileText,
  PanelLeftClose,
  PanelLeftOpen,
  Sparkles,
  ShieldCheck,
  CircleHelp,
  X,
  RotateCcw,
  Timer,
  ListChecks,
} from "lucide-react";

type Crit = { id: string; name: string; description: string | null; max_marks: number; round: number };
type Team = {
  team_id: string;
  team_name: string;
  team_logo_url: string | null;
  winner_photo_url: string | null;
  room_number: string | null;
  team_leader: string | null;
  team_members: string[] | null;
  members: any;
};
type Score = {
  team_id: string;
  criterion_id: string;
  round: number;
  marks: number;
  remarks: string | null;
  status: string;
};
type Panel = {
  authorized: boolean;
  judge?: { id: string; name: string; photo_url: string | null; expertise: string | null };
  rounds?: number[];
  criteria?: Crit[];
  teams?: Team[];
  scores?: Score[];
};

const asText = (...values: unknown[]): string => {
  for (const value of values) {
    if (typeof value === "string" && value.trim()) return value.trim();
    if (typeof value === "number") return String(value);
  }
  return "";
};

const asImageUrl = (value: unknown): string | null => {
  if (typeof value === "string" && value.trim()) return value.trim();
  if (value && typeof value === "object") {
    const image = value as Record<string, unknown>;
    return asText(image.url, image.src, image.href, image.path) || null;
  }
  return null;
};

const firstImageUrl = (...values: unknown[]): string | null => {
  for (const value of values) {
    const url = asImageUrl(value);
    if (url) return url;
  }
  return null;
};

const parseArray = (value: unknown): any[] => {
  if (Array.isArray(value)) return value;
  if (typeof value === "string" && value.trim()) {
    try {
      const parsed = JSON.parse(value);
      return Array.isArray(parsed) ? parsed : [];
    } catch {
      return value
        .split(",")
        .map((part) => part.trim())
        .filter(Boolean);
    }
  }
  return [];
};

const memberList = (team: Team): { name: string; photo?: string | null }[] => {
  const detailedMembers = parseArray(team.members);
  if (detailedMembers.length) {
    return detailedMembers
      .map((member: any) => {
        if (typeof member === "string") return { name: member.trim(), photo: null };
        return {
          name: asText(member?.name, member?.full_name, member?.member_name, member?.participant_name),
          photo: firstImageUrl(
            member?.photo_url,
            member?.avatar_url,
            member?.profile_photo_url,
            member?.profile_image_url,
            member?.image_url,
            member?.photo,
            member?.avatar,
            member?.image,
          ),
        };
      })
      .filter((member) => member.name);
  }

  return parseArray(team.team_members)
    .map((member: any) =>
      typeof member === "string"
        ? { name: member.trim(), photo: null }
        : {
            name: asText(member?.name, member?.full_name, member?.member_name),
            photo: firstImageUrl(member?.photo_url, member?.avatar_url, member?.image_url, member?.photo),
          },
    )
    .filter((member) => member.name);
};

const initials = (name?: string) =>
  (name || "J")
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((part) => part[0])
    .join("")
    .toUpperCase();

/**
 * Resolves this project's branded /files links and Telegram-backed URLs to
 * actual image bytes. It retries the next available URL if a proxy or provider
 * endpoint fails, then renders a clean fallback instead of a broken image.
 */
function ProjectImage({
  src,
  alt,
  className,
  fallback,
}: {
  src?: string | null;
  alt: string;
  className: string;
  fallback: ReactNode;
}) {
  const candidates = useMemo(() => imageSrcCandidates(src), [src]);
  const [candidateIndex, setCandidateIndex] = useState(0);

  useEffect(() => {
    setCandidateIndex(0);
  }, [src]);

  if (!src || !candidates.length || candidateIndex >= candidates.length) {
    return <>{fallback}</>;
  }

  return (
    <img
      src={candidates[candidateIndex]}
      alt={alt}
      className={className}
      loading="lazy"
      decoding="async"
      referrerPolicy="no-referrer"
      onError={() => setCandidateIndex((current) => current + 1)}
    />
  );
}

const JudgePanel = () => {
  const nav = useNavigate();
  const [panel, setPanel] = useState<Panel | null>(null);
  const [q, setQ] = useState("");
  const [filter, setFilter] = useState<"all" | "pending" | "done">("all");
  const [open, setOpen] = useState<{ team: Team; round: number } | null>(null);
  const [marks, setMarks] = useState<Record<string, number>>({});
  const [remarks, setRemarks] = useState("");
  const [busy, setBusy] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const [sidebarOpen, setSidebarOpen] = useState(true);
  const [mobileMenu, setMobileMenu] = useState(false);
  const [activeSection, setActiveSection] = useState<"overview" | "teams" | "scores">("overview");

  const [shared, setShared] = useState<{ judges: number; items: { team_id: string; round: number; judges: string[]; count: number }[] }>({ judges: 0, items: [] });
  const [syncedAt, setSyncedAt] = useState<Date | null>(null);
  const loadShared = async () => {
    const { data } = await supabase.rpc("judge_shared_progress" as any);
    const d = data as any;
    if (d?.authorized) setShared({ judges: Number(d.judges) || 0, items: d.items || [] });
  };
  const silentSync = async () => {
    try {
      const [{ data }] = await Promise.all([supabase.rpc("judge_my_panel" as any), loadShared()]);
      if ((data as any)?.authorized) setPanel(data as any);
      setSyncedAt(new Date());
    } catch {
      /* keep last good data; next tick retries */
    }
  };
  useEffect(() => {
    const t = window.setInterval(() => { if (document.visibilityState === "visible") silentSync(); }, 15000);
    const onVis = () => { if (document.visibilityState === "visible") silentSync(); };
    document.addEventListener("visibilitychange", onVis);
    return () => { window.clearInterval(t); document.removeEventListener("visibilitychange", onVis); };
  }, []);
  const sharedFor = (tid: string, r: number) => shared.items.find((x) => x.team_id === tid && x.round === r);

  const load = async () => {
    setRefreshing(true);
    try {
      const { data: s, error: sessionError } = await supabase.auth.getSession();
      if (sessionError) throw sessionError;
      if (!s.session) {
        nav("/judge-login");
        return;
      }
      const { data, error } = await supabase.rpc("judge_my_panel" as any);
      if (error) throw error;
      setPanel(data as any);
      await loadShared();
      setSyncedAt(new Date());
    } catch (error: any) {
      toast.error(error?.message || "Unable to refresh your judging assignments.");
      if (!panel) setPanel({ authorized: false });
    } finally {
      setRefreshing(false);
    }
  };

  useEffect(() => {
    document.title = "Judge Workspace — AARAMBHATHON";
    load();
  }, []);

  const rounds = panel?.rounds || [];
  const crit = panel?.criteria || [];
  const scores = panel?.scores || [];
  const critFor = (r: number) => crit.filter((c) => c.round === r);
  const maxFor = (r: number) => critFor(r).reduce((s, c) => s + c.max_marks, 0);
  const sheet = (tid: string, r: number) => scores.filter((s) => s.team_id === tid && s.round === r);
  const locked = (tid: string, r: number) => sheet(tid, r).some((x) => x.status === "submitted");
  const teamDone = (tid: string) => rounds.length > 0 && rounds.every((r) => locked(tid, r));

  const allTeams = panel?.teams || [];
  const teams = useMemo(
    () =>
      allTeams.filter((t) => {
        const s = q.trim().toLowerCase();
        if (s && !`${t.team_id} ${t.team_name}`.toLowerCase().includes(s)) return false;
        if (filter === "done") return teamDone(t.team_id);
        if (filter === "pending") return !teamDone(t.team_id);
        return true;
      }),
    [panel, q, filter],
  );

  const openSheet = (team: Team, round: number) => {
    setActiveSection("scores");
    const s = sheet(team.team_id, round);
    const m: Record<string, number> = {};
    critFor(round).forEach((c) => (m[c.id] = Number(s.find((x) => x.criterion_id === c.id)?.marks ?? 0)));
    setMarks(m);
    setRemarks(s[0]?.remarks || "");
    setOpen({ team, round });
    window.setTimeout(
      () => document.getElementById("score-sheet")?.scrollIntoView({ behavior: "smooth", block: "start" }),
      50,
    );
  };

  const lockMarks = async () => {
    if (!open) return;
    const activeCriteria = critFor(open.round);
    for (const criterion of activeCriteria) {
      const value = Number(marks[criterion.id] ?? 0);
      const maximum = Number(criterion.max_marks) || 0;
      if (!Number.isFinite(value) || value < 0 || value > maximum) {
        toast.error(`${criterion.name}: marks must be between 0 and ${maximum}.`);
        return;
      }
    }
    const total = activeCriteria.reduce((s, c) => s + (marks[c.id] || 0), 0);
    const ok = await confirmDialog(
      `${open.team.team_name} · Round ${open.round}\nTotal: ${total} / ${maxFor(open.round)}\n\nOnce locked, these marks cannot be changed. Only a coordinator can unlock them.`,
      { title: "Lock these marks?", confirmLabel: "Lock marks", destructive: false },
    );
    if (!ok) return;
    setBusy(true);
    const { error } = await supabase.rpc("judge_save_scores" as any, {
      _team_id: open.team.team_id,
      _round: open.round,
      _marks: marks,
      _remarks: remarks || null,
      _submit: true,
    });
    setBusy(false);
    if (error) return toast.error(error.message);
    toast.success("Marks locked successfully");
    setOpen(null);
    load();
  };

  const nextUnmarked = () => {
    for (const t of allTeams)
      for (const r of rounds) {
        if (!locked(t.team_id, r)) {
          setFilter("all");
          setQ("");
          setActiveSection("scores");
          openSheet(t, r);
          return;
        }
      }
    toast.success("Every assigned team is marked");
  };

  const printMarks = () => {
    const esc = (v: any) =>
      String(v ?? "").replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]!);
    const rows = allTeams.flatMap((t) =>
      rounds
        .filter((r) => locked(t.team_id, r))
        .map((r) => {
          const sh = sheet(t.team_id, r);
          const cells = critFor(r)
            .map((c) => `<td>${esc(sh.find((x) => x.criterion_id === c.id)?.marks ?? "—")}</td>`)
            .join("");
          return `<tr><td>${esc(t.team_id)}</td><td>${esc(t.team_name)}</td><td>R${r}</td>${cells}<td><b>${sh.reduce((a, b) => a + Number(b.marks), 0)}/${maxFor(r)}</b></td></tr>`;
        }),
    );
    const head = rounds.length
      ? critFor(rounds[0])
          .map((c) => `<th>${esc(c.name)}</th>`)
          .join("")
      : "";
    const w = window.open("", "_blank");
    if (!w) return toast.error("Allow pop-ups to print");
    w.document.write(
      `<html><head><title>My locked marks</title><style>body{font-family:Arial,sans-serif;padding:28px;color:#172033}table{border-collapse:collapse;width:100%}td,th{border:1px solid #cbd5e1;padding:8px;font-size:12px;text-align:left}th{background:#f1f5f9}</style></head><body><h2>AARAMBHATHON — Locked marks</h2><p>Judge: ${esc(panel?.judge?.name)} · Printed ${new Date().toLocaleString("en-IN")}</p><table><tr><th>Team ID</th><th>Team</th><th>Round</th>${head}<th>Total</th></tr>${rows.join("") || "<tr><td colspan=9>No locked marks yet</td></tr>"}</table><script>window.print()</script></body></html>`,
    );
    w.document.close();
  };

  const logout = async () => {
    if (
      !(await confirmDialog("You'll need a new email code to sign back in.", {
        title: "Sign out?",
        confirmLabel: "Sign out",
      }))
    )
      return;
    await supabase.auth.signOut();
    nav("/judge-login");
  };

  if (!panel)
    return (
      <div className="flex min-h-screen items-center justify-center bg-[#f5f7fb]">
        <div className="flex flex-col items-center gap-3 text-slate-500">
          <Loader2 className="h-8 w-8 animate-spin text-indigo-600" />
          <p className="text-sm font-medium">Preparing your judging workspace…</p>
        </div>
      </div>
    );

  if (!panel.authorized)
    return (
      <div className="flex min-h-screen items-center justify-center bg-[#f5f7fb] px-4">
        <div className="w-full max-w-md rounded-3xl border border-rose-200 bg-white p-9 text-center shadow-xl shadow-slate-200/60">
          <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-2xl bg-rose-50 text-rose-600">
            <ShieldCheck className="h-8 w-8" />
          </div>
          <h1 className="mt-5 text-2xl font-bold tracking-tight text-slate-900">Access not authorised</h1>
          <p className="mt-2 text-sm leading-6 text-slate-500">
            This account is not currently registered as an active judge. Please contact the event coordinator.
          </p>
          <Button
            className="mt-6 w-full bg-slate-900 hover:bg-slate-800"
            onClick={async () => {
              await supabase.auth.signOut();
              nav("/judge-login");
            }}
          >
            Sign out
          </Button>
        </div>
      </div>
    );

  const totalSheets = allTeams.length * rounds.length;
  const lockedSheets = allTeams.reduce((n, t) => n + rounds.filter((r) => locked(t.team_id, r)).length, 0);
  const pct = totalSheets ? Math.round((lockedSheets / totalSheets) * 100) : 0;
  const done = allTeams.filter((t) => teamDone(t.team_id)).length;
  const pending = allTeams.length - done;
  const curCrit = open ? critFor(open.round) : [];
  const curTotal = curCrit.reduce((s, c) => s + (marks[c.id] || 0), 0);
  const curMax = open ? maxFor(open.round) : 0;
  const isLocked = open ? locked(open.team.team_id, open.round) : false;

  const navItems = [
    {
      id: "overview" as const,
      label: "Overview",
      icon: LayoutDashboard,
      action: () => {
        setActiveSection("overview");
        setOpen(null);
        setMobileMenu(false);
        document.getElementById("overview")?.scrollIntoView({ behavior: "smooth" });
      },
    },
    {
      id: "teams" as const,
      label: "Assigned teams",
      icon: Users,
      action: () => {
        setActiveSection("teams");
        setOpen(null);
        setMobileMenu(false);
        document.getElementById("team-list")?.scrollIntoView({ behavior: "smooth" });
      },
    },
    {
      id: "scores" as const,
      label: "Score sheets",
      icon: FileText,
      action: () => {
        setActiveSection("scores");
        setMobileMenu(false);
        if (open) document.getElementById("score-sheet")?.scrollIntoView({ behavior: "smooth" });
        else nextUnmarked();
      },
    },
  ];

  const Sidebar = () => {
    const expanded = sidebarOpen || mobileMenu;
    return (
      <aside
        aria-label="Judge workspace navigation"
        className={`fixed inset-y-0 left-0 z-50 flex h-[100dvh] w-[270px] shrink-0 flex-col overflow-hidden border-r border-slate-200 bg-white shadow-[8px_0_28px_rgba(15,23,42,0.04)] transition-[width,transform] duration-300 ease-in-out lg:shadow-none ${
          sidebarOpen ? "lg:w-[258px]" : "lg:w-[84px]"
        } ${mobileMenu ? "translate-x-0 shadow-2xl shadow-slate-900/15" : "-translate-x-full lg:translate-x-0"}`}
      >
        <div className="flex h-[82px] min-h-[82px] items-center gap-3 border-b border-slate-100 px-5">
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-indigo-600 text-white shadow-lg shadow-indigo-200">
            <Gavel className="h-5 w-5" />
          </div>
          {expanded && (
            <div className="min-w-0">
              <p className="truncate text-sm font-extrabold tracking-tight text-slate-900">AARAMBHATHON 2.0</p>
              <p className="text-[10px] font-semibold uppercase tracking-[.18em] text-slate-400">Judge workspace</p>
            </div>
          )}
          <button
            className="ml-auto rounded-lg p-1.5 text-slate-400 transition hover:bg-slate-100 hover:text-slate-700 lg:hidden"
            onClick={() => setMobileMenu(false)}
            aria-label="Close menu"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-4 pt-7 pb-4">
          {expanded && (
            <p className="mb-3 px-3 text-[10px] font-bold uppercase tracking-[.18em] text-slate-400">Workspace</p>
          )}
          <nav className="space-y-1">
            {navItems.map((item) => (
              <button
                key={item.label}
                title={!expanded ? item.label : undefined}
                aria-current={activeSection === item.id ? "page" : undefined}
                onClick={item.action}
                className={`group flex min-h-12 w-full items-center gap-3 rounded-xl px-3 py-3 text-left text-sm font-semibold transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500 focus-visible:ring-offset-2 ${
                  activeSection === item.id
                    ? "bg-indigo-50 text-indigo-700 shadow-sm shadow-indigo-100/70"
                    : "text-slate-600 hover:bg-slate-50 hover:text-slate-950"
                }`}
              >
                <item.icon className="h-[18px] w-[18px] shrink-0" />
                {expanded && <span className="min-w-0 truncate">{item.label}</span>}
                {expanded && activeSection === item.id && (
                  <span className="ml-auto h-1.5 w-1.5 shrink-0 rounded-full bg-indigo-600" />
                )}
              </button>
            ))}
          </nav>
        </div>

        <div className="mt-auto shrink-0 border-t border-slate-100 bg-white p-4">
          {expanded && (
            <div className="mb-3 rounded-2xl border border-slate-200/80 bg-slate-50 p-4">
              <div className="mb-2 flex items-center gap-2 text-slate-800">
                <CircleHelp className="h-4 w-4 text-indigo-600" />
                <span className="text-xs font-bold">Need assistance?</span>
              </div>
              <p className="text-[11px] leading-5 text-slate-600">
                Contact the event coordinator if your team assignments or criteria look incorrect.
              </p>
            </div>
          )}
          <button
            onClick={logout}
            className="flex min-h-11 w-full items-center gap-3 rounded-xl px-3 py-3 text-sm font-semibold text-slate-600 transition hover:bg-rose-50 hover:text-rose-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500"
          >
            <LogOut className="h-[18px] w-[18px] shrink-0" />
            {expanded && "Sign out"}
          </button>
          <button
            onClick={() => setSidebarOpen(!sidebarOpen)}
            className="mt-2 hidden min-h-10 w-full items-center gap-3 rounded-xl px-3 py-2 text-xs font-semibold text-slate-500 transition hover:bg-slate-50 hover:text-slate-800 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500 lg:flex"
            aria-label={sidebarOpen ? "Collapse sidebar" : "Expand sidebar"}
          >
            {sidebarOpen ? (
              <PanelLeftClose className="h-4 w-4 shrink-0" />
            ) : (
              <PanelLeftOpen className="h-4 w-4 shrink-0" />
            )}
            {sidebarOpen && "Collapse sidebar"}
          </button>
        </div>
      </aside>
    );
  };

  return (
    <div className="min-h-screen bg-[#f5f7fb] text-slate-900">
      <div className="min-h-screen">
        {Sidebar()}
        {mobileMenu && (
          <button
            aria-label="Close navigation"
            className="fixed inset-0 z-40 bg-slate-950/30 lg:hidden"
            onClick={() => setMobileMenu(false)}
          />
        )}
        <main
          className={`min-h-screen min-w-0 transition-[margin] duration-300 ease-in-out ${sidebarOpen ? "lg:ml-[258px]" : "lg:ml-[84px]"}`}
        >
          <header className="sticky top-0 z-30 flex h-[76px] items-center justify-between border-b border-slate-200/80 bg-white/90 px-4 backdrop-blur-xl sm:px-7 lg:px-9">
            <div className="flex min-w-0 items-center gap-3">
              <button
                onClick={() => setMobileMenu(true)}
                className="rounded-xl border border-slate-200 bg-white p-2 text-slate-600 shadow-sm transition hover:bg-slate-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500 lg:hidden"
                aria-label="Open navigation"
              >
                <PanelLeftOpen className="h-5 w-5" />
              </button>
              <div className="min-w-0">
                <p className="text-[10px] font-bold uppercase tracking-[.2em] text-indigo-600">Aarambhathon 2.0</p>
                <h1 className="truncate text-lg font-bold tracking-tight text-slate-900 sm:text-xl">
                  Judging dashboard
                </h1>
              </div>
            </div>
            <div className="flex items-center gap-3">
              <div className="hidden items-center gap-2 rounded-full border border-emerald-100 bg-emerald-50 px-3 py-1.5 text-xs font-semibold text-emerald-700 sm:flex">
                <span className="h-1.5 w-1.5 rounded-full bg-emerald-500" />
                Workspace active
              </div>
              <div className="flex h-10 w-10 items-center justify-center overflow-hidden rounded-full border border-slate-200 bg-indigo-50 text-sm font-bold text-indigo-700">
                <ProjectImage
                  src={panel.judge?.photo_url}
                  alt={panel.judge?.name ? `${panel.judge.name} profile photo` : "Judge profile"}
                  className="h-full w-full object-cover"
                  fallback={initials(panel.judge?.name)}
                />
              </div>
            </div>
          </header>

          <div className="mx-auto max-w-[1500px] space-y-8 px-4 py-7 sm:px-7 lg:px-9 lg:py-9">
            <section id="overview" className="grid gap-6 xl:grid-cols-[minmax(0,1fr)_330px]">
              <div className="relative overflow-hidden rounded-[28px] bg-slate-950 p-6 text-white shadow-xl shadow-slate-300/50 ring-1 ring-slate-900/5 sm:p-8 lg:p-9">
                <div className="pointer-events-none absolute -right-20 -top-28 h-80 w-80 rounded-full bg-indigo-500/25 blur-[90px]" />
                <div className="pointer-events-none absolute bottom-[-120px] right-[30%] h-64 w-64 rounded-full bg-sky-400/10 blur-[80px]" />
                <div className="relative">
                  <div className="mb-6 inline-flex items-center gap-2 rounded-full border border-white/15 bg-white/[.07] px-3 py-1.5 text-[10px] font-bold uppercase tracking-[.18em] text-indigo-200">
                    Official judging portal
                  </div>
                  <div className="flex flex-col justify-between gap-7 md:flex-row md:items-end">
                    <div className="max-w-xl">
                      <p className="text-sm font-medium text-slate-400">Welcome back,</p>
                      <h2 className="mt-1 text-3xl font-black leading-tight tracking-[-0.035em] sm:text-4xl">
                        {panel.judge?.name || "Judge"}
                      </h2>
                      <p className="mt-3 max-w-lg text-sm leading-6 text-slate-300">
                        {panel.judge?.expertise ||
                          "Review your assigned teams, evaluate each round and submit score sheets securely."}
                      </p>
                    </div>
                    <div className="flex flex-wrap gap-2">
                      <Button
                        onClick={nextUnmarked}
                        className="h-11 rounded-xl bg-white px-5 font-bold text-slate-900 shadow-lg shadow-slate-950/10 transition hover:-translate-y-0.5 hover:bg-indigo-50"
                      >
                        <ChevronRight className="mr-1 h-4 w-4" />
                        Continue judging
                      </Button>
                      <Button
                        onClick={printMarks}
                        variant="outline"
                        className="h-11 rounded-xl border-white/20 bg-white/[.06] px-4 text-white hover:bg-white/10 hover:text-white"
                      >
                        <FileText className="mr-2 h-4 w-4" />
                        Export marks
                      </Button>
                    </div>
                  </div>
                </div>
              </div>
              <div className="flex flex-col justify-between rounded-[28px] border border-slate-200/90 bg-white p-6 shadow-[0_3px_14px_rgba(15,23,42,0.045)]">
                <div className="flex items-center justify-between">
                  <div>
                    <p className="text-xs font-bold uppercase tracking-[.16em] text-slate-400">Your progress</p>
                    <p className="mt-1 text-3xl font-black tracking-tight text-slate-900">{pct}%</p>
                  </div>
                  <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-indigo-50 text-indigo-600">
                    <ClipboardCheck className="h-6 w-6" />
                  </div>
                </div>
                <div className="mt-5">
                  <div className="mb-2 flex justify-between text-xs font-semibold">
                    <span className="text-slate-500">Score sheets locked</span>
                    <span className="text-slate-800">
                      {lockedSheets} / {totalSheets}
                    </span>
                  </div>
                  <Progress value={pct} className="h-2.5 bg-slate-100 [&>div]:bg-indigo-600" />
                </div>
                <p className="mt-4 text-xs leading-5 text-slate-500">
                  {pending === 0 && allTeams.length
                    ? "All assigned teams are fully evaluated. Great work."
                    : `${pending} team${pending === 1 ? "" : "s"} still need${pending === 1 ? "s" : ""} your review.`}
                </p>
              </div>
            </section>

            <section className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
              {[
                {
                  label: "Assigned teams",
                  value: allTeams.length,
                  sub: "Teams in your panel",
                  icon: Users,
                  tone: "indigo",
                },
                {
                  label: "Fully evaluated",
                  value: done,
                  sub: "All rounds submitted",
                  icon: CheckCircle2,
                  tone: "emerald",
                },
                { label: "Pending review", value: pending, sub: "Teams to complete", icon: Clock3, tone: "amber" },
                {
                  label: "Active rounds",
                  value: rounds.length,
                  sub: rounds.length ? rounds.map((r) => `Round ${r}`).join(" · ") : "No rounds assigned",
                  icon: ListChecks,
                  tone: "sky",
                },
              ].map((s) => (
                <div
                  key={s.label}
                  className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm transition hover:-translate-y-0.5 hover:shadow-md"
                >
                  <div className="flex items-start justify-between">
                    <div>
                      <p className="text-xs font-semibold text-slate-500">{s.label}</p>
                      <p className="mt-2 text-3xl font-black tracking-tight text-slate-900">{s.value}</p>
                    </div>
                    <div
                      className={`flex h-11 w-11 items-center justify-center rounded-xl ${s.tone === "indigo" ? "bg-indigo-50 text-indigo-600" : s.tone === "emerald" ? "bg-emerald-50 text-emerald-600" : s.tone === "amber" ? "bg-amber-50 text-amber-600" : "bg-sky-50 text-sky-600"}`}
                    >
                      <s.icon className="h-5 w-5" />
                    </div>
                  </div>
                  <p className="mt-2 text-[11px] font-medium text-slate-400">{s.sub}</p>
                </div>
              ))}
            </section>

            {rounds.length > 0 && (
              <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:p-6">
                <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <h3 className="font-bold text-slate-900">All judges · live progress</h3>
                    <p className="mt-1 text-xs text-slate-500">
                      Updates automatically every 15 seconds{syncedAt ? ` · last synced ${syncedAt.toLocaleTimeString("en-IN")}` : ""}
                    </p>
                  </div>
                  <span className="rounded-full bg-emerald-50 px-3 py-1 text-xs font-bold text-emerald-700">
                    {shared.judges} judges
                  </span>
                </div>
                <div className="grid gap-3 sm:grid-cols-2">
                  {rounds.map((r) => {
                    const lockedAny = allTeams.filter((t) => (sharedFor(t.team_id, r)?.count || 0) > 0).length;
                    const left = allTeams.length - lockedAny;
                    return (
                      <div key={r} className="rounded-xl border border-slate-100 bg-slate-50 p-4">
                        <p className="text-sm font-semibold text-slate-700">Round {r}</p>
                        <p className="mt-2 text-xs text-slate-600">
                          <b className="text-emerald-700">{lockedAny}</b> teams locked by at least one judge ·{" "}
                          <b className="text-amber-700">{left}</b> teams left
                        </p>
                        <Progress value={allTeams.length ? (lockedAny / allTeams.length) * 100 : 0} className="mt-2 h-2 bg-white [&>div]:bg-emerald-600" />
                      </div>
                    );
                  })}
                </div>
              </section>
            )}

            {rounds.length > 0 && (
              <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:p-6">
                <div className="mb-5 flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <h3 className="font-bold text-slate-900">Round completion</h3>
                    <p className="mt-1 text-xs text-slate-500">Submission progress across your assigned teams</p>
                  </div>
                  <span className="rounded-full bg-slate-100 px-3 py-1 text-xs font-bold text-slate-600">
                    {rounds.length} round{rounds.length === 1 ? "" : "s"}
                  </span>
                </div>
                <div className="grid gap-5 md:grid-cols-2">
                  {rounds.map((r) => {
                    const n = allTeams.filter((t) => locked(t.team_id, r)).length;
                    const value = allTeams.length ? Math.round((n / allTeams.length) * 100) : 0;
                    return (
                      <div key={r}>
                        <div className="mb-2 flex items-center justify-between">
                          <span className="text-sm font-semibold text-slate-700">Round {r}</span>
                          <span className="text-xs font-bold text-slate-500">
                            {n}/{allTeams.length} locked · {value}%
                          </span>
                        </div>
                        <Progress value={value} className="h-2 bg-slate-100 [&>div]:bg-indigo-600" />
                      </div>
                    );
                  })}
                </div>
              </section>
            )}

            <section id="team-list" className="scroll-mt-24 space-y-5">
              <div className="flex flex-col justify-between gap-4 lg:flex-row lg:items-end">
                <div>
                  <div className="flex items-center gap-2">
                    <h2 className="text-xl font-black tracking-tight text-slate-900">Assigned teams</h2>
                    <span className="rounded-full bg-indigo-50 px-2.5 py-1 text-[11px] font-bold text-indigo-700">
                      {allTeams.length}
                    </span>
                  </div>
                  <p className="mt-1 text-sm text-slate-500">Select a round to review the team and enter its score.</p>
                </div>
                <div className="flex flex-col gap-2 sm:flex-row">
                  <div className="relative min-w-0 sm:w-80">
                    <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                    <Input
                      aria-label="Search assigned teams"
                      className="h-11 rounded-xl border-slate-200 bg-white pl-9 pr-10 text-sm shadow-sm placeholder:text-slate-400 focus-visible:ring-indigo-500"
                      placeholder="Search team name or ID…"
                      value={q}
                      onChange={(e) => setQ(e.target.value)}
                    />
                    {q && (
                      <button
                        type="button"
                        aria-label="Clear team search"
                        onClick={() => setQ("")}
                        className="absolute right-2 top-1/2 -translate-y-1/2 rounded-lg p-1.5 text-slate-400 transition hover:bg-slate-100 hover:text-slate-700"
                      >
                        <X className="h-3.5 w-3.5" />
                      </button>
                    )}
                  </div>
                  <div
                    className="flex rounded-xl border border-slate-200 bg-white p-1 shadow-sm"
                    role="group"
                    aria-label="Filter teams"
                  >
                    {(["all", "pending", "done"] as const).map((f) => {
                      const count = f === "all" ? allTeams.length : f === "done" ? done : pending;
                      return (
                        <button
                          key={f}
                          onClick={() => setFilter(f)}
                          aria-pressed={filter === f}
                          className={`flex items-center gap-2 rounded-lg px-3.5 py-2 text-xs font-bold capitalize transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500 ${filter === f ? "bg-slate-900 text-white shadow-sm" : "text-slate-500 hover:bg-slate-50 hover:text-slate-900"}`}
                        >
                          {f === "done" ? "Completed" : f === "pending" ? "Pending" : "All"}
                          <span
                            className={`rounded-md px-1.5 py-0.5 text-[10px] tabular-nums ${filter === f ? "bg-white/15 text-white" : "bg-slate-100 text-slate-500"}`}
                          >
                            {count}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                </div>
              </div>

              {allTeams.length > 0 && (
                <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-slate-400">
                  <span>
                    Showing <strong className="font-bold text-slate-600">{teams.length}</strong> of{" "}
                    <strong className="font-bold text-slate-600">{allTeams.length}</strong> assigned teams
                  </span>
                  {(q || filter !== "all") && (
                    <button
                      type="button"
                      onClick={() => {
                        setQ("");
                        setFilter("all");
                      }}
                      className="font-semibold text-indigo-600 transition hover:text-indigo-800"
                    >
                      Clear filters
                    </button>
                  )}
                </div>
              )}
              {(rounds.length === 0 || allTeams.length === 0) && (
                <div className="rounded-3xl border border-dashed border-slate-300 bg-white px-6 py-14 text-center">
                  <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-indigo-50 text-indigo-500">
                    <Gavel className="h-7 w-7" />
                  </div>
                  <p className="mt-4 font-bold text-slate-800">
                    {rounds.length === 0 ? "No rounds assigned yet" : "No teams assigned yet"}
                  </p>
                  <p className="mx-auto mt-1 max-w-sm text-sm leading-6 text-slate-500">
                    Your coordinator will update your judging assignments. Refresh this page later.
                  </p>
                  <Button
                    onClick={load}
                    disabled={refreshing}
                    className="mt-5 h-10 rounded-xl border border-indigo-200 bg-white px-5 font-semibold text-indigo-700 shadow-sm transition hover:-translate-y-0.5 hover:bg-indigo-50 hover:text-indigo-800 disabled:cursor-not-allowed disabled:opacity-60"
                  >
                    <RotateCcw className={`mr-2 h-4 w-4 ${refreshing ? "animate-spin" : ""}`} />
                    {refreshing ? "Refreshing…" : "Refresh assignments"}
                  </Button>
                </div>
              )}
              {allTeams.length > 0 && teams.length === 0 && (
                <div className="rounded-2xl border border-slate-200 bg-white p-10 text-center text-sm text-slate-500">
                  No teams match this search or filter.
                </div>
              )}

              <div className="grid gap-4 md:grid-cols-2 2xl:grid-cols-3">
                {teams.map((t) => {
                  const img = firstImageUrl(t.team_logo_url, t.winner_photo_url);
                  const complete = teamDone(t.team_id);
                  const teamMembers = memberList(t);
                  const teamLockedCount = rounds.filter((r) => locked(t.team_id, r)).length;
                  return (
                    <article
                      key={t.team_id}
                      className="group overflow-hidden rounded-2xl border border-slate-200/90 bg-white shadow-[0_2px_10px_rgba(15,23,42,0.035)] transition duration-200 hover:-translate-y-1 hover:border-indigo-200 hover:shadow-lg hover:shadow-slate-200/60"
                    >
                      <div className="p-5">
                        <div className="flex items-start gap-3">
                          <div className="flex h-14 w-14 shrink-0 items-center justify-center overflow-hidden rounded-2xl border border-slate-200/70 bg-slate-50 text-indigo-600 shadow-sm">
                            <ProjectImage
                              src={img}
                              alt={`${t.team_name} team logo`}
                              className="h-full w-full object-cover"
                              fallback={
                                <span className="text-base font-extrabold tracking-tight text-indigo-700">
                                  {initials(t.team_name)}
                                </span>
                              }
                            />
                          </div>
                          <div className="min-w-0 flex-1">
                            <div className="flex flex-wrap items-center gap-2">
                              <h3 className="truncate font-bold text-slate-900">{t.team_name}</h3>
                              {complete && (
                                <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2 py-1 text-[10px] font-bold text-emerald-700">
                                  <CheckCircle2 className="h-3 w-3" />
                                  Complete
                                </span>
                              )}
                            </div>
                            <p className="mt-1 font-mono text-[11px] text-slate-400">{t.team_id}</p>
                            {t.room_number && (
                              <p className="mt-1.5 flex items-center gap-1 text-xs font-semibold text-slate-500">
                                <DoorOpen className="h-3.5 w-3.5" />
                                Room {t.room_number}
                              </p>
                            )}
                          </div>
                          <span className="rounded-lg bg-slate-50 px-2 py-1 text-[10px] font-bold text-slate-500">
                            {teamLockedCount}/{rounds.length} rounds
                          </span>
                        </div>
                        <div className="mt-5 border-t border-slate-100 pt-4">
                          <div className="mb-2 flex items-center justify-between">
                            <p className="text-[10px] font-bold uppercase tracking-[.15em] text-slate-400">
                              Team members
                            </p>
                            <span className="text-[10px] font-semibold text-slate-400">
                              {teamMembers.length} members
                            </span>
                          </div>
                          <div className="flex flex-wrap gap-1.5">
                            {teamMembers.slice(0, 4).map((m, i) => (
                              <span
                                key={i}
                                className="inline-flex max-w-full items-center gap-1.5 rounded-full border border-slate-100 bg-slate-50 py-1 pl-1 pr-2.5 text-[11px] font-medium text-slate-600"
                              >
                                <span className="flex h-5 w-5 shrink-0 items-center justify-center overflow-hidden rounded-full bg-indigo-100 text-[9px] font-bold text-indigo-700">
                                  <ProjectImage
                                    src={m.photo}
                                    alt={`${m.name} profile photo`}
                                    className="h-full w-full object-cover"
                                    fallback={initials(m.name)}
                                  />
                                </span>
                                <span className="max-w-[125px] truncate">{m.name}</span>
                              </span>
                            ))}
                            {teamMembers.length > 4 && (
                              <span className="rounded-full bg-slate-100 px-2.5 py-1.5 text-[10px] font-bold text-slate-500">
                                +{teamMembers.length - 4} more
                              </span>
                            )}
                          </div>
                        </div>
                      </div>
                      <div className="space-y-2 border-t border-slate-100 bg-slate-50/70 p-4">
                        {rounds.map((r) => {
                          const lk = locked(t.team_id, r);
                          const sum = sheet(t.team_id, r).reduce((a, b) => a + Number(b.marks), 0);
                          return (
                            <button
                              key={r}
                              onClick={() => {
                                setActiveSection("scores");
                                openSheet(t, r);
                              }}
                              className={`flex w-full items-center justify-between rounded-xl border px-3.5 py-3 text-left transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500 focus-visible:ring-offset-2 ${lk ? "border-emerald-100 bg-emerald-50/70 hover:bg-emerald-50" : "border-slate-200 bg-white hover:border-indigo-300 hover:bg-indigo-50/40"}`}
                            >
                              <span>
                                <span className="block text-xs font-bold text-slate-800">Round {r}</span>
                                <span className="mt-0.5 block text-[10px] text-slate-400">
                                  {lk ? "Submitted score sheet" : "Evaluation required"}
                                </span>
                              </span>
                              <span className="flex items-center gap-2">
                                {lk ? (
                                  <>
                                    <b className="text-xs text-slate-700">
                                      {sum}/{maxFor(r)}
                                    </b>
                                    <span className="flex items-center gap-1 rounded-full bg-white px-2 py-1 text-[10px] font-bold text-emerald-700">
                                      <Lock className="h-3 w-3" />
                                      Locked
                                    </span>
                                  </>
                                ) : (
                                  <span className="flex items-center gap-1 rounded-lg bg-indigo-600 px-3 py-2 text-[10px] font-bold text-white group-hover:bg-indigo-700">
                                    Evaluate
                                    <ChevronRight className="h-3 w-3" />
                                  </span>
                                )}
                              </span>
                            </button>
                          );
                        })}
                        {rounds.map((r) => {
                          const sh = sharedFor(t.team_id, r);
                          return (
                            <p key={`sh-${r}`} className="flex items-start gap-1 text-[10px] text-slate-500">
                              <Lock className="mt-0.5 h-3 w-3 shrink-0" />
                              {sh?.count
                                ? `Round ${r}: locked by ${sh.count}/${shared.judges || sh.count} judges (${sh.judges.join(", ")})`
                                : `Round ${r}: no judge has locked yet`}
                            </p>
                          );
                        })}
                      </div>
                    </article>
                  );
                })}
              </div>
            </section>

            {open && (
              <section id="score-sheet" className="scroll-mt-24 border-t border-slate-200 pt-8">
                <div className="mb-5 flex flex-wrap items-end justify-between gap-3">
                  <div>
                    <p className="text-[10px] font-bold uppercase tracking-[.2em] text-indigo-600">
                      Evaluation workspace · Round {open.round}
                    </p>
                    <h2 className="mt-1 text-2xl font-black tracking-tight text-slate-900">{open.team.team_name}</h2>
                    <p className="mt-1 font-mono text-xs text-slate-400">
                      {open.team.team_id}
                      {open.team.room_number ? ` · Room ${open.team.room_number}` : ""}
                    </p>
                  </div>
                  <Button
                    variant="outline"
                    size="sm"
                    disabled={busy}
                    onClick={() => setOpen(null)}
                    className="rounded-xl border-slate-200 bg-white"
                  >
                    <X className="mr-2 h-4 w-4" />
                    Close evaluation
                  </Button>
                </div>
                <div className="grid items-start gap-5 xl:grid-cols-[minmax(0,1fr)_320px]">
                  <div className="overflow-hidden rounded-3xl border border-slate-200/90 bg-white shadow-[0_4px_18px_rgba(15,23,42,0.045)]">
                    <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 p-5 sm:p-6">
                      <div>
                        <h3 className="font-bold text-slate-900">Scoring criteria</h3>
                        <p className="mt-1 text-xs text-slate-500">
                          Assess each criterion and assign marks within the allowed range.
                        </p>
                      </div>
                      <span className="rounded-full bg-indigo-50 px-3 py-1.5 text-[10px] font-bold text-indigo-700">
                        {curCrit.length} criteria
                      </span>
                    </div>
                    <div className="space-y-4 p-5 sm:p-6">
                      {isLocked && (
                        <p className="flex items-center gap-2 rounded-xl border border-amber-100 bg-amber-50 p-3 text-xs font-semibold text-amber-800">
                          <Lock className="h-4 w-4" />
                          This score sheet is locked and cannot be edited. Contact the coordinator if a correction is
                          required.
                        </p>
                      )}

                      <div className="rounded-xl border border-slate-200/90 bg-slate-50/80 p-4 sm:p-5">
                        <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
                          <div>
                            <h4 className="text-sm font-bold text-slate-900">Evaluation scores</h4>
                            <p className="mt-0.5 text-xs text-slate-500">
                              Enter marks or use the slider for each criterion. Maximum total: {curMax}.
                            </p>
                          </div>
                          <span className="rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-bold tabular-nums text-slate-700">
                            {curTotal} / {curMax}
                          </span>
                        </div>

                        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                          {curCrit.map((c, i) => {
                            const value = Math.max(0, Math.min(Number(c.max_marks) || 0, Number(marks[c.id]) || 0));
                            return (
                              <div
                                key={c.id}
                                className="min-w-0 rounded-xl border border-slate-200 bg-white p-3.5 transition hover:border-indigo-200 hover:shadow-sm"
                              >
                                <div className="mb-2 flex min-h-9 items-start justify-between gap-2">
                                  <label
                                    htmlFor={`judge-score-${open.team.team_id}-${open.round}-${c.id}`}
                                    className="text-xs font-semibold leading-relaxed text-slate-700"
                                  >
                                    <span className="mr-1.5 text-indigo-500">{String(i + 1).padStart(2, "0")}</span>
                                    {c.name}
                                  </label>
                                  <span className="shrink-0 rounded-md bg-slate-100 px-2 py-0.5 text-[10px] font-bold text-slate-500">
                                    / {c.max_marks}
                                  </span>
                                </div>
                                {c.description && (
                                  <p className="mb-2 line-clamp-2 text-[11px] leading-4 text-slate-500">
                                    {c.description}
                                  </p>
                                )}
                                <div className="flex items-center gap-2">
                                  <Input
                                    id={`judge-score-${open.team.team_id}-${open.round}-${c.id}`}
                                    type="number"
                                    min={0}
                                    max={c.max_marks}
                                    step={0.5}
                                    inputMode="decimal"
                                    disabled={isLocked}
                                    value={marks[c.id] ?? 0}
                                    onChange={(e) => {
                                      const raw = e.target.value;
                                      const parsed = raw === "" ? 0 : Number(raw);
                                      const next = Number.isFinite(parsed)
                                        ? Math.max(0, Math.min(Number(c.max_marks) || 0, parsed))
                                        : 0;
                                      setMarks((previous) => ({ ...previous, [c.id]: next }));
                                    }}
                                    className="h-10 min-w-0 flex-1 rounded-lg border-slate-200 bg-slate-50 text-sm font-bold tabular-nums text-slate-900 focus-visible:ring-indigo-500 disabled:bg-slate-100 disabled:text-slate-500"
                                    placeholder="0"
                                  />
                                  <span className="shrink-0 text-xs font-semibold text-slate-500">/ {c.max_marks}</span>
                                </div>
                                <Slider
                                  className="mt-3"
                                  disabled={isLocked || Number(c.max_marks) <= 0}
                                  min={0}
                                  max={Number(c.max_marks) || 1}
                                  step={0.5}
                                  value={[value]}
                                  onValueChange={([next]) =>
                                    setMarks((previous) => ({
                                      ...previous,
                                      [c.id]: Math.max(0, Math.min(Number(c.max_marks) || 0, next)),
                                    }))
                                  }
                                />
                                <div className="mt-1.5 flex justify-between text-[10px] font-medium text-slate-400">
                                  <span>0</span>
                                  <span className="font-semibold text-indigo-600 tabular-nums">{value} marks</span>
                                  <span>{c.max_marks}</span>
                                </div>
                              </div>
                            );
                          })}
                          {!curCrit.length && (
                            <p className="col-span-full rounded-lg border border-dashed border-slate-300 bg-white p-4 text-center text-sm text-slate-500">
                              No criteria have been configured for this round yet.
                            </p>
                          )}
                        </div>
                      </div>

                      <div>
                        <label className="mb-2 block text-xs font-bold text-slate-700">
                          Judge remarks <span className="font-normal text-slate-400">(optional)</span>
                        </label>
                        <Textarea
                          placeholder="Add observations or feedback for this team…"
                          value={remarks}
                          disabled={isLocked}
                          onChange={(e) => setRemarks(e.target.value)}
                          rows={4}
                          className="resize-y rounded-xl border-slate-200 !bg-white !text-slate-900 placeholder:!text-slate-400 shadow-sm focus-visible:ring-indigo-500 focus-visible:ring-offset-0 disabled:!bg-slate-50 disabled:!text-slate-500 [color-scheme:light]"
                        />
                      </div>
                    </div>
                    <div className="sticky bottom-0 flex flex-wrap items-center justify-between gap-4 border-t border-slate-100 bg-white/95 px-5 py-4 backdrop-blur sm:px-6">
                      <div className="min-w-[170px] flex-1">
                        <div className="mb-1.5 flex items-baseline justify-between">
                          <span className="text-xs font-bold text-slate-500">Total score</span>
                          <span className="text-lg font-black text-slate-900">
                            <span className="text-indigo-600">{curTotal}</span>
                            <span className="text-sm font-semibold text-slate-400"> / {curMax}</span>
                          </span>
                        </div>
                        <Progress
                          value={curMax ? (curTotal / curMax) * 100 : 0}
                          className="h-2 bg-slate-100 [&>div]:bg-indigo-600"
                        />
                      </div>
                      {!isLocked && (
                        <Button
                          size="lg"
                          disabled={busy || curCrit.length === 0}
                          onClick={lockMarks}
                          className="h-11 rounded-xl bg-indigo-600 px-5 font-bold shadow-lg shadow-indigo-100 hover:bg-indigo-700"
                        >
                          {busy ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <Lock className="mr-2 h-4 w-4" />}
                          Lock and submit
                        </Button>
                      )}
                    </div>
                  </div>
                  <aside className="space-y-4">
                    <PitchTimer key={open.team.team_id + open.round} />
                    <PrivateNote teamId={open.team.team_id} />
                    <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
                      <div className="mb-4 flex items-center justify-between">
                        <h3 className="text-xs font-bold uppercase tracking-[.14em] text-slate-500">Team members</h3>
                        <Users className="h-4 w-4 text-slate-400" />
                      </div>
                      <ul className="space-y-3">
                        {memberList(open.team).map((m, i) => (
                          <li key={i} className="flex items-center gap-3">
                            <span className="flex h-9 w-9 items-center justify-center overflow-hidden rounded-full bg-indigo-50 text-xs font-bold text-indigo-700">
                              <ProjectImage
                                src={m.photo}
                                alt={`${m.name} profile photo`}
                                className="h-full w-full object-cover"
                                fallback={initials(m.name)}
                              />
                            </span>
                            <span className="text-sm font-semibold text-slate-700">{m.name}</span>
                          </li>
                        ))}
                      </ul>
                    </div>
                  </aside>
                </div>
              </section>
            )}
            <footer className="flex flex-col justify-between gap-2 border-t border-slate-200 pt-6 text-[11px] text-slate-400 sm:flex-row">
              <span>AARAMBHATHON 2.0 · Judge workspace</span>
              <span className="flex items-center gap-1">
                <ShieldCheck className="h-3.5 w-3.5" />
                Secure evaluation portal
              </span>
            </footer>
          </div>
        </main>
      </div>
    </div>
  );
};

function PrivateNote({ teamId }: { teamId: string }) {
  const key = `judge-note-${teamId}`;
  const [v, setV] = useState(() => localStorage.getItem(key) || "");
  return (
    <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
      <div className="mb-3 flex items-center gap-2">
        <FileText className="h-4 w-4 text-indigo-600" />
        <p className="text-xs font-bold uppercase tracking-[.14em] text-slate-500">Private notes</p>
      </div>
      <Textarea
        rows={4}
        placeholder="Personal observations for your reference only…"
        value={v}
        onChange={(e) => {
          setV(e.target.value);
          localStorage.setItem(key, e.target.value);
        }}
        className="resize-y rounded-xl border-slate-200 !bg-white !text-slate-900 placeholder:!text-slate-400 shadow-sm focus-visible:ring-indigo-500 focus-visible:ring-offset-0 [color-scheme:light]"
      />
      <p className="mt-2 text-[10px] text-slate-400">Saved only in this browser on this device.</p>
    </div>
  );
}

function PitchTimer() {
  const [mins, setMinsRaw] = useState(() =>
    Math.max(1, Math.min(60, Number(localStorage.getItem("judge-timer-min")) || 5)),
  );
  const setMins = (m: number) => {
    setMinsRaw(m);
    localStorage.setItem("judge-timer-min", String(m));
  };
  const [left, setLeft] = useState(() =>
    Math.round(Math.max(1, Math.min(60, Number(localStorage.getItem("judge-timer-min")) || 5)) * 60),
  );
  const [run, setRun] = useState(false);
  useEffect(() => {
    if (!run) return;
    const t = window.setInterval(
      () =>
        setLeft((l) => {
          if (l <= 1) {
            setRun(false);
            toast.info("Time's up!");
            return 0;
          }
          return l - 1;
        }),
      1000,
    );
    return () => window.clearInterval(t);
  }, [run]);
  const reset = (m = mins) => {
    setRun(false);
    setLeft(Math.round(m * 60));
  };
  const mm = String(Math.floor(left / 60)).padStart(2, "0"),
    ss = String(left % 60).padStart(2, "0");
  const low = left <= 30;
  return (
    <div className="rounded-2xl border border-slate-200 bg-white p-5 text-center shadow-sm">
      <div className="mx-auto flex h-10 w-10 items-center justify-center rounded-xl bg-indigo-50 text-indigo-600">
        <Timer className="h-5 w-5" />
      </div>
      <p className="mt-3 text-[10px] font-bold uppercase tracking-[.18em] text-slate-400">Presentation timer</p>
      <p
        className={`my-3 font-mono text-5xl font-black tabular-nums tracking-tight ${low ? "animate-pulse text-rose-600" : "text-slate-900"}`}
      >
        {mm}:{ss}
      </p>
      <Progress
        value={mins ? (left / (mins * 60)) * 100 : 0}
        className="mb-4 h-1.5 bg-slate-100 [&>div]:bg-indigo-600"
      />
      <div className="flex justify-center gap-2">
        <Button
          size="sm"
          onClick={() => setRun(!run)}
          disabled={left === 0}
          className="rounded-lg bg-indigo-600 px-4 hover:bg-indigo-700"
        >
          {run ? "Pause" : "Start"}
        </Button>
        <Button
          size="sm"
          variant="outline"
          onClick={() => reset()}
          className="rounded-lg border-slate-200 !border-slate-200 !bg-white !text-slate-700 shadow-sm hover:!bg-slate-50 hover:!text-slate-900"
        >
          <RotateCcw className="mr-1 h-3.5 w-3.5" />
          Reset
        </Button>
        <Button
          size="sm"
          variant="outline"
          onClick={() => setLeft((l) => l + 60)}
          className="rounded-lg border-slate-200 !border-slate-200 !bg-white !text-slate-700 shadow-sm hover:!bg-slate-50 hover:!text-slate-900"
        >
          +1 min
        </Button>
      </div>
      <label className="mt-4 flex items-center justify-center gap-2 text-xs font-medium text-slate-500">
        Duration{" "}
        <Input
          type="number"
          min={1}
          max={60}
          value={mins}
          disabled={run}
          className="h-8 w-16 rounded-lg border-slate-200 !bg-white !text-slate-900 text-center shadow-sm focus-visible:ring-indigo-500 [color-scheme:light]"
          onChange={(e) => {
            const m = Math.max(1, Math.min(60, Number(e.target.value) || 1));
            setMins(m);
            reset(m);
          }}
        />{" "}
        min
      </label>
    </div>
  );
}

export default JudgePanel;
