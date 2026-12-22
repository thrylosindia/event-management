import { confirmDialog, promptDialog } from "@/lib/dialogs";
import { useEffect, useMemo, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { toast } from "sonner";
import { CheckCircle2, XCircle, Loader2, Search, ExternalLink, Wallet, RefreshCw } from "lucide-react";

type T = {
  team_id: string;
  team_name: string;
  team_leader: string;
  leader_email: string | null;
  payment_transaction_id: string | null;
  payment_status: string;
  payment_note: string | null;
  receipt_token: string | null;
  created_at: string;
  payment_reviewed_by: string | null;
};

const PaymentVerification = () => {
  const [teams, setTeams] = useState<T[]>([]);
  const [loading, setLoading] = useState(true);
  const [tab, setTab] = useState<"pending" | "approved" | "rejected">("pending");
  const [q, setQ] = useState("");
  const [busyId, setBusyId] = useState<string | null>(null);

  const load = async () => {
    setLoading(true);
    const { data, error } = await supabase
      .from("teams")
      .select(
        "team_id, team_name, team_leader, leader_email, payment_transaction_id, payment_status, payment_note, receipt_token, created_at, payment_reviewed_by" as any,
      )
      .order("created_at", { ascending: false });
    if (error) toast.error(error.message);
    setTeams((data || []) as any);
    setLoading(false);
  };
  useEffect(() => {
    load();
  }, []);

  const dupTxn = useMemo(() => {
    const c = new Map<string, number>();
    teams.forEach((t) => {
      const k = (t.payment_transaction_id || "").trim().toLowerCase();
      if (k) c.set(k, (c.get(k) || 0) + 1);
    });
    return c;
  }, [teams]);

  const counts = { pending: 0, approved: 0, rejected: 0 } as Record<string, number>;
  teams.forEach((t) => (counts[t.payment_status] = (counts[t.payment_status] || 0) + 1));
  const list = teams.filter(
    (t) =>
      t.payment_status === tab &&
      (!q ||
        `${t.team_id} ${t.team_name} ${t.payment_transaction_id} ${t.team_leader}`
          .toLowerCase()
          .includes(q.toLowerCase())),
  );

  const review = async (t: T, approve: boolean) => {
    let note: string | null = null;
    if (!approve) {
      note = await promptDialog("Reason (optional, included in the email):", "");
      if (note === null) return;
    } else if (
      !(await confirmDialog(
        `Approve payment for ${t.team_name} (${t.team_id})? A confirmation email with the receipt will be sent.`,
      ))
    )
      return;
    setBusyId(t.team_id);
    const { data, error } = await supabase.functions.invoke("send-email", {
      body: { type: "payment_review", data: { team_id: t.team_id, approve, note } },
    });
    setBusyId(null);
    if (error || data?.error) return toast.error(data?.error || error?.message || "Failed");
    toast.success(
      `${approve ? "Approved" : "Rejected"}${data.emailed ? " — email sent" : t.leader_email ? ` — email failed: ${data.emailError}` : " — no leader email on file"}`,
    );
    load();
  };

  const notifyMembers = async (t: T) => {
    if (!(await confirmDialog(`Send the confirmation email to the other members of ${t.team_name}? The leader already received it.`))) return;
    setBusyId(t.team_id);
    const { data, error } = await supabase.functions.invoke("send-email", {
      body: { type: "payment_review", data: { team_id: t.team_id, approve: true, members_only: true } },
    });
    setBusyId(null);
    if (error || data?.error) return toast.error(data?.error || error?.message || "Failed");
    toast.success(data.sent ? `Sent to ${data.sent} member(s)${data.failed ? `, ${data.failed} failed` : ""}` : "No other member emails on file");
  };

  return (
    <Card className="coordinator-card p-6 space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-2xl font-bold flex items-center gap-2">
            <Wallet className="h-6 w-6 text-primary" />
            Payment Verification (₹500 / team)
          </h2>
          <p className="text-sm text-muted-foreground">
            Approve to email the registration confirmation and receipt link to the team leader. Use “Send to members” to also email other members. Reject to email a "payment not confirmed"
            notice.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <span className="rounded-full bg-accent/15 px-3 py-1 text-sm font-semibold text-accent">
            {counts.pending || 0} waiting
          </span>
          <Button
            size="sm"
            disabled={!counts.pending}
            onClick={() => {
              const n = [...teams]
                .filter((t) => t.payment_status === "pending")
                .sort((a, b) => +new Date(a.created_at) - +new Date(b.created_at))[0];
              if (!n) return;
              setTab("pending");
              setQ("");
              setTimeout(() => {
                const el = document.getElementById(`pay-${n.team_id}`);
                el?.scrollIntoView({ behavior: "smooth", block: "center" });
                el?.classList.add("ring-2", "ring-primary");
                setTimeout(() => el?.classList.remove("ring-2", "ring-primary"), 2500);
              }, 60);
            }}
          >
            Next pending
          </Button>
          <Button variant="outline" size="sm" onClick={load}>
            <RefreshCw className="mr-2 h-4 w-4" />
            Refresh
          </Button>
        </div>
      </div>
      <div className="flex flex-wrap gap-2">
        {(["pending", "approved", "rejected"] as const).map((k) => (
          <Button
            key={k}
            size="sm"
            variant={tab === k ? "default" : "outline"}
            onClick={() => setTab(k)}
            className="capitalize"
          >
            {k} ({counts[k] || 0})
          </Button>
        ))}
        <div className="relative ml-auto min-w-[220px]">
          <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
          <Input
            className="pl-9 h-9"
            placeholder="Search team / txn ID"
            value={q}
            onChange={(e) => setQ(e.target.value)}
          />
        </div>
      </div>
      {loading ? (
        <Loader2 className="h-5 w-5 animate-spin" />
      ) : list.length === 0 ? (
        <p className="text-sm text-muted-foreground">Nothing here.</p>
      ) : (
        <div className="space-y-2">
          {list.map((t) => {
            const dup = (dupTxn.get((t.payment_transaction_id || "").trim().toLowerCase()) || 0) > 1;
            return (
              <div
                key={t.team_id}
                id={`pay-${t.team_id}`}
                className="flex flex-wrap items-center gap-3 rounded-xl border border-border/50 bg-background/30 p-3"
              >
                <div className="min-w-0 flex-1">
                  <p className="font-semibold truncate">
                    {t.team_name} <span className="font-mono text-xs text-muted-foreground">{t.team_id}</span>
                  </p>
                  <p className="text-xs text-muted-foreground truncate">
                    {t.team_leader} · {t.leader_email || "no email"} · {new Date(t.created_at).toLocaleString("en-IN")}
                  </p>
                  <p className="text-xs mt-0.5">
                    Txn: <span className="font-mono">{t.payment_transaction_id || "—"}</span>
                    {dup && (
                      <span className="ml-2 rounded bg-destructive/15 px-1.5 py-0.5 font-bold text-destructive">
                        Duplicate txn ID
                      </span>
                    )}
                  </p>
                  {t.payment_note && <p className="text-xs text-muted-foreground">Note: {t.payment_note}</p>}
                  {t.payment_reviewed_by && (
                    <p className="text-[11px] text-muted-foreground">Reviewed by {t.payment_reviewed_by}</p>
                  )}
                </div>
                <div className="flex gap-2">
                  {t.receipt_token && t.payment_status === "approved" && (
                    <Button size="sm" variant="outline" asChild>
                      <a href={`/receipt/${t.receipt_token}`} target="_blank" rel="noreferrer">
                        <ExternalLink className="mr-1 h-3.5 w-3.5" />
                        Receipt
                      </a>
                    </Button>
                  )}
                  {t.payment_status === "approved" && (
                    <Button size="sm" variant="outline" disabled={busyId === t.team_id} onClick={() => notifyMembers(t)}>
                      Send to members
                    </Button>
                  )}
                  {t.payment_status !== "approved" && (
                    <Button size="sm" disabled={busyId === t.team_id} onClick={() => review(t, true)}>
                      {busyId === t.team_id ? (
                        <Loader2 className="h-4 w-4 animate-spin" />
                      ) : (
                        <>
                          <CheckCircle2 className="mr-1 h-4 w-4" />
                          Approve
                        </>
                      )}
                    </Button>
                  )}
                  {t.payment_status !== "rejected" && (
                    <Button
                      size="sm"
                      variant="destructive"
                      disabled={busyId === t.team_id}
                      onClick={() => review(t, false)}
                    >
                      <XCircle className="mr-1 h-4 w-4" />
                      Reject
                    </Button>
                  )}
                  {t.payment_status === "approved" && (
                    <Button
                      size="sm"
                      variant="ghost"
                      disabled={busyId === t.team_id}
                      onClick={() => review(t, true)}
                      title="Resend confirmation"
                    >
                      Resend
                    </Button>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}
    </Card>
  );
};

export default PaymentVerification;
