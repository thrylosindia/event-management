import OtpCountdown from "@/components/OtpCountdown";
import { sendMemberConfirmations } from '@/lib/member-change-mail';
import { useOtpTimer } from "@/hooks/use-otp-timer";
import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { motion, AnimatePresence } from "framer-motion";
import { supabase } from "@/integrations/supabase/client";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Checkbox } from "@/components/ui/checkbox";
import { Badge } from "@/components/ui/badge";
import { toast } from "sonner";
import { uploadToStorage } from "@/lib/telegram-upload";
import ResilientImage from "@/components/ResilientImage";
import {
  ArrowLeft,
  UserCog,
  ShieldCheck,
  Plus,
  Trash2,
  IndianRupee,
  Lock,
  Camera,
  MailCheck,
  KeyRound,
} from "lucide-react";

interface RosterMember {
  member_id: string;
  member_name: string;
  member_email: string | null;
  member_roll: string | null;
  member_photo_url: string | null;
  member_index: number;
}

interface Replacement {
  kind: "replace" | "remove";
  outgoing_roll: string;
  incoming_name: string;
  incoming_email: string;
  incoming_phone: string;
  incoming_roll: string;
  incoming_course: string;
  photo: File | null;
  photoPreview: string | null;
}

const PRICE_PER_MEMBER = 75;
const PRICE_REMOVE = 50;
const UPI_ID = "utsavratan@ybl";

const emptyRow = (kind: Replacement["kind"] = "replace"): Replacement => ({
  kind,
  outgoing_roll: "",
  incoming_name: "",
  incoming_email: "",
  incoming_phone: "",
  incoming_roll: "",
  incoming_course: "",
  photo: null,
  photoPreview: null,
});

/** Card-based course selection, same options as registration. */
const CoursePicker = ({
  value,
  onChange,
  options,
}: {
  value: string;
  onChange: (c: string) => void;
  options: string[];
}) => {
  if (options.length === 0) {
    return (
      <Input placeholder="Course / Branch *" value={value} onChange={(e) => onChange(e.target.value)} maxLength={80} />
    );
  }
  return (
    <div className="space-y-2">
      <p className="text-[10px] font-semibold uppercase tracking-[0.2em] text-muted-foreground">
        Course / Branch <span className="text-destructive">*</span>
      </p>
      <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
        {options.map((c) => (
          <button
            key={c}
            type="button"
            onClick={() => onChange(c)}
            aria-pressed={value === c}
            className={`rounded-xl border px-3 py-3 text-xs font-semibold transition-all ${
              value === c
                ? "border-primary bg-primary/15 text-primary shadow-[0_0_18px_-6px_hsl(var(--primary))]"
                : "border-border bg-background/40 text-muted-foreground hover:border-primary/40 hover:text-foreground"
            }`}
          >
            {c}
          </button>
        ))}
      </div>
    </div>
  );
};

type Phase = "login" | "otp" | "edit" | "done";

/**
 * Dedicated team update portal. Leaders sign in with Team ID + password and a
 * one-time code emailed to the registered leader address, review their live
 * roster, then request replacements by roll number. Every outgoing participant
 * receives a private confirmation link and must accept the removal before a
 * coordinator can approve the change.
 */
const TeamUpdate = () => {
  const navigate = useNavigate();
  const [open, setOpen] = useState<boolean | null>(null);
  const [closedMessage, setClosedMessage] = useState("Team member editing is currently closed.");
  const [courseOptions, setCourseOptions] = useState<string[]>([]);

  const [phase, setPhase] = useState<Phase>("login");
  const [teamId, setTeamId] = useState("");
  const [passcode, setPasscode] = useState("");
  const [otp, setOtp] = useState("");
  const timer = useOtpTimer("team-update");
  const [maskedEmail, setMaskedEmail] = useState<string | null>(null);
  const [team, setTeam] = useState<any>(null);
  const [roster, setRoster] = useState<RosterMember[]>([]);
  const [busy, setBusy] = useState(false);

  const [rows, setRows] = useState<Replacement[]>([emptyRow()]);
  const [txn, setTxn] = useState("");
  const [proof, setProof] = useState("");
  const [consent, setConsent] = useState(false);
  const [informed, setInformed] = useState(false);
  const [done, setDone] = useState<{ amount: number; count: number; notified: number } | null>(null);

  useEffect(() => {
    supabase
      .from("site_settings")
      .select("value")
      .eq("key", "team_editor")
      .maybeSingle()
      .then(({ data }) => {
        const value = (data?.value as any) || {};
        setOpen(!!value.open);
        if (value.closed_message) setClosedMessage(value.closed_message);
      });
    supabase
      .from("courses" as any)
      .select("name")
      .eq("active", true)
      .order("display_order")
      .then(({ data }) => setCourseOptions(((data as any[]) || []).map((c) => c.name)));
  }, []);

  const paidCount = rows.filter((r) => r.kind === "replace").length;
  const removeCount = rows.length - paidCount;
  const amount = paidCount * PRICE_PER_MEMBER + removeCount * PRICE_REMOVE;
  const [newLeader, setNewLeader] = useState("");
  const lower = (v?: string | null) => (v || "").trim().toLowerCase();
  const leaderLeaving = !!team?.leader_roll && rows.some((r) => lower(r.outgoing_roll) === lower(team.leader_roll));
  const leaderChoices = [
    ...roster.filter((m) => m.member_roll && !rows.some((r) => lower(r.outgoing_roll) === lower(m.member_roll))).map((m) => ({ roll: m.member_roll!, name: m.member_name, tag: "stays" })),
    ...rows.filter((r) => r.kind === "replace" && r.incoming_roll.trim() && r.incoming_name.trim()).map((r) => ({ roll: r.incoming_roll.trim(), name: r.incoming_name.trim(), tag: "new" })),
  ];
  const upiLink = `upi://pay?pa=${UPI_ID}&pn=Aarambhathon&am=${amount}&cu=INR&tn=${encodeURIComponent(`Team change ${teamId.trim().toUpperCase()}`)}`;
  const update = (i: number, patch: Partial<Replacement>) =>
    setRows((prev) => prev.map((r, idx) => (idx === i ? { ...r, ...patch } : r)));

  /* ------------------------------ leader login ----------------------------- */

  const sendOtp = async () => {
    if (!teamId.trim() || !passcode.trim()) return toast.error("Enter your Team ID and password");
    setBusy(true);
    try {
      const { data, error } = await supabase.functions.invoke("send-email", {
        body: { type: "team_leader_otp", data: { team_id: teamId.trim().toUpperCase() } },
      });
      if (data?.code === "otp_cooldown") {
        timer.resume(data);
        setPhase("otp");
        toast.info(data.error);
        return;
      }
      if (error) throw error;
      if (data?.error) throw new Error(data.error);
      timer.start(data);
      setMaskedEmail(data?.email_masked || null);
      setOtp("");
      setPhase("otp");
      toast.success("Verification code sent to the team leader's email");
    } catch (e: any) {
      toast.error(e.message || "Could not send the code");
    } finally {
      setBusy(false);
    }
  };

  const verifyOtp = async () => {
    if (otp.trim().length !== 6) return toast.error("Enter the 6-digit code");
    setBusy(true);
    try {
      const { data, error } = await supabase.functions.invoke("send-email", {
        body: {
          type: "verify_team_leader_otp",
          data: { team_id: teamId.trim().toUpperCase(), passcode: passcode.trim(), otp: otp.trim() },
        },
      });
      if (error) throw error;
      if (data?.error) throw new Error(data.error);
      setTeam(data.team);
      setRoster((data.members || []) as RosterMember[]);
      setPhase("edit");
      toast.success(`Welcome, ${data.team?.team_name || teamId.toUpperCase()}`);
    } catch (e: any) {
      toast.error(e.message || "Could not verify the code");
    } finally {
      setBusy(false);
    }
  };

  /* ------------------------------ request submit --------------------------- */

  const submit = async () => {
    for (const [i, r] of rows.entries()) {
      if (r.kind === "remove") {
        if (!r.outgoing_roll.trim()) return toast.error(`Choose the member to remove in change ${i + 1}`);
        continue;
      }
      if (
        !r.outgoing_roll.trim() ||
        !r.incoming_name.trim() ||
        !r.incoming_email.trim() ||
        !r.incoming_phone.trim() ||
        !r.incoming_roll.trim() ||
        !r.incoming_course.trim()
      ) {
        return toast.error(`Complete every field for replacement ${i + 1}`);
      }
    }
    const rolls = rows.map((r) => r.outgoing_roll.trim().toLowerCase());
    if (new Set(rolls).size !== rolls.length) return toast.error("The same member is selected twice");
    if (!consent || !informed) return toast.error("Accept both replacement conditions to continue");
    if (leaderLeaving && !leaderChoices.some((c) => lower(c.roll) === lower(newLeader))) return toast.error("Choose who becomes the new team leader");
    if (amount > 0 && txn.trim().length < 4) return toast.error("Enter the payment transaction ID");

    setBusy(true);
    try {
      const changes: any[] = [];
      for (const r of rows) {
        if (r.kind === "remove") {
          changes.push({
            kind: "remove",
            outgoing_roll: r.outgoing_roll.trim(),
            new_leader_roll: leaderLeaving ? newLeader : undefined,
            outgoing: roster.find((m) => (m.member_roll || "").toLowerCase() === r.outgoing_roll.trim().toLowerCase())?.member_name || r.outgoing_roll.trim(),
          });
          continue;
        }
        let photoUrl: string | null = null;
        if (r.photo) {
          try {
            photoUrl = await uploadToStorage(r.photo, `profile-pics/${teamId.trim().toUpperCase()}`);
          } catch {
            photoUrl = null;
          }
        }
        changes.push({
          kind: "replace",
          new_leader_roll: leaderLeaving ? newLeader : undefined,
          outgoing_roll: r.outgoing_roll.trim(),
          outgoing:
            roster.find((m) => (m.member_roll || "").toLowerCase() === r.outgoing_roll.trim().toLowerCase())
              ?.member_name || r.outgoing_roll.trim(),
          incoming_name: r.incoming_name.trim(),
          incoming_email: r.incoming_email.trim(),
          incoming_phone: r.incoming_phone.trim(),
          incoming_roll: r.incoming_roll.trim(),
          incoming_course: r.incoming_course.trim(),
          incoming_photo_url: photoUrl,
        });
      }

      const { data, error } = await supabase.rpc(
        "submit_member_change_request" as any,
        {
          p_team_id: teamId.trim().toUpperCase(),
          p_passcode: passcode.trim(),
          p_changes: changes as any,
          p_transaction_id: txn.trim(),
          p_consent: true,
          p_proof_note: proof.trim() || null,
        } as any,
      );
      if (error) throw error;
      const res = data as any;
      if (!res?.success) return toast.error(res?.error || "Could not submit request");

      // Ask each outgoing participant to confirm they are leaving (sent server-side).
      let notified = 0;
      let missing: string[] = [];
      try {
        const m = await sendMemberConfirmations({ team_id: teamId.trim().toUpperCase(), passcode: passcode.trim(), request_id: res.request_id });
        notified = m.sent;
        missing = m.failed;
        if (m.reasons.length) toast.warning(m.reasons.join('; '));
      } catch (err: any) {
        toast.error(`Request saved, but the confirmation emails were not sent: ${err?.message}. The coordinator can resend them.`);
      }
      if (missing.length) toast.warning(`No email could be sent to: ${missing.join(", ")}`);

      setDone({ amount: res.amount_due, count: res.member_count, notified });
      setPhase("done");
      toast.success(`Request saved — confirmation emails accepted for ${notified} member(s)`);
    } catch (e: any) {
      toast.error(e.message || "Could not submit request");
    } finally {
      setBusy(false);
    }
  };

  /* --------------------------------- render -------------------------------- */

  return (
    <div className="min-h-screen bg-background">
      <div className="container mx-auto max-w-3xl px-4 py-10">
        <Button variant="ghost" className="mb-6" onClick={() => navigate("/")}>
          <ArrowLeft className="mr-2 h-4 w-4" /> Back to home
        </Button>

        <motion.div initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }}>
          <Card className="border-primary/20 bg-card/40 backdrop-blur-sm">
            <CardHeader>
              <div className="flex items-center gap-3">
                <span className="rounded-lg bg-primary/10 p-2 text-primary">
                  <UserCog className="h-5 w-5" />
                </span>
                <div>
                  <CardTitle className="text-2xl">Team Member Update</CardTitle>
                  <CardDescription>
                    Replace or remove team members — ₹{PRICE_PER_MEMBER} per replacement, ₹{PRICE_REMOVE} per removal
                  </CardDescription>
                </div>
              </div>
            </CardHeader>

            <CardContent className="space-y-6">
              {open === false ? (
                <p className="py-10 text-center text-muted-foreground">{closedMessage}</p>
              ) : (
                <AnimatePresence mode="wait">
                  {phase === "login" && (
                    <motion.div
                      key="login"
                      initial={{ opacity: 0, x: 16 }}
                      animate={{ opacity: 1, x: 0 }}
                      exit={{ opacity: 0, x: -16 }}
                      className="space-y-5"
                    >
                      <div className="space-y-2 rounded-lg border border-destructive/30 bg-destructive/5 p-4 text-sm">
                        <p className="font-semibold text-destructive">Conditions for replacing a member</p>
                        <ul className="list-disc space-y-1 pl-5 text-muted-foreground">
                          <li>
                            Each outgoing participant receives an email and must personally confirm that they agree to
                            leave.
                          </li>
                          <li>You must hold valid written proof of their agreement and produce it on request.</li>
                          <li>
                            Replacements are final. Entry passes, certificates and attendance of the outgoing member are
                            cancelled.
                          </li>
                          <li>₹{PRICE_PER_MEMBER} per replaced member and ₹{PRICE_REMOVE} per removed member, non-refundable. The leader can also be changed.</li>
                          <li>A roll number can belong to only one participant across the whole event.</li>
                        </ul>
                      </div>

                      <div className="grid gap-4 sm:grid-cols-2">
                        <div className="space-y-2">
                          <Label>Team ID</Label>
                          <Input
                            value={teamId}
                            onChange={(e) => setTeamId(e.target.value)}
                            placeholder="AARAMBH..."
                            maxLength={32}
                          />
                        </div>
                        <div className="space-y-2">
                          <Label>Team Password</Label>
                          <Input
                            type="password"
                            value={passcode}
                            onChange={(e) => setPasscode(e.target.value)}
                            maxLength={64}
                          />
                        </div>
                      </div>

                      <Button className="w-full" size="lg" onClick={sendOtp} disabled={busy}>
                        <KeyRound className="mr-2 h-4 w-4" />
                        {busy ? "Sending code…" : "Send verification code to team leader"}
                      </Button>
                    </motion.div>
                  )}

                  {phase === "otp" && (
                    <motion.div
                      key="otp"
                      initial={{ opacity: 0, x: 16 }}
                      animate={{ opacity: 1, x: 0 }}
                      exit={{ opacity: 0, x: -16 }}
                      className="space-y-5"
                    >
                      <p className="text-sm text-muted-foreground">
                        A 6-digit code was sent to the team leader
                        {maskedEmail ? (
                          <>
                            {" "}
                            at <span className="font-medium text-primary">{maskedEmail}</span>
                          </>
                        ) : (
                          "'s email"
                        )}
                        . It is valid for 1 minute.
                      </p>
                      <Input
                        value={otp}
                        onChange={(e) => setOtp(e.target.value.replace(/\D/g, "").slice(0, 6))}
                        placeholder="000000"
                        inputMode="numeric"
                        className="text-center text-2xl tracking-[0.6em]"
                      />
                      <div className="flex gap-2">
                        <Button className="flex-1" onClick={verifyOtp} disabled={busy || otp.length !== 6}>
                          <ShieldCheck className="mr-2 h-4 w-4" /> {busy ? "Verifying…" : "Verify & continue"}
                        </Button>
                      </div>
                      <OtpCountdown
                        validFor={timer.validFor}
                        resendIn={timer.resendIn}
                        busy={busy}
                        onResend={sendOtp}
                      />
                      <Button variant="ghost" size="sm" onClick={() => setPhase("login")}>
                        Change Team ID
                      </Button>
                    </motion.div>
                  )}

                  {phase === "edit" && (
                    <motion.div
                      key="edit"
                      initial={{ opacity: 0, x: 16 }}
                      animate={{ opacity: 1, x: 0 }}
                      exit={{ opacity: 0, x: -16 }}
                      className="space-y-6"
                    >
                      <div className="rounded-xl border border-primary/25 bg-primary/5 p-4">
                        <p className="text-sm font-semibold">
                          {team?.team_name}{" "}
                          <span className="font-mono text-xs text-muted-foreground">• {team?.team_id}</span>
                        </p>
                        <p className="text-xs text-muted-foreground">
                          Leader: {team?.team_leader} • {team?.leader_email}
                        </p>
                      </div>

                      <div>
                        <p className="mb-2 text-xs font-semibold uppercase tracking-[0.2em] text-muted-foreground">
                          Current members
                        </p>
                        <div className="grid gap-3 sm:grid-cols-2">
                          {roster.map((m) => (
                            <div
                              key={m.member_id}
                              className="flex items-center gap-3 rounded-xl border border-border/60 bg-background/40 p-3"
                            >
                              <div className="h-10 w-10 shrink-0 overflow-hidden rounded-full border border-primary/30 bg-muted">
                                {m.member_photo_url ? (
                                  <ResilientImage
                                    src={m.member_photo_url}
                                    alt={m.member_name}
                                    className="h-full w-full object-cover"
                                  />
                                ) : (
                                  <span className="flex h-full w-full items-center justify-center text-xs font-bold text-primary">
                                    {m.member_name?.[0]}
                                  </span>
                                )}
                              </div>
                              <div className="min-w-0">
                                <p className="truncate text-sm font-medium">{m.member_name}</p>
                                <p className="truncate text-xs text-muted-foreground">
                                  {m.member_roll || "No roll on record"} •{" "}
                                  <span className="font-mono">{m.member_id}</span>
                                </p>
                              </div>
                            </div>
                          ))}
                          {roster.length === 0 && (
                            <p className="text-sm text-muted-foreground">No member records found for this team.</p>
                          )}
                        </div>
                      </div>

                      <div className="space-y-4">
                        {rows.map((r, i) => (
                          <div key={i} className="space-y-3 rounded-lg border border-border/60 p-4">
                            <div className="flex items-center justify-between">
                              <div className="flex items-center gap-2">
                                <Badge variant="outline">Change {i + 1}</Badge>
                                <div className="flex rounded-lg border border-border p-0.5 text-xs">
                                  {(["replace", "remove"] as const).map((k) => (
                                    <button key={k} type="button" onClick={() => update(i, { kind: k })} aria-pressed={r.kind === k}
                                      className={`rounded-md px-2.5 py-1 font-semibold transition-colors ${r.kind === k ? (k === "remove" ? "bg-destructive/15 text-destructive" : "bg-primary/15 text-primary") : "text-muted-foreground"}`}>
                                      {k === "replace" ? `Replace (₹${PRICE_PER_MEMBER})` : `Remove (₹${PRICE_REMOVE})`}
                                    </button>
                                  ))}
                                </div>
                              </div>
                              {rows.length > 1 && (
                                <Button
                                  variant="ghost"
                                  size="sm"
                                  onClick={() => setRows(rows.filter((_, x) => x !== i))}
                                >
                                  <Trash2 className="h-4 w-4" />
                                </Button>
                              )}
                            </div>

                            <div className="space-y-2">
                              <Label>
                                Member being removed <span className="text-destructive">*</span>
                              </Label>
                              {roster.some((m) => m.member_roll) ? (
                                <div className="grid gap-2 sm:grid-cols-2">
                                  {roster
                                    .filter((m) => m.member_roll)
                                    .map((m) => {
                                      const active =
                                        r.outgoing_roll.toLowerCase() === (m.member_roll || "").toLowerCase();
                                      return (
                                        <button
                                          key={m.member_id}
                                          type="button"
                                          onClick={() => update(i, { outgoing_roll: m.member_roll || "" })}
                                          aria-pressed={active}
                                          className={`rounded-xl border px-3 py-2.5 text-left text-xs font-semibold transition-all ${
                                            active
                                              ? "border-destructive bg-destructive/10 text-destructive"
                                              : "border-border bg-background/40 text-muted-foreground hover:border-destructive/40"
                                          }`}
                                        >
                                          <span className="block truncate">{m.member_name}</span>
                                          <span className="block truncate font-normal opacity-70">{m.member_roll}</span>
                                        </button>
                                      );
                                    })}
                                </div>
                              ) : (
                                <Input
                                  value={r.outgoing_roll}
                                  onChange={(e) => update(i, { outgoing_roll: e.target.value })}
                                  placeholder="Registered roll number"
                                  maxLength={40}
                                />
                              )}
                            </div>

                            {r.kind === "remove" ? (
                              <p className="rounded-lg border border-destructive/30 bg-destructive/5 p-3 text-xs text-muted-foreground">
                                This member will be removed without a replacement (₹50) once they confirm by email and the coordinator approves.
                              </p>
                            ) : (<>
                            <div className="flex justify-center">
                              <label className="group relative cursor-pointer">
                                <div className="flex h-24 w-24 items-center justify-center overflow-hidden rounded-full border-2 border-dashed border-muted-foreground/40 bg-card/80 transition-colors group-hover:border-primary/60">
                                  {r.photoPreview ? (
                                    <img src={r.photoPreview} alt="New member" className="h-full w-full object-cover" />
                                  ) : (
                                    <Camera className="h-8 w-8 text-muted-foreground/40" />
                                  )}
                                </div>
                                <input
                                  type="file"
                                  accept="image/*"
                                  className="hidden"
                                  onChange={(e) => {
                                    const file = e.target.files?.[0];
                                    if (file) update(i, { photo: file, photoPreview: URL.createObjectURL(file) });
                                  }}
                                />
                              </label>
                            </div>

                            <div className="grid gap-3 sm:grid-cols-2">
                              <Input
                                value={r.incoming_name}
                                onChange={(e) => update(i, { incoming_name: e.target.value })}
                                placeholder="New member name *"
                                maxLength={100}
                              />
                              <Input
                                value={r.incoming_email}
                                onChange={(e) => update(i, { incoming_email: e.target.value })}
                                placeholder="New member email *"
                                maxLength={255}
                              />
                              <Input
                                value={r.incoming_phone}
                                onChange={(e) => update(i, { incoming_phone: e.target.value })}
                                placeholder="Phone *"
                                maxLength={20}
                              />
                              <Input
                                value={r.incoming_roll}
                                onChange={(e) => update(i, { incoming_roll: e.target.value })}
                                placeholder="Roll number *"
                                maxLength={40}
                              />
                            </div>

                            <CoursePicker
                              value={r.incoming_course}
                              onChange={(c) => update(i, { incoming_course: c })}
                              options={courseOptions}
                            />
                            </>)}
                          </div>
                        ))}
                        <Button variant="outline" size="sm" onClick={() => setRows([...rows, emptyRow()])}>
                          <Plus className="mr-2 h-4 w-4" /> Add a replacement
                        </Button>
                        <Button variant="outline" size="sm" className="ml-2" onClick={() => setRows([...rows, emptyRow("remove")])}>
                          <Trash2 className="mr-2 h-4 w-4" /> Remove a member
                        </Button>
                      </div>

                      {leaderLeaving && (
                        <div className="space-y-2 rounded-lg border border-primary/40 bg-primary/5 p-4">
                          <Label>New team leader <span className="text-destructive">*</span></Label>
                          <p className="text-xs text-muted-foreground">The current leader is leaving. Pick who leads the team — they will receive all leader emails from now on.</p>
                          <div className="grid gap-2 sm:grid-cols-2">
                            {leaderChoices.map((c) => (
                              <button key={c.roll} type="button" onClick={() => setNewLeader(c.roll)} aria-pressed={lower(newLeader) === lower(c.roll)}
                                className={`rounded-xl border px-3 py-2.5 text-left text-xs font-semibold transition-all ${lower(newLeader) === lower(c.roll) ? "border-primary bg-primary/15 text-primary" : "border-border bg-background/40 text-muted-foreground hover:border-primary/40"}`}>
                                <span className="block truncate">{c.name}</span>
                                <span className="block truncate font-normal opacity-70">{c.roll} · {c.tag === "new" ? "new member" : "current member"}</span>
                              </button>
                            ))}
                            {leaderChoices.length === 0 && <p className="text-xs text-destructive">Fill in the new member's name and roll first.</p>}
                          </div>
                        </div>
                      )}

                      <div className="flex items-center justify-between rounded-lg border border-primary/30 bg-primary/5 p-4">
                        <span className="text-sm text-muted-foreground">
                          {paidCount} replacement{paidCount === 1 ? "" : "s"} × ₹{PRICE_PER_MEMBER}
                          {removeCount > 0 && ` + ${removeCount} removal${removeCount === 1 ? "" : "s"} × ₹${PRICE_REMOVE}`}
                        </span>
                        <span className="flex items-center text-2xl font-bold text-primary">
                          <IndianRupee className="h-5 w-5" />
                          {amount}
                        </span>
                      </div>

                      {amount > 0 && (
                        <div className="flex flex-col items-center gap-3 rounded-xl border border-primary/30 bg-card/60 p-4 text-center">
                          <a href={upiLink} className="w-full rounded-lg bg-primary px-4 py-2.5 text-sm font-semibold text-primary-foreground">
                            Pay ₹{amount} via UPI app
                          </a>
                          <span className="text-xs text-muted-foreground">or scan this QR code</span>
                          <div className="rounded-xl bg-foreground p-3">
                            <img
                              src={`https://api.qrserver.com/v1/create-qr-code/?size=220x220&data=${encodeURIComponent(upiLink)}`}
                              alt={`UPI QR code to pay ₹${amount}`}
                              width={200}
                              height={200}
                              className="h-48 w-48"
                            />
                          </div>
                          <p className="font-mono text-sm text-primary">{UPI_ID}</p>
                        </div>
                      )}

                      <div className="grid gap-4 sm:grid-cols-2">
                        <div className="space-y-2">
                          <Label>Payment transaction ID {amount === 0 && <span className="text-muted-foreground">(not needed)</span>}</Label>
                          <Input
                            value={txn}
                            onChange={(e) => setTxn(e.target.value)}
                            placeholder="UPI / bank reference"
                            maxLength={64}
                          />
                        </div>
                        <div className="space-y-2">
                          <Label>Proof reference (optional)</Label>
                          <Input
                            value={proof}
                            onChange={(e) => setProof(e.target.value)}
                            placeholder="Where the written consent is held"
                            maxLength={200}
                          />
                        </div>
                      </div>

                      <div className="space-y-3">
                        <label className="flex items-start gap-3 text-sm">
                          <Checkbox checked={informed} onCheckedChange={(v) => setInformed(!!v)} />
                          <span className="text-muted-foreground">
                            I have informed each outgoing participant that they will no longer be part of this team or
                            the event.
                          </span>
                        </label>
                        <label className="flex items-start gap-3 text-sm">
                          <Checkbox checked={consent} onCheckedChange={(v) => setConsent(!!v)} />
                          <span className="text-muted-foreground">
                            I hold valid written proof of their agreement and accept that this change is final and the
                            fee is non-refundable.
                          </span>
                        </label>
                      </div>

                      <Button className="w-full" size="lg" onClick={submit} disabled={busy}>
                        <Lock className="mr-2 h-4 w-4" />
                        {busy ? "Submitting…" : amount > 0 ? `Submit request • ₹${amount}` : "Submit request"}
                      </Button>
                    </motion.div>
                  )}

                  {phase === "done" && done && (
                    <motion.div
                      key="done"
                      initial={{ opacity: 0 }}
                      animate={{ opacity: 1 }}
                      className="space-y-3 py-6 text-center"
                    >
                      <ShieldCheck className="mx-auto h-12 w-12 text-primary" />
                      <p className="text-lg font-semibold">Request received</p>
                      <p className="text-sm text-muted-foreground">
                        {done.count} replacement{done.count > 1 ? "s" : ""} • ₹{done.amount} recorded against your
                        transaction ID.
                      </p>
                      <p className="flex items-center justify-center gap-2 text-sm text-muted-foreground">
                        <MailCheck className="h-4 w-4 text-primary" />
                        {done.notified} outgoing member{done.notified === 1 ? "" : "s"} asked to confirm their removal.
                      </p>
                      <p className="text-sm text-muted-foreground">
                        Once every member confirms, the coordinator verifies your payment and applies the change.
                      </p>
                    </motion.div>
                  )}
                </AnimatePresence>
              )}
            </CardContent>
          </Card>
        </motion.div>
      </div>
    </div>
  );
};

export default TeamUpdate;
