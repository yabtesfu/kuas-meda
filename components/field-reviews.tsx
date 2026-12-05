"use client";

import { useActionState, useState } from "react";
import {
  MessageSquare,
  Lock,
  Loader2,
  AlertCircle,
  CheckCircle2,
  ShieldAlert,
  Send,
  Star,
  Flag,
} from "lucide-react";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { StarRating, StarInput } from "@/components/rating-stars";
import { useT } from "@/lib/i18n";
import { formatDateTime, initials } from "@/lib/utils";
import type { FieldRatingWithPlayer, Profile } from "@/types/database";
import {
  rateField,
  rateOperator,
  reportOperator,
  type ReviewState,
} from "@/app/fields/actions";

const INITIAL: ReviewState = { ok: false };

/**
 * Public reviews of a FIELD. Both the score and the comment are shown to
 * everyone, this is the feedback players read before booking.
 */
export function FieldReviews({
  fieldId,
  reviews,
  canReview,
  myReview,
}: {
  fieldId: string;
  reviews: FieldRatingWithPlayer[];
  canReview: boolean;
  myReview: { score: number; comment: string } | null;
}) {
  const t = useT();
  const [state, formAction, pending] = useActionState(rateField, INITIAL);
  const [open, setOpen] = useState(false);

  return (
    <div className="mt-10">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 className="flex items-center gap-2 text-xl font-bold">
          <MessageSquare className="h-5 w-5 text-pitch" />
          {t("Player reviews")} ({reviews.length})
        </h2>
        {canReview && (
          <Button size="sm" variant="outline" onClick={() => setOpen((v) => !v)}>
            {myReview
              ? t("Edit your review")
              : t("Write a review")}
          </Button>
        )}
      </div>

      {open && canReview && (
        <Card className="mt-4 border-pitch">
          <CardContent className="p-5">
            <form action={formAction} className="grid gap-4">
              <input type="hidden" name="field_id" value={fieldId} />
              <Feedback state={state} />

              <StarInput
                name="score"
                defaultValue={myReview?.score ?? 0}
                label={t("How was the pitch?")}
              />

              <div>
                <Label htmlFor="field-comment">
                  {t("Your comment")}{" "}
                  <span className="font-normal text-muted-foreground">
                    {t("(shown publicly)")}
                  </span>
                </Label>
                <Textarea
                  id="field-comment"
                  name="comment"
                  defaultValue={myReview?.comment ?? ""}
                  placeholder={t(
                    "Surface, lighting, changing rooms, how easy it was to get there…",
                  )}
                />
              </div>

              <div className="flex gap-2">
                <Button type="submit" size="sm" disabled={pending}>
                  {pending && <Loader2 className="h-4 w-4 animate-spin" />}
                  {t("Post review")}
                </Button>
                <Button type="button" size="sm" variant="ghost" onClick={() => setOpen(false)}>
                  {t("Cancel")}
                </Button>
              </div>
            </form>
          </CardContent>
        </Card>
      )}

      <div className="mt-4 space-y-3">
        {reviews.length > 0 ? (
          reviews.map((r) => (
            <Card key={r.id}>
              <CardContent className="p-4">
                <div className="flex items-start gap-3">
                  <span className="grid h-9 w-9 shrink-0 place-items-center rounded-full bg-pitch-100 text-sm font-bold text-pitch-dark dark:bg-pitch/15 dark:text-pitch-light">
                    {r.player ? initials(r.player.full_name) : "?"}
                  </span>
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <p className="font-semibold">
                        {r.player?.full_name ?? t("A player")}
                      </p>
                      <StarRating score={r.score} />
                      <span className="text-xs text-muted-foreground">
                        {formatDateTime(r.created_at)}
                      </span>
                    </div>
                    {r.comment && <p className="mt-1.5 text-sm">{r.comment}</p>}
                  </div>
                </div>
              </CardContent>
            </Card>
          ))
        ) : (
          <p className="rounded-2xl border border-dashed border-border p-8 text-center text-sm text-muted-foreground">
            {t(
              "No reviews yet. Play here and be the first to say how it went.",
            )}
          </p>
        )}
      </div>
    </div>
  );
}

/**
 * Rating and reporting the OPERATOR.
 *
 * Deliberately different from the field: the score is public, the written note
 * is not. Players see the operator's rating; only the author and admins can
 * read what was written about them.
 */
export function OperatorFeedback({
  operator,
  fieldId,
  canReview,
  myReview,
  console: inConsole = false,
}: {
  operator: Profile;
  fieldId: string;
  canReview: boolean;
  myReview: { score: number; comment: string } | null;
  /** The player console's own pills in place of the shared buttons. */
  console?: boolean;
}) {
  const t = useT();
  const [tab, setTab] = useState<"rate" | "report" | null>(null);
  const [rateState, rateAction, ratePending] = useActionState(rateOperator, INITIAL);
  const [reportState, reportAction, reportPending] = useActionState(
    reportOperator,
    INITIAL,
  );

  if (!canReview) return null;

  return (
    <div className={inConsole ? "pk-opfb" : "mt-4 border-t border-border pt-4"}>
      {inConsole ? (
        <div className="pk-opfb__acts">
          <button type="button" className="pk-opfb__btn is-rate" aria-expanded={tab === "rate"} onClick={() => setTab(tab === "rate" ? null : "rate")}>
            <Star className="h-3.5 w-3.5" aria-hidden />
            {myReview ? t("Edit your rating") : t("Rate this operator")}
          </button>
          <button type="button" className="pk-opfb__btn is-report" aria-expanded={tab === "report"} onClick={() => setTab(tab === "report" ? null : "report")}>
            <Flag className="h-3.5 w-3.5" aria-hidden />
            {t("Report")}
          </button>
        </div>
      ) : (
        <div className="flex flex-wrap gap-2">
          <Button
            size="sm"
            variant="outline"
            onClick={() => setTab(tab === "rate" ? null : "rate")}
          >
            {myReview
              ? t("Edit your rating")
              : t("Rate this operator")}
          </Button>
          <Button
            size="sm"
            variant="ghost"
            onClick={() => setTab(tab === "report" ? null : "report")}
          >
            <ShieldAlert className="h-4 w-4" /> {t("Report")}
          </Button>
        </div>
      )}

      {tab === "rate" && (
        <form action={rateAction} className={inConsole ? "pk-opfb__form" : "mt-4 grid gap-3 rounded-xl bg-muted/50 p-4"}>
          <input type="hidden" name="operator_id" value={operator.id} />
          <input type="hidden" name="field_id" value={fieldId} />
          <Feedback state={rateState} />

          <StarInput
            name="score"
            defaultValue={myReview?.score ?? 0}
            label={t("How did they run the place?")}
          />

          <div>
            <Label htmlFor="op-comment">{t("Your note")}</Label>
            <Textarea
              id="op-comment"
              name="comment"
              defaultValue={myReview?.comment ?? ""}
              placeholder={t(
                "Were they fair with slots and payments? Did they turn up?",
              )}
            />
            <p className="mt-1.5 flex items-start gap-1.5 text-xs text-muted-foreground">
              <Lock className="mt-0.5 h-3 w-3 shrink-0" />
              {t(
                "Your score counts towards their public rating. This note is private: only you and the Kuas Meda admins can read it.",
              )}
            </p>
          </div>

          <div>
            <Button type="submit" size="sm" disabled={ratePending}>
              {ratePending && <Loader2 className="h-4 w-4 animate-spin" />}
              {t("Save rating")}
            </Button>
          </div>
        </form>
      )}

      {tab === "report" && (
        <form action={reportAction} className={inConsole ? "pk-opfb__form" : "mt-4 grid gap-3 rounded-xl bg-muted/50 p-4"}>
          <input type="hidden" name="operator_id" value={operator.id} />
          <input type="hidden" name="field_id" value={fieldId} />
          <Feedback state={reportState} />

          <div>
            <Label htmlFor="op-reason">{t("What went wrong?")}</Label>
            <Input
              id="op-reason"
              name="reason"
              required
              placeholder={t(
                "e.g. Took our slot after we had paid",
              )}
            />
          </div>
          <div>
            <Label htmlFor="op-desc">{t("Details")}</Label>
            <Textarea id="op-desc" name="description" />
          </div>
          <div>
            <Button type="submit" size="sm" disabled={reportPending}>
              {reportPending ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <Send className="h-4 w-4" />
              )}
              {t("Send to admin")}
            </Button>
          </div>
        </form>
      )}
    </div>
  );
}

function Feedback({ state }: { state: ReviewState }) {
  if (state.error) {
    return (
      <div
        role="alert"
        className="flex items-start gap-2 rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-700 dark:border-red-900/50 dark:bg-red-950/40 dark:text-red-300"
      >
        <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
        <span>{state.error}</span>
      </div>
    );
  }
  if (state.ok && state.message) {
    return (
      <div className="flex items-start gap-2 rounded-lg border border-emerald-200 bg-emerald-50 p-3 text-sm text-emerald-800 dark:border-emerald-500/30 dark:bg-emerald-500/10 dark:text-emerald-300">
        <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" />
        <span>{state.message}</span>
      </div>
    );
  }
  return null;
}
