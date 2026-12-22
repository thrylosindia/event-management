/**
 * AARAMBHATHON LIVE — broadcast control layer.
 *
 * Architecture (deliberate separation of responsibilities):
 *
 *   CAMERAS  →  OBS camera-only composition  →  YouTube Live
 *   DIRECTOR GRAPHICS  →  broadcast_state (realtime)  →  /tv presentation
 *
 * OBS is always the authority for camera video and audio. The public TV page
 * adds the complete native graphic package after receiving the clean feed.
 */
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { supabase } from "@/integrations/supabase/client";

/* ------------------------------- state model ------------------------------ */

export interface LowerThird {
  visible: boolean;
  name: string;
  designation: string;
  organization: string;
}
export interface TickerState {
  visible: boolean;
  running: boolean;
  speedSec: number;
  messages: string[];
}
export interface CountdownState {
  visible: boolean;
  label: string;
  endsAt: string | null;
  remainingMs: number;
  running: boolean;
}
export interface StatItem {
  label: string;
  value: string;
  unit?: string;
  max?: number;
}
export interface StatisticsState {
  visible: boolean;
  title: string;
  mode: "stat" | "bar" | "donut" | "leaderboard";
  items: StatItem[];
}
export interface AnnouncementState {
  visible: boolean;
  style: "lower-third" | "corner" | "fullscreen" | "ticker";
  title: string;
  message: string;
}
export interface QrState {
  visible: boolean;
  title: string;
  subtitle: string;
  cta: string;
  url: string;
}
export interface SponsorState {
  visible: boolean;
  tier: string;
  name: string;
  logoUrl: string;
  message: string;
  website: string;
}
export interface ImageState {
  visible: boolean;
  url: string;
  title: string;
  fit: "contain" | "cover";
}
export interface SessionGraphic {
  visible: boolean;
  title: string;
  subtitle: string;
  time: string;
  room: string;
}
export interface SpeakerGraphic {
  visible: boolean;
  name: string;
  designation: string;
  organization: string;
  photoUrl: string;
  sessionTitle: string;
}

export interface RankingEntry {
  position: number;
  teamId: string;
  teamName: string;
}
export interface RankingState {
  visible: boolean;
  title: string;
  subtitle: string;
  limit: number;
  entries: RankingEntry[];
  /** How many positions have been revealed, counting up from the lowest rank. */
  revealed: number;
  /** Director-driven playback phase for the whole show. */
  phase: "idle" | "running" | "finished";
  auto: boolean;
  autoSec: number;
  /** Bumped on every reveal so late joiners can tell reveals apart. */
  cue: number;
}

export interface BroadcastState {
  programScene: string;
  previewScene: string;
  programCamera: number | null;
  previewCamera: number | null;
  cameraLayout: { mode: "single" | "two" | "four" | "five"; slots: number[]; primary: number };
  transition: "CUT" | "FADE" | "STINGER";
  transitionMs: number;
  blackout: boolean;
  liveBug: { visible: boolean; label: string };
  lowerThird: LowerThird;
  speaker: SpeakerGraphic;
  session: SessionGraphic;
  announcement: AnnouncementState;
  ticker: TickerState;
  countdown: CountdownState;
  statistics: StatisticsState;
  qr: QrState;
  sponsor: SponsorState;
  image: ImageState;
  fullscreen: { visible: boolean; title: string; subtitle: string; imageUrl: string };
  ranking: RankingState;
  youtube: { videoId: string; live: boolean; holdingMessage: string };
  broadcastStartedAt: string | null;
}

export const DEFAULT_STATE: BroadcastState = {
  programScene: "01 — MAIN STAGE",
  previewScene: "02 — SPEAKER",
  programCamera: 1,
  previewCamera: 2,
  cameraLayout: { mode: "single", slots: [1], primary: 1 },
  transition: "FADE",
  transitionMs: 300,
  blackout: false,
  liveBug: { visible: true, label: "AARAMBHATHON LIVE" },
  lowerThird: { visible: false, name: "", designation: "", organization: "Aarambhathon" },
  speaker: { visible: false, name: "", designation: "", organization: "", photoUrl: "", sessionTitle: "" },
  session: { visible: false, title: "", subtitle: "", time: "", room: "" },
  announcement: { visible: false, style: "lower-third", title: "ANNOUNCEMENT", message: "" },
  ticker: {
    visible: false,
    running: true,
    speedSec: 30,
    messages: ["AARAMBHATHON 2026 • AI • INNOVATION • BUILD • CREATE • IMPACT"],
  },
  countdown: { visible: false, label: "NEXT SESSION STARTS IN", endsAt: null, remainingMs: 0, running: false },
  statistics: { visible: false, title: "AARAMBHATHON BY THE NUMBERS", mode: "stat", items: [] },
  qr: { visible: false, title: "SCAN TO REGISTER", subtitle: "", cta: "aarambhathon.in/register", url: "https://aarambhathon.in/register" },
  sponsor: { visible: false, tier: "TITLE SPONSOR", name: "", logoUrl: "", message: "", website: "" },
  image: { visible: false, url: "", title: "", fit: "contain" },
  fullscreen: { visible: false, title: "", subtitle: "", imageUrl: "" },
  ranking: {
    visible: false,
    title: "FINAL STANDINGS",
    subtitle: "AARAMBHATHON 2.0",
    limit: 10,
    entries: [],
    revealed: 0,
    phase: "idle",
    auto: false,
    autoSec: 8,
    cue: 0,
  },
  youtube: { videoId: "", live: false, holdingMessage: "The broadcast will begin shortly" },
  broadcastStartedAt: null,
};

const CACHE_KEY = "aarambhathon.broadcast.state";

function isPlainObject(v: unknown): v is Record<string, unknown> {
  return !!v && typeof v === "object" && !Array.isArray(v);
}

/** Deep-merge stored state over the defaults so new fields never break old rows. */
export function mergeState<T>(base: T, patch: unknown): T {
  if (!isPlainObject(patch)) return base;
  const out: any = Array.isArray(base) ? [...(base as any)] : { ...(base as any) };
  for (const [k, v] of Object.entries(patch)) {
    out[k] = isPlainObject(v) && isPlainObject(out[k]) ? mergeState(out[k], v) : v;
  }
  return out as T;
}

/* ------------------------------- realtime hook ---------------------------- */

export interface BroadcastFeed {
  state: BroadcastState;
  connected: boolean;
  loading: boolean;
}

/**
 * ONE shared subscription for the whole tab.
 *
 * `/broadcast/overlay` mounts eleven graphics at once. Without this store each
 * graphic would open its own realtime channel with the same topic name, which
 * both wastes connections and makes Supabase drop duplicates — graphics would
 * silently stop updating. The store keeps exactly one channel alive while at
 * least one consumer is mounted.
 */
type Snapshot = { state: BroadcastState; connected: boolean; loading: boolean };

function readCache(): BroadcastState {
  try {
    const raw = localStorage.getItem(CACHE_KEY);
    return raw ? mergeState(DEFAULT_STATE, JSON.parse(raw)) : DEFAULT_STATE;
  } catch {
    return DEFAULT_STATE;
  }
}

let snapshot: Snapshot = { state: readCache(), connected: false, loading: true };
const listeners = new Set<(s: Snapshot) => void>();
let refCount = 0;
let liveChannel: ReturnType<typeof supabase.channel> | null = null;
let pollTimer: number | null = null;

function publish(next: Partial<Snapshot>) {
  snapshot = { ...snapshot, ...next };
  listeners.forEach((l) => l(snapshot));
}

async function loadSharedState() {
  const { data } = await supabase
    .from("broadcast_state" as any)
    .select("state")
    .eq("id", "live")
    .maybeSingle();
  if (data) applySharedState((data as any).state);
  publish({ loading: false });
}

function applySharedState(raw: unknown) {
  publish({ state: mergeState(DEFAULT_STATE, raw) });
  try {
    localStorage.setItem(CACHE_KEY, JSON.stringify(raw ?? {}));
  } catch {
    /* private mode — in-memory state still works */
  }
}

function startSharedFeed() {
  if (liveChannel) return;
  void loadSharedState();
  liveChannel = supabase
    .channel("broadcast-state-shared")
    .on(
      "postgres_changes",
      { event: "*", schema: "public", table: "broadcast_state", filter: "id=eq.live" },
      (payload: any) => applySharedState(payload.new?.state),
    )
    .subscribe((status) => publish({ connected: status === "SUBSCRIBED" }));

  // Safety net: if realtime drops, a slow poll keeps graphics eventually correct.
  pollTimer = window.setInterval(() => void loadSharedState(), 15000);
}

function stopSharedFeed() {
  if (pollTimer) window.clearInterval(pollTimer);
  pollTimer = null;
  if (liveChannel) supabase.removeChannel(liveChannel);
  liveChannel = null;
  publish({ connected: false });
}

/** Force an immediate re-read (used right after a local write). */
export function refreshBroadcastState() {
  return loadSharedState();
}

/** Subscribes to the single shared broadcast row. */
export function useBroadcastState(): BroadcastFeed {
  const [local, setLocal] = useState<Snapshot>(snapshot);

  useEffect(() => {
    const listener = (s: Snapshot) => setLocal(s);
    listeners.add(listener);
    refCount += 1;
    startSharedFeed();
    setLocal(snapshot);
    return () => {
      listeners.delete(listener);
      refCount -= 1;
      if (refCount <= 0) {
        refCount = 0;
        stopSharedFeed();
      }
    };
  }, []);

  return local;
}


/* ------------------------------ writer helpers ---------------------------- */

export type StatePatch = Partial<{ [K in keyof BroadcastState]: any }>;

/** Merge-patch the live state. Only broadcast staff pass the RLS policy. */
export async function patchBroadcastState(current: BroadcastState, patch: StatePatch, actor?: string) {
  // The database RPC performs the merge atomically. This avoids lost updates
  // when a director and graphics operator change different fields together.
  const { data, error } = await supabase.rpc("patch_broadcast_state" as any, {
    _patch: patch as any,
    _actor: actor ?? null,
  } as any);
  if (error) throw error;
  const next = mergeState(DEFAULT_STATE, data) as BroadcastState;
  // Apply locally straight away so the control room never waits for the
  // realtime echo before showing the new value.
  applySharedState(data);
  return next;
}

export async function logBroadcastAction(actor: string | undefined, action: string, detail?: string, meta: any = {}) {
  await supabase.from("broadcast_audit" as any).insert({ actor: actor ?? null, action, detail: detail ?? null, meta });
}

/** Queue a command for the local OBS bridge. OBS performs the actual switch. */
export async function sendObsCommand(command: string, payload: Record<string, unknown> = {}, actor?: string) {
  const { error } = await supabase
    .from("broadcast_obs_commands" as any)
    .insert({ command, payload: payload as any, issued_by: actor ?? null });
  if (error) throw error;
}

/* ------------------------------ OBS wiring -------------------------------- */

/** Native graphic layers rendered by `/tv`; OBS receives camera commands only. */
export const GRAPHIC_KEYS = [
  "liveBug", "lowerThird", "speaker", "session", "announcement", "ticker",
  "countdown", "statistics", "qr", "sponsor", "fullscreen", "ranking",
] as const;

export type GraphicKey = (typeof GRAPHIC_KEYS)[number];

/* ------------------------------ rankings show ------------------------------ */

/** Positions are revealed from the last place upward: 10th, 9th … 1st. */
export function rankingRevealOrder(entries: RankingEntry[]): RankingEntry[] {
  return [...entries].sort((a, b) => b.position - a.position);
}

/** The entry that is being revealed right now (null when the show is idle/done). */
export function currentRankingEntry(r: RankingState): RankingEntry | null {
  const order = rankingRevealOrder(r.entries);
  return order[r.revealed - 1] ?? null;
}

/** The entry queued for the next reveal (used for the suspense card). */
export function nextRankingEntry(r: RankingState): RankingEntry | null {
  const order = rankingRevealOrder(r.entries);
  return order[r.revealed] ?? null;
}

/** Entries already on the settled leaderboard, best rank first. */
export function settledRankingEntries(r: RankingState): RankingEntry[] {
  return rankingRevealOrder(r.entries).slice(0, r.revealed).sort((a, b) => a.position - b.position);
}

export function validateRanking(entries: RankingEntry[], limit: number): string | null {
  if (!entries.length) return "Add at least one team before going live.";
  if (entries.length !== limit) return `Fill every position — ${limit - entries.length} still empty.`;
  const positions = new Set<number>();
  const ids = new Set<string>();
  for (const e of entries) {
    if (!e.teamId || !e.teamName) return "Every position needs a team.";
    if (positions.has(e.position)) return `Position ${e.position} is used twice.`;
    if (ids.has(e.teamId)) return `${e.teamId} is placed twice.`;
    positions.add(e.position);
    ids.add(e.teamId);
  }
  return null;
}

export async function startRankingShow(
  current: BroadcastState,
  config: { title: string; subtitle: string; limit: number; entries: RankingEntry[]; autoSec: number; auto: boolean },
  actor?: string,
) {
  const next = await patchBroadcastState(
    current,
    { ranking: { ...config, visible: true, revealed: 0, phase: "running", cue: (current.ranking?.cue ?? 0) + 1 } },
    actor,
  );
  await logBroadcastAction(actor, "ranking.start", `Top ${config.limit}`, { limit: config.limit });
  return next;
}
export async function revealNextRank(current: BroadcastState, actor?: string) {
  const r = current.ranking;
  const revealed = Math.min(r.entries.length, r.revealed + 1);
  const entry = rankingRevealOrder(r.entries)[revealed - 1];
  const next = await patchBroadcastState(
    current,
    { ranking: { revealed, cue: (r.cue ?? 0) + 1, phase: revealed >= r.entries.length ? "finished" : "running" } },
    actor,
  );
  await logBroadcastAction(actor, "ranking.reveal", entry ? `#${entry.position} ${entry.teamId}` : String(revealed));
  return next;
}

export async function revealPreviousRank(current: BroadcastState, actor?: string) {
  const revealed = Math.max(0, current.ranking.revealed - 1);
  return patchBroadcastState(
    current,
    { ranking: { revealed, phase: "running", cue: (current.ranking.cue ?? 0) + 1 } },
    actor,
  );
}

export async function jumpToRank(current: BroadcastState, revealed: number, actor?: string) {
  const clamped = Math.max(0, Math.min(current.ranking.entries.length, revealed));
  return patchBroadcastState(
    current,
    {
      ranking: {
        revealed: clamped,
        cue: (current.ranking.cue ?? 0) + 1,
        phase: clamped >= current.ranking.entries.length ? "finished" : "running",
      },
    },
    actor,
  );
}

export async function endRankingShow(current: BroadcastState, actor?: string) {
  const next = await patchBroadcastState(
    current,
    { ranking: { visible: false, phase: "idle", auto: false } },
    actor,
  );
  await logBroadcastAction(actor, "ranking.end");
  return next;
}

/** Graphic keys that live in the shared state and map to an OBS source. */

/** Programme scene change: update state + drive OBS in one call. */
export async function takeScene(
  current: BroadcastState,
  scene: string,
  opts: { camera?: number | null; transition?: BroadcastState["transition"]; durationMs?: number; actor?: string } = {},
) {
  const transition = opts.transition ?? current.transition;
  const durationMs = opts.durationMs ?? current.transitionMs;
  const next = await patchBroadcastState(
    current,
    { programScene: scene, programCamera: opts.camera ?? current.programCamera },
    opts.actor,
  );
  await sendObsCommand("set_transition", { name: transition, duration: durationMs }, opts.actor);
  await sendObsCommand("set_program_scene", { scene }, opts.actor);
  if (opts.camera) await sendObsCommand("set_single_camera_audio", { slot: opts.camera }, opts.actor);
  await logBroadcastAction(opts.actor, "scene.take", scene, { transition, durationMs });
  return next;
}

export type CameraLayoutMode = BroadcastState["cameraLayout"]["mode"];

export async function setCameraLayout(
  current: BroadcastState,
  mode: Exclude<CameraLayoutMode, "single">,
  slots: number[],
  primary: number,
  actor?: string,
) {
  const required = mode === "two" ? 2 : mode === "four" ? 4 : 5;
  const unique = [...new Set(slots)].filter((slot) => Number.isInteger(slot) && slot > 0).slice(0, required);
  if (unique.length !== required) throw new Error(`Choose ${required} different cameras for this layout.`);
  const safePrimary = unique.includes(primary) ? primary : unique[0];
  const scene = mode === "two" ? "06 — TWO CAMERA" : "07 — CAMERA WALL";
  const next = await patchBroadcastState(current, {
    cameraLayout: { mode, slots: unique, primary: safePrimary },
    previewScene: scene,
    previewCamera: safePrimary,
  }, actor);
  await sendObsCommand("configure_camera_layout", { mode, slots: unique, primary: safePrimary, scene }, actor);
  await sendObsCommand("set_preview_scene", { scene }, actor);
  await logBroadcastAction(actor, "camera.layout", `${mode}-up`, { slots: unique, primary: safePrimary });
  return next;
}

/** Preview (next) scene — drives OBS studio-mode preview. */
export async function previewScene(current: BroadcastState, scene: string, camera?: number | null, actor?: string) {
  const next = await patchBroadcastState(current, { previewScene: scene, previewCamera: camera ?? current.previewCamera }, actor);
  await sendObsCommand("set_preview_scene", { scene }, actor);
  return next;
}

/** Show / hide a native TV graphic. OBS remains camera-only. */
export async function setGraphicVisible(
  current: BroadcastState,
  key: GraphicKey,
  visible: boolean,
  extra: Record<string, unknown> = {},
  actor?: string,
) {
  const next = await patchBroadcastState(current, { [key]: { ...extra, visible } } as StatePatch, actor);
  await logBroadcastAction(actor, visible ? "graphic.show" : "graphic.hide", key, extra);
  return next;
}

/** Cut every graphic to black without losing the configured content. */
export async function setBlackout(current: BroadcastState, blackout: boolean, actor?: string) {
  // Graphics render on the site; no OBS source toggle needed for camera-only setup.
  return patchBroadcastState(current, { blackout }, actor);
}

/** Hide every on-air graphic at once (panic button). */
export async function clearAllGraphics(current: BroadcastState, actor?: string) {
  const patch: StatePatch = {};
  GRAPHIC_KEYS.forEach((key) => {
    if ((current as any)[key] && typeof (current as any)[key] === "object") patch[key] = { visible: false };
  });
  patch.image = { visible: false };
  const next = await patchBroadcastState(current, patch, actor);
  await logBroadcastAction(actor, "graphic.clear_all");
  return next;
}

/** Start a live countdown that every graphic renders from the same end time. */
export async function startCountdown(current: BroadcastState, label: string, seconds: number, actor?: string) {
  const endsAt = new Date(Date.now() + Math.max(1, seconds) * 1000).toISOString();
  const next = await patchBroadcastState(
    current,
    { countdown: { visible: true, label, endsAt, running: true, remainingMs: seconds * 1000 } },
    actor,
  );
  // Graphics render on the site; no OBS commands needed.
  await logBroadcastAction(actor, "countdown.start", label, { seconds });
  return next;
}

export async function stopCountdown(current: BroadcastState, actor?: string) {
  const next = await patchBroadcastState(current, { countdown: { visible: false, running: false } }, actor);
  return next;
}

/* --------------------------- direct OBS operations ------------------------- */

export const obsControl = {
  startStream: (actor?: string) => sendObsCommand("start_stream", {}, actor),
  stopStream: (actor?: string) => sendObsCommand("stop_stream", {}, actor),
  startRecord: (actor?: string) => sendObsCommand("start_record", {}, actor),
  stopRecord: (actor?: string) => sendObsCommand("stop_record", {}, actor),
  triggerTransition: (actor?: string) => sendObsCommand("trigger_transition", {}, actor),
  syncCameras: (actor?: string) => sendObsCommand("sync_cameras", {}, actor),
};

/* --------------------------------- audit ---------------------------------- */

export interface AuditRow {
  id: string;
  actor: string | null;
  action: string;
  detail: string | null;
  meta: any;
  created_at: string;
}

export function useBroadcastAudit(limit = 60) {
  const [rows, setRows] = useState<AuditRow[]>([]);

  const load = useCallback(async () => {
    const { data } = await supabase
      .from("broadcast_audit" as any)
      .select("*")
      .order("created_at", { ascending: false })
      .limit(limit);
    setRows(((data as any[]) || []) as AuditRow[]);
  }, [limit]);

  useEffect(() => {
    void load();
    const channel = supabase
      .channel("broadcast-audit-feed")
      .on("postgres_changes", { event: "INSERT", schema: "public", table: "broadcast_audit" }, () => void load())
      .subscribe();
    return () => { supabase.removeChannel(channel); };
  }, [load]);

  return { auditRows: rows, reloadAudit: load };
}


/* --------------------------------- cameras -------------------------------- */

export interface CameraRow {
  id: string;
  slot: number;
  name: string;
  operator_name: string | null;
  scene_name: string | null;
  is_live: boolean;
  streaming: boolean;
  mic_muted: boolean;
  fps: number | null;
  resolution: string | null;
  battery: number | null;
  network: string | null;
  last_seen: string | null;
}

export const CAMERA_ONLINE_MS = 25000;

export function isCameraOnline(cam: Pick<CameraRow, "last_seen">) {
  if (!cam.last_seen) return false;
  return Date.now() - new Date(cam.last_seen).getTime() < CAMERA_ONLINE_MS;
}

export function useCameras() {
  const [cameras, setCameras] = useState<CameraRow[]>([]);

  const load = useCallback(async () => {
    const { data } = await supabase.from("broadcast_cameras" as any).select("*").order("slot");
    setCameras(((data as any[]) || []) as CameraRow[]);
  }, []);

  useEffect(() => {
    load();
    const channel = supabase
      .channel("broadcast-cameras")
      .on("postgres_changes", { event: "*", schema: "public", table: "broadcast_cameras" }, () => load())
      .subscribe();
    // re-render periodically so the online/offline cut-off stays accurate
    const tick = window.setInterval(load, 10000);
    return () => {
      window.clearInterval(tick);
      supabase.removeChannel(channel);
    };
  }, [load]);

  return { cameras, reloadCameras: load };
}

/* ----------------------------------- OBS ---------------------------------- */

export interface ObsRow {
  connected: boolean;
  current_scene: string | null;
  preview_scene: string | null;
  scenes: string[];
  streaming: boolean;
  recording: boolean;
  stream_started_at: string | null;
  stats: Record<string, any>;
  last_seen: string | null;
}

export const OBS_STALE_MS = 20000;

export function useObs() {
  const [obs, setObs] = useState<ObsRow | null>(null);

  useEffect(() => {
    let alive = true;
    const load = async () => {
      const { data } = await supabase.from("broadcast_obs" as any).select("*").eq("id", "obs").maybeSingle();
      if (alive && data) setObs(data as any);
    };
    load();
    const channel = supabase
      .channel("broadcast-obs")
      .on("postgres_changes", { event: "*", schema: "public", table: "broadcast_obs" }, (p: any) => setObs(p.new))
      .subscribe();
    const tick = window.setInterval(load, 8000);
    return () => {
      alive = false;
      window.clearInterval(tick);
      supabase.removeChannel(channel);
    };
  }, []);

  const live = useMemo(() => {
    if (!obs?.connected || !obs.last_seen) return false;
    return Date.now() - new Date(obs.last_seen).getTime() < OBS_STALE_MS;
  }, [obs]);

  return { obs, obsConnected: live };
}

/* ---------------------------------- roles --------------------------------- */

export const BROADCAST_ROLES = [
  { key: "super", label: "Super Director", hint: "Everything" },
  { key: "director", label: "Director", hint: "Cameras + scenes + graphics" },
  { key: "graphics", label: "Graphics Operator", hint: "Graphics + data + assets" },
  { key: "camera", label: "Camera Director", hint: "Cameras + scenes" },
  { key: "coordinator", label: "Coordinator", hint: "Sessions + speakers + announcements" },
  { key: "view", label: "View Only", hint: "Monitoring only" },
] as const;

export type BroadcastRole = (typeof BROADCAST_ROLES)[number]["key"];

export const ROLE_ABILITIES: Record<string, string[]> = {
  cameras: ["super", "director", "camera"],
  scenes: ["super", "director", "camera"],
  graphics: ["super", "director", "graphics"],
  data: ["super", "director", "graphics"],
  assets: ["super", "director", "graphics"],
  event: ["super", "director", "coordinator", "graphics"],
  admin: ["super"],
};

export function can(roles: string[], ability: keyof typeof ROLE_ABILITIES) {
  if (roles.includes("super")) return true;
  return ROLE_ABILITIES[ability].some((r) => roles.includes(r));
}

/* --------------------------------- clocks --------------------------------- */

export function useTick(ms = 1000) {
  const [, setN] = useState(0);
  useEffect(() => {
    const t = window.setInterval(() => setN((n) => n + 1), ms);
    return () => window.clearInterval(t);
  }, [ms]);
}

export function countdownRemaining(c: CountdownState) {
  if (c.running && c.endsAt) return Math.max(0, new Date(c.endsAt).getTime() - Date.now());
  return Math.max(0, c.remainingMs || 0);
}

export function formatClock(ms: number) {
  const total = Math.floor(ms / 1000);
  const m = Math.floor(total / 60);
  const s = total % 60;
  return `${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")}`;
}

export function formatDuration(fromIso: string | null) {
  if (!fromIso) return "00:00:00";
  const ms = Math.max(0, Date.now() - new Date(fromIso).getTime());
  const t = Math.floor(ms / 1000);
  const h = Math.floor(t / 3600);
  const m = Math.floor((t % 3600) / 60);
  const s = t % 60;
  return [h, m, s].map((n) => String(n).padStart(2, "0")).join(":");
}

/** Broadcast scene list, mirrored 1:1 with the OBS scene collection. */
export const SCENES = [
  "01 — MAIN STAGE",
  "02 — SPEAKER",
  "03 — AUDIENCE",
  "04 — ROAMING",
  "05 — SIDE STAGE",
  "06 — TWO CAMERA",
  "07 — CAMERA WALL",
  "08 — FULL GRAPHIC",
  "09 — COUNTDOWN",
  "10 — ANNOUNCEMENT",
  "11 — SPONSOR",
  "12 — BREAK",
  "13 — WINNER",
  "14 — CLOSING",
];

export function useLatestRef<T>(value: T) {
  const ref = useRef(value);
  ref.current = value;
  return ref;
}
