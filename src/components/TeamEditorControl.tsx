import { useEffect, useState } from "react";
import { sendMemberConfirmations, sendMemberReview } from "@/lib/member-change-mail";
import { supabase } from "@/integrations/supabase/client";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Switch } from "@/components/ui/switch";
import { Badge } from "@/components/ui/badge";
import { Textarea } from "@/components/ui/textarea";
import { toast } from "sonner";
import { UserCog, Check, X, Mail, RefreshCw } from "lucide-react";

interface Confirmation {
  id: string;
  outgoing_name: string;
  outgoing_roll: string;
  outgoing_email: string | null;
  incoming_name: string;
  kind?: "replace" | "remove";
  status: string;
  note: string | null;
  responded_at: string | null;
}

interface RequestRow {
  id: string;
  team_id: string;
  team_name: string | null;
  leader_email: string;
  changes: any;
  member_count: number;
  amount_due: number;
  transaction_id: string | null;
  proof_note: string | null;
  status: string;
  review_note: string | null;
  created_at: string;
  confirmations?: Confirmation[];
}

/** Coordinator control: show/hide the public team editor and review requests. */
const TeamEditorControl = () => {
  const [open, setOpen] = useState(false);
  const [rows, setRows] = useState<RequestRow[]>([]);
  const [notes, setNotes] = useState<Record<string, string>>({});
  const [verified, setVerified] = useState<Record<string, boolean>>({});
  const [busy, setBusy] = useState(false);
  const [resending, setResending] = useState<Record<string, boolean>>({});
  const [overrideReason, setOverrideReason] = useState<Record<string, string>>({});
  const [showOverride, setShowOverride] = useState<Record<string, boolean>>({});

  useEffect(() => {
    load();
  }, []);

  const load = async () => {
    const [{ data: setting }, { data: admin }] = await Promise.all([
      supabase.from("site_settings").select("value").eq("key", "team_editor").maybeSingle(),
      supabase.rpc("member_change_requests_admin" as any),
    ]);
    setOpen(!!(setting?.value as any)?.open);
    const res = admin as any;
    if (res?.success) {
      setRows((res.requests || []) as RequestRow[]);
    } else {
      // Fallback for staff without the admin role: plain table read via RLS.
      const { data: reqs } = await supabase
        .from("team_member_change_requests" as any)
        .select("*")
        .order("created_at", { ascending: false });
      setRows(((reqs as any[]) || []) as RequestRow[]);
    }
  };

  /** A request can only be applied once every outgoing member accepted by email. */
  const allConfirmed = (r: RequestRow) =>
    !(r.confirmations || []).length || (r.confirmations || []).every((c) => c.status === "confirmed");

  const resendAll = async (row: RequestRow) => {
    setResending((prev) => ({ ...prev, [row.id]: true }));
    try {
      const d = await sendMemberConfirmations({ request_id: row.id });
      toast.success(`Sent to ${d.sent} member(s)`);
      if (d.reasons.length) toast.warning(d.reasons.join('; '));
      await load();
    } catch(e) { toast.error(e instanceof Error ? e.message : 'Could not send confirmations'); }
    finally { setResending(prev => ({ ...prev, [row.id]: false })); }
  };

  /** Apply without waiting for email confirmation — admin only, reason is recorded in the audit log. */
  const override = async (row: RequestRow) => {
    const reason = (overrideReason[row.id] || "").trim();
    if (reason.length < 5) return toast.error("Write a short reason for skipping email confirmation");
    if (row.amount_due > 0 && !verified[row.id]) return toast.error("Verify the payment transaction ID first");
    if (!confirm(`Apply these changes to ${row.team_id} without the members' email confirmation?`)) return;
    setBusy(true);
    const { data, error } = await supabase.rpc("override_member_change_request" as any, {
      _id: row.id, _reason: reason, _txn_verified: !!verified[row.id],
    } as any);
    setBusy(false);
    const d = data as any;
    if (error || !d?.success) return toast.error(d?.error || error?.message || "Could not apply");
    toast.success(`Applied without email confirmation • ${d.applied || 0} member(s) updated`);
    try { await sendMemberReview(row.id); } catch(e) { toast.warning(`Changes saved, but leader notification failed: ${e instanceof Error ? e.message : 'Please retry'}`); }
    load();
  };

  const resendConfirmation = async (confirmation: Confirmation) => {
    if (!confirmation.outgoing_email) {
      return toast.error("No email address is recorded for this member");
    }
    setResending((prev) => ({ ...prev, [confirmation.id]: true }));
    try {
      const request = rows.find(row => row.confirmations?.some(c => c.id === confirmation.id));
      if (!request) throw new Error('Reload the request before resending.');
      await sendMemberConfirmations({ request_id: request.id }, confirmation.id);
      toast.success(`Confirmation email resent to ${confirmation.outgoing_email}`);
      await load();
    } catch (error: any) {
      toast.error(error?.message || "Could not resend confirmation email");
    } finally {
      setResending((prev) => ({ ...prev, [confirmation.id]: false }));
    }
  };

  const toggle = async (next: boolean) => {
    setBusy(true);
    const { data, error } = await supabase.rpc("set_team_editor_open" as any, { _open: next } as any);
    setBusy(false);
    if (error || !(data as any)?.success) return toast.error(error?.message || "Could not update");
    setOpen(next);
    toast.success(next ? "Team editor is live on the website" : "Team editor hidden");
  };

  /**
   * Approving applies the replacements to the team roster and member credentials
   * server-side (only after the payment transaction ID is verified), then emails
   * the team leader. Rejecting changes nothing on the team.
   */
  const review = async (row: RequestRow, approve: boolean) => {
    if (approve && row.amount_due > 0 && !verified[row.id]) {
      return toast.error("Verify the payment transaction ID before approving");
    }
    setBusy(true);
    const { data, error } = await supabase.rpc(
      "review_member_change_request" as any,
      {
        _id: row.id,
        _approve: approve,
        _note: notes[row.id] || null,
        _txn_verified: !!verified[row.id],
      } as any,
    );
    setBusy(false);
    if (error || (data as any)?.success === false) {
      return toast.error((data as any)?.error || error?.message || "Could not review request");
    }

    const result = data as any;
    try { await sendMemberReview(row.id); }
    catch(e) { toast.warning(`Request reviewed, but leader notification failed: ${e instanceof Error ? e.message : 'Please retry'}`); }

    toast.success(approve ? `Approved • ${result?.applied || 0} member(s) updated` : "Request rejected");
    load();
  };

  return (
    <Card>
      <CardHeader>
        <div className="flex items-start justify-between gap-4">
          <div className="flex items-center gap-3">
            <span className="p-2 rounded-lg bg-primary/10 text-primary">
              <UserCog className="w-5 h-5" />
            </span>
            <div>
              <CardTitle>Team Member Editor</CardTitle>
              <CardDescription>
                Let team leaders request paid member replacements (₹75 per replacement, ₹50 per removal)
              </CardDescription>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <Badge variant={open ? "default" : "outline"}>{open ? "Visible" : "Hidden"}</Badge>
            <Switch checked={open} disabled={busy} onCheckedChange={toggle} />
          </div>
        </div>
      </CardHeader>
      <CardContent className="space-y-4">
        {rows.length === 0 && <p className="text-sm text-muted-foreground">No change requests yet.</p>}
        {rows.map((r) => (
          <div key={r.id} className="rounded-lg border p-4 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <p className="font-semibold">
                  {r.team_name || r.team_id} <span className="text-muted-foreground font-normal">• {r.team_id}</span>
                </p>
                <p className="text-xs text-muted-foreground">
                  {r.leader_email} • {r.member_count} replacement(s) • ₹{r.amount_due} • Txn {r.transaction_id || "—"}
                </p>
              </div>
              <Badge variant={r.status === "pending" ? "outline" : r.status === "approved" ? "default" : "destructive"}>
                {r.status}
              </Badge>
            </div>

            <div className="text-sm space-y-1">
              {(Array.isArray(r.changes) ? r.changes : []).map((c: any, i: number) => (
                <p key={i} className="text-muted-foreground">
                  <span className="line-through">{c.outgoing}</span> →{" "}
                  {c.kind === "remove" ? (
                    <span className="font-medium text-destructive">removed</span>
                  ) : (
                    <span className="text-foreground font-medium">{c.incoming_name}</span>
                  )}
                  {c.incoming_roll ? ` • ${c.incoming_roll}` : ""}
                  {c.incoming_course ? ` • ${c.incoming_course}` : ""}
                  {c.incoming_email ? ` • ${c.incoming_email}` : ""}
                </p>
              ))}
              {r.proof_note && <p className="text-xs text-muted-foreground">Proof: {r.proof_note}</p>}
            </div>

            {!!(r.confirmations || []).length && (
              <div className="rounded-lg bg-muted/40 p-3 space-y-1.5">
                <p className="text-xs font-semibold text-muted-foreground">Outgoing member confirmations</p>
                {(r.confirmations || []).map((c) => (
                  <div key={c.id} className="flex flex-wrap items-center justify-between gap-2 text-xs">
                    <span className="text-muted-foreground">
                      <span className="text-foreground font-medium">{c.outgoing_name}</span>
                      {c.outgoing_roll ? ` • ${c.outgoing_roll}` : ""}
                      {c.outgoing_email ? ` • ${c.outgoing_email}` : " • No email on record"}
                      {c.note ? ` • “${c.note}”` : ""}
                    </span>
                    <div className="flex items-center gap-2">
                      <Badge
                        variant={
                          c.status === "confirmed" ? "default" : c.status === "refused" ? "destructive" : "outline"
                        }
                      >
                        {c.status === "pending" ? "awaiting member" : c.status}
                      </Badge>
                      {c.status === "pending" && (
                        <Button
                          type="button"
                          size="sm"
                          variant="outline"
                          className="h-7 px-2 text-xs"
                          disabled={!!resending[c.id] || !c.outgoing_email}
                          onClick={() => resendConfirmation(c)}
                          title={c.outgoing_email ? `Resend to ${c.outgoing_email}` : "No email address on record"}
                        >
                          {resending[c.id] ? (
                            <RefreshCw className="mr-1 h-3 w-3 animate-spin" />
                          ) : (
                            <Mail className="mr-1 h-3 w-3" />
                          )}
                          Resend email
                        </Button>
                      )}
                    </div>
                  </div>
                ))}
                {!allConfirmed(r) && r.status === "pending" && (
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <p className="text-[11px] text-destructive">
                      Every outgoing member must confirm by email — or use "Apply without confirmation" below.
                    </p>
                    <Button size="sm" variant="outline" className="h-7 px-2 text-xs" disabled={!!resending[r.id]} onClick={() => resendAll(r)}>
                      {resending[r.id] ? <RefreshCw className="mr-1 h-3 w-3 animate-spin" /> : <Mail className="mr-1 h-3 w-3" />}
                      Email all waiting members
                    </Button>
                  </div>
                )}
              </div>
            )}

            {r.status === "pending" && (
              <div className="space-y-2">
                <Textarea
                  placeholder="Review note (optional)"
                  value={notes[r.id] || ""}
                  onChange={(e) => setNotes({ ...notes, [r.id]: e.target.value })}
                  maxLength={500}
                />
                <label className="flex items-center gap-2 text-xs text-muted-foreground">
                  <input
                    type="checkbox"
                    className="accent-primary"
                    checked={!!verified[r.id]}
                    onChange={(e) => setVerified({ ...verified, [r.id]: e.target.checked })}
                  />
                  I verified payment transaction{" "}
                  <span className="font-mono text-foreground">{r.transaction_id || "—"}</span> of ₹{r.amount_due}
                </label>
                <div className="flex gap-2">
                  <Button
                    size="sm"
                    disabled={busy || (r.amount_due > 0 && !verified[r.id]) || !allConfirmed(r)}
                    onClick={() => review(r, true)}
                  >
                    <Check className="w-4 h-4 mr-1" /> Approve & apply
                  </Button>
                  <Button size="sm" variant="outline" disabled={busy} onClick={() => review(r, false)}>
                    <X className="w-4 h-4 mr-1" /> Reject
                  </Button>
                  {!allConfirmed(r) && (
                    <Button size="sm" variant="secondary" disabled={busy} onClick={() => setShowOverride({ ...showOverride, [r.id]: !showOverride[r.id] })}>
                      Apply without confirmation
                    </Button>
                  )}
                </div>
                {showOverride[r.id] && !allConfirmed(r) && (
                  <div className="space-y-2 rounded-lg border border-destructive/40 p-3">
                    <p className="text-xs text-muted-foreground">
                      This applies the change now, skipping the members' email replies. Your name and reason are saved in the audit log.
                    </p>
                    <Textarea
                      placeholder="Reason (e.g. member confirmed in person at the desk)"
                      value={overrideReason[r.id] || ""}
                      onChange={(e) => setOverrideReason({ ...overrideReason, [r.id]: e.target.value })}
                      maxLength={300}
                    />
                    <Button size="sm" variant="destructive" disabled={busy} onClick={() => override(r)}>
                      <Check className="w-4 h-4 mr-1" /> Confirm override & apply
                    </Button>
                  </div>
                )}
              </div>
            )}

            {r.review_note && <p className="text-xs text-muted-foreground">Note: {r.review_note}</p>}
          </div>
        ))}
      </CardContent>
    </Card>
  );
};

export default TeamEditorControl;
