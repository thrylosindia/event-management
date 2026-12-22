import { useEffect, useRef, useState } from "react";
import {
  AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent,
  AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { Input } from "@/components/ui/input";
import { buttonVariants } from "@/components/ui/button";
import { AlertTriangle, HelpCircle } from "lucide-react";

type Req = {
  kind: "confirm" | "prompt";
  title: string;
  message?: string;
  confirmLabel?: string;
  destructive?: boolean;
  defaultValue?: string;
  resolve: (v: any) => void;
};

let push: ((r: Req) => void) | null = null;

export type ConfirmOpts = { title?: string; confirmLabel?: string; destructive?: boolean };

const guessDestructive = (m: string) => /delete|remove|reject|reset|rotate|regenerate|replace|release/i.test(m);

/** Styled replacement for window.confirm. Resolves true when confirmed. */
export const confirmDialog = (message: string, opts: ConfirmOpts = {}): Promise<boolean> =>
  new Promise((resolve) => {
    if (!push) return resolve(window.confirm(message));
    push({ kind: "confirm", title: opts.title || "Please confirm", message, confirmLabel: opts.confirmLabel || "Confirm", destructive: opts.destructive ?? guessDestructive(message), resolve });
  });

/** Styled replacement for window.prompt. Resolves null when cancelled. */
export const promptDialog = (message: string, defaultValue = "", opts: ConfirmOpts = {}): Promise<string | null> =>
  new Promise((resolve) => {
    if (!push) return resolve(window.prompt(message, defaultValue));
    push({ kind: "prompt", title: opts.title || message, message: opts.title ? message : undefined, confirmLabel: opts.confirmLabel || "OK", defaultValue, resolve });
  });

export const DialogHost = () => {
  const [queue, setQueue] = useState<Req[]>([]);
  const [value, setValue] = useState("");
  const inputRef = useRef<HTMLInputElement>(null);
  const cur = queue[0];

  useEffect(() => {
    push = (r) => setQueue((q) => [...q, r]);
    return () => { push = null; };
  }, []);
  useEffect(() => { if (cur) setValue(cur.defaultValue || ""); }, [cur]);

  const finish = (ok: boolean) => {
    if (!cur) return;
    cur.resolve(cur.kind === "confirm" ? ok : ok ? value : null);
    setQueue((q) => q.slice(1));
  };

  return (
    <AlertDialog open={!!cur} onOpenChange={(o) => { if (!o) finish(false); }}>
      <AlertDialogContent className="border-primary/30 bg-card/95 backdrop-blur">
        {cur && (
          <>
            <AlertDialogHeader>
              <div className="flex items-start gap-3">
                <span className={`mt-0.5 flex h-10 w-10 shrink-0 items-center justify-center rounded-full ${cur.destructive ? "bg-destructive/15 text-destructive" : "bg-primary/15 text-primary"}`}>
                  {cur.destructive ? <AlertTriangle className="h-5 w-5" /> : <HelpCircle className="h-5 w-5" />}
                </span>
                <div className="space-y-1.5 text-left">
                  <AlertDialogTitle>{cur.title}</AlertDialogTitle>
                  {cur.message && <AlertDialogDescription className="whitespace-pre-line">{cur.message}</AlertDialogDescription>}
                </div>
              </div>
            </AlertDialogHeader>
            {cur.kind === "prompt" && (
              <Input ref={inputRef} autoFocus value={value} onChange={(e) => setValue(e.target.value)}
                onFocus={(e) => e.currentTarget.select()}
                onKeyDown={(e) => { if (e.key === "Enter") { e.preventDefault(); finish(true); } }} />
            )}
            <AlertDialogFooter>
              <AlertDialogCancel onClick={() => finish(false)}>Cancel</AlertDialogCancel>
              <AlertDialogAction
                className={cur.destructive ? buttonVariants({ variant: "destructive" }) : undefined}
                onClick={(e) => { e.preventDefault(); finish(true); }}>
                {cur.confirmLabel}
              </AlertDialogAction>
            </AlertDialogFooter>
          </>
        )}
      </AlertDialogContent>
    </AlertDialog>
  );
};
