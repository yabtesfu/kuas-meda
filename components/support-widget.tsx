"use client";

// ---------------------------------------------------------------------------
// Support widget - a header button that opens a customer-support dialog where
// a visitor can send a support request, report a problem, ask a question, or
// leave feedback. Demo-only: submitting shows a friendly confirmation (no
// backend). Fully bilingual + theme-aware, closes on backdrop / Escape.
// ---------------------------------------------------------------------------

import * as React from "react";
import {
  LifeBuoy,
  X,
  Send,
  AlertTriangle,
  HelpCircle,
  MessageSquare,
  CheckCircle2,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { useT } from "@/lib/i18n";

type Topic = "support" | "report" | "question" | "feedback";

export function SupportWidget({
  className,
  fullWidth = false,
  onNavigate,
}: {
  className?: string;
  fullWidth?: boolean;
  onNavigate?: () => void;
}) {
  const t = useT();
  const [open, setOpen] = React.useState(false);
  const [topic, setTopic] = React.useState<Topic>("support");
  const [message, setMessage] = React.useState("");
  const [contact, setContact] = React.useState("");
  const [sent, setSent] = React.useState(false);

  const close = React.useCallback(() => setOpen(false), []);

  React.useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && close();
    document.addEventListener("keydown", onKey);
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.removeEventListener("keydown", onKey);
      document.body.style.overflow = prev;
    };
  }, [open, close]);

  // Reset the form shortly after closing so it reopens fresh.
  React.useEffect(() => {
    if (open) return;
    const id = window.setTimeout(() => {
      setSent(false);
      setMessage("");
      setContact("");
      setTopic("support");
    }, 250);
    return () => window.clearTimeout(id);
  }, [open]);

  const TOPICS: {
    key: Topic;
    icon: typeof LifeBuoy;
    label: string;
  }[] = [
    { key: "support", icon: LifeBuoy, label: t("Support", "ድጋፍ") },
    { key: "report", icon: AlertTriangle, label: t("Report", "ሪፖርት") },
    { key: "question", icon: HelpCircle, label: t("Question", "ጥያቄ") },
    { key: "feedback", icon: MessageSquare, label: t("Feedback", "አስተያየት") },
  ];

  function submit(e: React.FormEvent) {
    e.preventDefault();
    if (!message.trim()) return;
    setSent(true);
  }

  return (
    <>
      <button
        type="button"
        onClick={() => {
          onNavigate?.();
          setOpen(true);
        }}
        className={cn(
          "inline-flex items-center justify-center gap-1.5 rounded-full text-sm font-semibold text-pitch-dark transition-colors hover:bg-pitch-100 dark:text-pitch-light dark:hover:bg-pitch/15",
          fullWidth ? "w-full px-4 py-2.5" : "px-3.5 py-1.5",
          className,
        )}
      >
        <LifeBuoy className="h-4 w-4" />
        {t("Support", "ድጋፍ")}
      </button>

      {open && (
        <div
          className="fixed inset-0 z-[80] flex items-end justify-center p-0 sm:items-center sm:p-4"
          role="dialog"
          aria-modal="true"
          aria-label={t("Support", "ድጋፍ")}
        >
          <div
            className="absolute inset-0 bg-navy/60 backdrop-blur-sm animate-fade-in"
            onClick={close}
          />
          <div className="relative w-full max-w-lg animate-scale-in rounded-t-3xl border border-border bg-card p-6 shadow-2xl sm:rounded-3xl">
            <button
              type="button"
              onClick={close}
              aria-label={t("Close", "ዝጋ")}
              className="absolute right-4 top-4 grid h-9 w-9 place-items-center rounded-full text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
            >
              <X className="h-5 w-5" />
            </button>

            {sent ? (
              <div className="py-8 text-center">
                <span className="mx-auto grid h-14 w-14 place-items-center rounded-full bg-pitch-100 text-pitch-dark">
                  <CheckCircle2 className="h-7 w-7" />
                </span>
                <h2 className="mt-4 text-xl font-bold">
                  {t("Thanks, message received", "እናመሰግናለን፣ መልእክትዎ ደርሶናል")}
                </h2>
                <p className="mx-auto mt-2 max-w-xs text-sm text-muted-foreground">
                  {t(
                    "Our team will get back to you shortly. This is a demo, so nothing is actually sent.",
                    "ቡድናችን በቅርቡ ይመልስልዎታል። ይህ ማሳያ ስለሆነ በእውኑ የተላከ ነገር የለም",
                  )}
                </p>
                <Button className="mt-6" onClick={close}>
                  {t("Done", "ተጠናቀቀ")}
                </Button>
              </div>
            ) : (
              <>
                <div className="flex items-center gap-3 pr-8">
                  <span className="grid h-11 w-11 shrink-0 place-items-center rounded-xl bg-pitch-100 text-pitch-dark">
                    <LifeBuoy className="h-6 w-6" />
                  </span>
                  <div>
                    <h2 className="text-lg font-bold leading-tight">
                      {t("How can we help?", "እንዴት ልንረዳዎ እንችላለን?")}
                    </h2>
                    <p className="text-sm text-muted-foreground">
                      {t(
                        "Send us a request, report, or question.",
                        "ጥያቄ፣ ሪፖርት ወይም ማንኛውንም ነገር ይላኩልን",
                      )}
                    </p>
                  </div>
                </div>

                <form onSubmit={submit} className="mt-5 space-y-4">
                  <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
                    {TOPICS.map((tp) => {
                      const active = topic === tp.key;
                      return (
                        <button
                          key={tp.key}
                          type="button"
                          onClick={() => setTopic(tp.key)}
                          className={cn(
                            "flex flex-col items-center gap-1.5 rounded-xl border p-3 text-xs font-semibold transition-all",
                            active
                              ? "border-pitch bg-pitch-100 text-pitch-dark shadow-sm dark:bg-pitch/15 dark:text-pitch-light"
                              : "border-border text-muted-foreground hover:border-pitch/40 hover:text-foreground",
                          )}
                        >
                          <tp.icon className="h-5 w-5" />
                          {tp.label}
                        </button>
                      );
                    })}
                  </div>

                  <div>
                    <label className="mb-1.5 block text-sm font-medium">
                      {t("Your message", "መልእክትዎ")}
                    </label>
                    <textarea
                      value={message}
                      onChange={(e) => setMessage(e.target.value)}
                      required
                      rows={4}
                      placeholder={t(
                        "Tell us what you need help with…",
                        "ምን እርዳታ እንደሚፈልጉ ይንገሩን…",
                      )}
                      className="w-full rounded-lg border border-input bg-background px-3 py-2 text-sm placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-1"
                    />
                  </div>

                  <div>
                    <label className="mb-1.5 block text-sm font-medium">
                      {t("Email or phone (optional)", "ኢሜይል ወይም ስልክ (አማራጭ)")}
                    </label>
                    <input
                      value={contact}
                      onChange={(e) => setContact(e.target.value)}
                      placeholder={t("How should we reach you?", "እንዴት እናግኝዎ?")}
                      className="h-10 w-full rounded-lg border border-input bg-background px-3 text-sm placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-1"
                    />
                  </div>

                  <Button type="submit" className="w-full" size="lg">
                    <Send className="h-4 w-4" />
                    {t("Send message", "መልእክት ላክ")}
                  </Button>
                </form>
              </>
            )}
          </div>
        </div>
      )}
    </>
  );
}
