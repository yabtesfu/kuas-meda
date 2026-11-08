"use client";

import { useActionState } from "react";
import Link from "next/link";
import { CheckCircle2, LogIn, AlertCircle, Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { useSession } from "@/lib/auth";
import { useT } from "@/lib/i18n";
import { applyToGroup, type ApplyState } from "@/app/groups/actions";

const INITIAL: ApplyState = { ok: false };

/**
 * The player side of "apply to join". Inserts a real group_applications row via
 * the applyToGroup server action (RLS enforces player_id = auth.uid()).
 * `embedded` is the same flow dressed in the player console's form vocabulary.
 */
export function ApplyToGroup({
  groupId,
  full,
  embedded = false,
}: {
  groupId: string;
  full: boolean;
  embedded?: boolean;
}) {
  const { user, loading } = useSession();
  const t = useT();
  const [state, formAction, pending] = useActionState(applyToGroup, INITIAL);

  if (loading) return null;

  if (embedded) {
    return (
      <ConsoleApply
        groupId={groupId}
        full={full}
        user={user}
        state={state}
        formAction={formAction}
        pending={pending}
      />
    );
  }

  if (!user) {
    return (
      <div className="rounded-xl border border-border bg-muted/40 p-5 text-center">
        <p className="text-sm text-muted-foreground">
          {t(
            "Log in as a player to apply to this group.",
          )}
        </p>
        <Button asChild className="mt-3">
          <Link href="/login">
            <LogIn className="h-4 w-4" /> {t("Log in to apply")}
          </Link>
        </Button>
      </div>
    );
  }

  if (user.role !== "player") {
    return (
      <p className="rounded-xl border border-border bg-muted/40 p-4 text-sm text-muted-foreground">
        {t("You're signed in as")} {user.role.replace("_", " ")}
        {t(
          ". Switch to a player account to apply.",
        )}
      </p>
    );
  }

  if (state.ok) {
    return (
      <div className="rounded-xl border border-pitch bg-pitch-100 p-5 text-center dark:border-pitch/40 dark:bg-pitch/15">
        <CheckCircle2 className="mx-auto h-8 w-8 text-pitch" />
        <p className="mt-2 font-semibold text-pitch-dark dark:text-pitch-light">
          {t("Application sent!")}
        </p>
        <p className="mt-1 text-sm text-pitch-dark/80 dark:text-pitch-light/80">
          {t(
            "The organizer will review it. Track it under",
          )}{" "}
          <Link href="/dashboard/player/matches?tab=applications" className="underline">
            {t("My applications")}
          </Link>
          {t(".")}
        </p>
      </div>
    );
  }

  if (full) {
    return (
      <p className="rounded-xl border border-border bg-muted/40 p-4 text-sm text-muted-foreground">
        {t(
          "This group is currently full. Check back later or browse other groups.",
        )}
      </p>
    );
  }

  return (
    <form action={formAction} className="space-y-3">
      <input type="hidden" name="group_id" value={groupId} />
      {state.error && (
        <div
          role="alert"
          className="flex items-start gap-2 rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-700 dark:border-red-900/50 dark:bg-red-950/40 dark:text-red-300"
        >
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
          <span>{state.error}</span>
        </div>
      )}
      <div>
        <Label htmlFor="msg">
          {t("Message to the organizer (optional)")}
        </Label>
        <Textarea
          id="msg"
          name="message"
          placeholder={t(
            "Tell them your availability and experience…",
          )}
        />
      </div>
      <Button type="submit" size="lg" className="w-full" disabled={pending}>
        {pending && <Loader2 className="h-4 w-4 animate-spin" />}
        {t("Apply to join")}
      </Button>
      <p className="text-center text-xs text-muted-foreground">
        {t(`Applying as ${user.full_name}`)}
      </p>
    </form>
  );
}

/** The console dress of the flow above: .pk-form, .pk-empty, .pk-btn pills. */
function ConsoleApply({
  groupId,
  full,
  user,
  state,
  formAction,
  pending,
}: {
  groupId: string;
  full: boolean;
  user: ReturnType<typeof useSession>["user"];
  state: ApplyState;
  formAction: (payload: FormData) => void;
  pending: boolean;
}) {
  const t = useT();

  if (!user) {
    return (
      <div className="pk-empty">
        <p className="pk-empty__title">{t("Log in first")}</p>
        <p className="pk-empty__sub">
          {t(
            "Log in as a player to apply to this group.",
          )}
        </p>
        <Link href="/login" className="pk-btn pk-btn--primary pk-btn--sm">
          <LogIn className="h-3.5 w-3.5" /> {t("Log in to apply")}
        </Link>
      </div>
    );
  }

  if (user.role !== "player") {
    return (
      <p className="rounded-[0.9rem] border border-[var(--pk-line)] bg-[var(--pk-input)] p-4 text-sm text-[var(--pk-muted)]">
        {t("You're signed in as")} {user.role.replace("_", " ")}
        {t(
          ". Switch to a player account to apply.",
        )}
      </p>
    );
  }

  if (state.ok) {
    return (
      <div className="rounded-[0.9rem] border border-[rgba(34,197,94,0.35)] bg-[var(--pk-active)] p-5 text-center">
        <CheckCircle2 className="mx-auto h-8 w-8 text-[var(--pk-green)]" />
        <p className="mt-2 font-bold text-[var(--pk-ink-2)]">
          {t("Application sent!")}
        </p>
        <p className="mt-1 text-sm text-[var(--pk-muted)]">
          {t(
            "The organizer will review it. Track it under",
          )}{" "}
          <Link
            href="/dashboard/player/matches?tab=applications"
            className="font-semibold text-[var(--pk-green)] underline underline-offset-2"
          >
            {t("My applications")}
          </Link>
          {t(".")}
        </p>
      </div>
    );
  }

  if (full) {
    return (
      <div className="pk-empty">
        <p className="pk-empty__title">{t("This group is full")}</p>
        <p className="pk-empty__sub">
          {t(
            "Check back later or browse other groups.",
          )}
        </p>
        <Link href="/groups" className="pk-btn pk-btn--primary pk-btn--sm">
          {t("Browse other groups")}
        </Link>
      </div>
    );
  }

  return (
    <form action={formAction} className="pk-form">
      <input type="hidden" name="group_id" value={groupId} />
      {state.error && (
        <div role="alert" className="pk-alert flex items-start gap-2">
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
          <span>{state.error}</span>
        </div>
      )}
      <div>
        <label htmlFor="msg" className="pk-label">
          {t("Message to the organizer (optional)")}
        </label>
        <textarea
          id="msg"
          name="message"
          className="pk-input pk-input--area"
          placeholder={t(
            "Tell them your availability and experience…",
          )}
        />
      </div>
      <div>
        <button
          type="submit"
          className="pk-btn pk-btn--primary pk-btn--block"
          disabled={pending}
        >
          {pending && <Loader2 className="h-4 w-4 animate-spin" />}
          {t("Apply to join")}
        </button>
        <p className="pk-help text-center">
          {t(`Applying as ${user.full_name}`)}
        </p>
      </div>
    </form>
  );
}
