"use client";

import { useState } from "react";
import Link from "next/link";
import { CheckCircle2, LogIn } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { useSession } from "@/lib/auth";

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
  const [message, setMessage] = useState("");
  const [submitted, setSubmitted] = useState(false);

  if (loading) return null;

  if (!user) {
    return (
      <div className="rounded-xl border border-border bg-muted/40 p-5 text-center">
        <p className="text-sm text-muted-foreground">
          Log in as a player to apply to this group.
        </p>
        <Button asChild className="mt-3">
          <Link href="/login">
            <LogIn className="h-4 w-4" /> Log in to apply
          </Link>
        </Button>
      </div>
    );
  }

  if (user.role !== "player") {
    return (
      <p className="rounded-xl border border-border bg-muted/40 p-4 text-sm text-muted-foreground">
        You&apos;re signed in as {user.role.replace("_", " ")}. Switch to a
        player account to apply.
      </p>
    );
  }

  if (submitted) {
    return (
      <div className="rounded-xl border border-pitch bg-pitch-100 p-5 text-center">
        <CheckCircle2 className="mx-auto h-8 w-8 text-pitch" />
        <p className="mt-2 font-semibold text-pitch-dark">
          Application sent!
        </p>
        <p className="mt-1 text-sm text-pitch-dark/80">
          The organizer will review it. Track it under{" "}
          <Link href="/applications" className="underline">
            My applications
          </Link>
          .
        </p>
      </div>
    );
  }

  if (full) {
    return (
      <p className="rounded-xl border border-border bg-muted/40 p-4 text-sm text-muted-foreground">
        This group is currently full. Check back later or browse other groups.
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
        <Label htmlFor="msg">Message to the organizer (optional)</Label>
        <Textarea
          id="msg"
          value={message}
          onChange={(e) => setMessage(e.target.value)}
          placeholder="Tell them your position, availability, and experience…"
        />
      </div>
      <Button type="submit" size="lg" className="w-full">
        Apply to join
      </Button>
      <p className="text-center text-xs text-muted-foreground">
        Applying as {user.full_name}
      </p>
    </form>
  );
}
