"use client";

import { useState } from "react";
import Link from "next/link";
import { CheckCircle2, LogIn } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { useSession } from "@/lib/auth";
import { useT } from "@/lib/i18n";

/**
 * Player-facing "apply to join" flow. In the demo it optimistically confirms
 * the application locally; swap the submit handler for a Supabase insert later.
 */
export function ApplyToGroup({
  groupId,
  full,
}: {
  groupId: string;
  full: boolean;
}) {
  const { user, loading } = useSession();
  const t = useT();
  const [message, setMessage] = useState("");
  const [submitted, setSubmitted] = useState(false);

  if (loading) return null;

  if (!user) {
    return (
      <div className="rounded-xl border border-border bg-muted/40 p-5 text-center">
        <p className="text-sm text-muted-foreground">
          {t(
            "Log in as a player to apply to this group.",
            "በዚህ ቡድን ለማመልከት እንደ ተጫዋች ይግቡ",
          )}
        </p>
        <Button asChild className="mt-3">
          <Link href="/login">
            <LogIn className="h-4 w-4" /> {t("Log in to apply", "ለማመልከት ይግቡ")}
          </Link>
        </Button>
      </div>
    );
  }

  if (user.role !== "player") {
    return (
      <p className="rounded-xl border border-border bg-muted/40 p-4 text-sm text-muted-foreground">
        {t("You're signed in as", "እንደ")} {user.role.replace("_", " ")}
        {t(
          ". Switch to a player account to apply.",
          " ገብተዋል። ለማመልከት ወደ ተጫዋች መለያ ይቀይሩ",
        )}
      </p>
    );
  }

  if (submitted) {
    return (
      <div className="rounded-xl border border-pitch bg-pitch-100 p-5 text-center dark:border-pitch/40 dark:bg-pitch/15">
        <CheckCircle2 className="mx-auto h-8 w-8 text-pitch" />
        <p className="mt-2 font-semibold text-pitch-dark dark:text-pitch-light">
          {t("Application sent!", "ማመልከቻ ተልኳል!")}
        </p>
        <p className="mt-1 text-sm text-pitch-dark/80 dark:text-pitch-light/80">
          {t(
            "The organizer will review it. Track it under",
            "አዘጋጁ ይገመግመዋል። ከዚህ በታች",
          )}{" "}
          <Link href="/applications" className="underline">
            {t("My applications", "የእኔ ማመልከቻዎች")}
          </Link>
          {t(".", " ውስጥ ይከታተሉት")}
        </p>
      </div>
    );
  }

  if (full) {
    return (
      <p className="rounded-xl border border-border bg-muted/40 p-4 text-sm text-muted-foreground">
        {t(
          "This group is currently full. Check back later or browse other groups.",
          "ይህ ቡድን አሁን ሞልቷል። ቆየት ብለው ይመለሱ ወይም ሌሎች ቡድኖችን ይመልከቱ",
        )}
      </p>
    );
  }

  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        setSubmitted(true);
      }}
      className="space-y-3"
    >
      <div>
        <Label htmlFor="msg">
          {t("Message to the organizer (optional)", "ለአዘጋጁ መልእክት (አማራጭ)")}
        </Label>
        <Textarea
          id="msg"
          value={message}
          onChange={(e) => setMessage(e.target.value)}
          placeholder={t(
            "Tell them your availability and experience…",
            "የሚገኙበትን ጊዜ እና ልምድዎን ይንገሯቸው…",
          )}
        />
      </div>
      <Button type="submit" size="lg" className="w-full">
        {t("Apply to join", "ለመቀላቀል ያመልክቱ")}
      </Button>
      <p className="text-center text-xs text-muted-foreground">
        {t(`Applying as ${user.full_name}`, `እንደ ${user.full_name} በማመልከት ላይ`)}
      </p>
    </form>
  );
}
