import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Switch } from "@/components/ui/switch";
import { Badge } from "@/components/ui/badge";
import { Loader2, DoorOpen, DoorClosed } from "lucide-react";
import { toast } from "@/hooks/use-toast";
import { useRegistrationOpen } from "@/hooks/use-registration-open";

/**
 * Coordinator switch that starts and stops public team registration.
 * When stopped, the Register page refuses new sign-ups and every
 * "Register Now" call-to-action across the site is disabled.
 */
const RegistrationControl = () => {
  const { open, closedMessage, isLoading, refetch } = useRegistrationOpen();
  const [message, setMessage] = useState(closedMessage);
  const [saving, setSaving] = useState(false);

  useEffect(() => { setMessage(closedMessage); }, [closedMessage]);

  const save = async (nextOpen: boolean) => {
    setSaving(true);
    const { error } = await supabase.rpc("set_registration_open" as any, {
      _open: nextOpen,
      _message: message,
    });
    setSaving(false);
    if (error) { toast({ title: "Could not update", description: error.message, variant: "destructive" }); return; }
    await refetch();
    toast({ title: nextOpen ? "Registration started" : "Registration stopped" });
  };

  return (
    <Card className="p-6 space-y-5 border-primary/30 bg-card/60">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          {open ? <DoorOpen className="h-5 w-5 text-primary" /> : <DoorClosed className="h-5 w-5 text-destructive" />}
          <div>
            <h3 className="font-bold">Registration</h3>
            <p className="text-xs text-muted-foreground">Start or stop public team sign-ups instantly.</p>
          </div>
        </div>
        <div className="flex items-center gap-3">
          <Badge variant={open ? "default" : "destructive"}>
            {isLoading ? "…" : open ? "OPEN" : "CLOSED"}
          </Badge>
          {saving ? <Loader2 className="h-4 w-4 animate-spin" /> : (
            <Switch checked={open} onCheckedChange={save} aria-label="Toggle registration" />
          )}
        </div>
      </div>

      <div className="space-y-2">
        <label className="text-xs uppercase tracking-wider text-muted-foreground">Message shown when closed</label>
        <div className="flex flex-col gap-2 sm:flex-row">
          <Input value={message} onChange={(e) => setMessage(e.target.value)} placeholder="Registrations are currently closed." />
          <Button variant="outline" onClick={() => save(open)} disabled={saving}>Save message</Button>
        </div>
      </div>
    </Card>
  );
};

export default RegistrationControl;
