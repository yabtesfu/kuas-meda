"use client";

import { useActionState, useState } from "react";
import {
  Crown,
  UserMinus,
  Star,
  ShieldAlert,
  Loader2,
  AlertCircle,
  CheckCircle2,
  Send,
} from "lucide-react";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Badge } from "@/components/ui/badge";
import { StarInput } from "@/components/rating-stars";
import { useT } from "@/lib/i18n";
import { initials } from "@/lib/utils";
import type { GroupMember, Profile, Rating } from "@/types/database";
import {
  removeMemberAsCaptain,
  ratePlayer,
  reportPlayer,
  type SquadState,
} from "../actions";

const INITIAL: SquadState = { ok: false };

export type SquadMember = GroupMember & { player?: Profile };

/**
 * The squad list with the group's own moderation tools.
 *
 * "if there's a conflict between players while playing… they can remove them
 * from their group, or each user can give them a rating making them a bad
 * player even when they apply to a new group" — this is both of those, plus a
 * route to escalate to an admin when it's more serious than a bad review.
 */
export function Squad({
  groupId,
  members,
  viewerId,
  isCaptain,
  isMember,
  myRatings,
}: {
  groupId: string;
  members: SquadMember[];
  viewerId: string;
  isCaptain: boolean;
  isMember: boolean;
  myRatings: Rating[];
}) {
  const t = useT();

  const active = members.filter((m) => m.status === "active");
  const removed = members.filter((m) => m.status === "removed");
  const ratedIds = new Set(myRatings.map((r) => r.rated_player_id));

  return (
    <div className="mt-8">
      <h2 className="flex items-center gap-2 text-xl font-bold">
        <Crown className="h-5 w-5 text-pitch" />
        {t("Current squad", "የአሁኑ ቡድን")} ({active.length})
      </h2>

      <div className="mt-4 grid gap-3 sm:grid-cols-2">
        {active.map((m) => (
          <MemberCard
            key={m.id}
            groupId={groupId}
            member={m}
            viewerId={viewerId}
            isCaptain={isCaptain}
            isMember={isMember}
            alreadyRated={ratedIds.has(m.player_id)}
            myRating={myRatings.find((r) => r.rated_player_id === m.player_id) ?? null}
          />
        ))}
      </div>

      {removed.length > 0 && (
        <div className="mt-6">
          <h3 className="text-sm font-bold uppercase tracking-wide text-muted-foreground">
            {t("Removed from this squad", "ከዚህ ቡድን የተወገዱ")} ({removed.length})
          </h3>
          <div className="mt-3 grid gap-3 sm:grid-cols-2">
            {removed.map((m) => (
              <Card key={m.id} className="border-dashed p-4 opacity-80">
                <div className="flex items-center gap-3">
                  <span className="grid h-10 w-10 place-items-center rounded-full bg-muted font-bold text-muted-foreground">
                    {m.player ? initials(m.player.full_name) : "?"}
                  </span>
                  <div className="min-w-0">
                    <p className="flex items-center gap-1.5 truncate font-semibold">
                      {m.player?.full_name}
                      <Badge variant="muted">{t("Removed", "ተወግዷል")}</Badge>
                    </p>
                    {m.removal_reason && (
                      <p className="mt-0.5 text-xs text-muted-foreground">
                        {m.removal_reason}
                      </p>
                    )}
                  </div>
                </div>
              </Card>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}

function MemberCard({
  groupId,
  member,
  viewerId,
  isCaptain,
  isMember,
  alreadyRated,
  myRating,
}: {
  groupId: string;
  member: SquadMember;
  viewerId: string;
  isCaptain: boolean;
  isMember: boolean;
  alreadyRated: boolean;
  myRating: Rating | null;
}) {
  const t = useT();
  const [panel, setPanel] = useState<"rate" | "remove" | "report" | null>(null);

  const isSelf = member.player_id === viewerId;
  const canRate = isMember && !isSelf;
  const canRemove = isCaptain && !isSelf;

  return (
    <Card className="p-4">
      <div className="flex items-start justify-between gap-3">
        <div className="flex min-w-0 items-center gap-3">
          <span className="grid h-10 w-10 shrink-0 place-items-center rounded-full bg-pitch-100 font-bold text-pitch-dark dark:bg-pitch/15 dark:text-pitch-light">
            {member.player ? initials(member.player.full_name) : "?"}
          </span>
          <div className="min-w-0">
            <p className="flex items-center gap-1 truncate font-semibold">
              {member.player?.full_name}
              {member.role_in_group === "captain" && (
                <Crown className="h-3.5 w-3.5 text-amber-500" />
              )}
            </p>
            <p className="flex flex-wrap items-center gap-1 text-xs text-muted-foreground">
              <Star className="h-3 w-3 fill-amber-400 text-amber-400" />
              {member.player?.rating.toFixed(1)}
              {member.player && member.player.rating_count > 0 && (
                <span>({member.player.rating_count})</span>
              )}
              <span>·</span>
              <span className="capitalize">{member.player?.skill_level}</span>
            </p>
          </div>
        </div>
      </div>

      {(canRate || canRemove) && (
        <div className="mt-3 flex flex-wrap gap-1.5 border-t border-border pt-3">
          {canRate && (
            <>
              <Button
                size="sm"
                variant="ghost"
                onClick={() => setPanel(panel === "rate" ? null : "rate")}
              >
                <Star className="h-3.5 w-3.5" />
                {alreadyRated ? t("Edit review", "ግምገማ ያርትዑ") : t("Rate", "ይገምግሙ")}
              </Button>
              <Button
                size="sm"
                variant="ghost"
                onClick={() => setPanel(panel === "report" ? null : "report")}
              >
                <ShieldAlert className="h-3.5 w-3.5" /> {t("Report", "ሪፖርት")}
              </Button>
            </>
          )}
          {canRemove && (
            <Button
              size="sm"
              variant="ghost"
              onClick={() => setPanel(panel === "remove" ? null : "remove")}
            >
              <UserMinus className="h-3.5 w-3.5" /> {t("Remove", "አስወግድ")}
            </Button>
          )}
        </div>
      )}

      {panel === "rate" && (
        <RateForm groupId={groupId} member={member} myRating={myRating} />
      )}
      {panel === "remove" && <RemoveForm groupId={groupId} member={member} />}
      {panel === "report" && <ReportForm groupId={groupId} member={member} />}
    </Card>
  );
}

function RateForm({
  groupId,
  member,
  myRating,
}: {
  groupId: string;
  member: SquadMember;
  myRating: Rating | null;
}) {
  const t = useT();
  const [state, action, pending] = useActionState(ratePlayer, INITIAL);

  return (
    <form action={action} className="mt-3 grid gap-3 rounded-lg bg-muted/60 p-3">
      <input type="hidden" name="group_id" value={groupId} />
      <input type="hidden" name="rated_player_id" value={member.player_id} />
      <Feedback state={state} />

      <StarInput
        name="attendance_score"
        defaultValue={myRating?.attendance_score ?? 0}
        label={t("Turned up on time", "በሰዓቱ መገኘት")}
      />
      <StarInput
        name="behavior_score"
        defaultValue={myRating?.behavior_score ?? 0}
        label={t("Behaviour on the pitch", "በሜዳ ላይ ያለ ባህሪ")}
      />
      <StarInput
        name="teamwork_score"
        defaultValue={myRating?.teamwork_score ?? 0}
        label={t("Teamwork", "የቡድን ስራ")}
      />
      <StarInput
        name="payment_score"
        defaultValue={myRating?.payment_score ?? 0}
        label={t("Paid their share", "ድርሻቸውን መክፈል")}
      />

      <div>
        <Label htmlFor={`c-${member.id}`}>{t("Note", "ማስታወሻ")}</Label>
        <Textarea
          id={`c-${member.id}`}
          name="comment"
          defaultValue={myRating?.comment ?? ""}
          placeholder={t("Anything the next captain should know?", "ቀጣዩ ካፒቴን ማወቅ ያለበት ነገር?")}
        />
      </div>

      <p className="text-xs text-muted-foreground">
        {t(
          "This becomes part of their player rating, which organizers see when they apply to a new group.",
          "ይህ የተጫዋቹ ደረጃ አካል ይሆናል፣ ወደ አዲስ ቡድን ሲያመለክቱ አዘጋጆች ያዩታል።",
        )}
      </p>

      <div>
        <Button type="submit" size="sm" disabled={pending}>
          {pending && <Loader2 className="h-4 w-4 animate-spin" />}
          {t("Save review", "ግምገማ አስቀምጥ")}
        </Button>
      </div>
    </form>
  );
}

function RemoveForm({ groupId, member }: { groupId: string; member: SquadMember }) {
  const t = useT();
  const [state, action, pending] = useActionState(removeMemberAsCaptain, INITIAL);

  return (
    <form action={action} className="mt-3 grid gap-3 rounded-lg bg-muted/60 p-3">
      <input type="hidden" name="group_id" value={groupId} />
      <input type="hidden" name="player_id" value={member.player_id} />
      <Feedback state={state} />

      <div>
        <Label htmlFor={`rm-${member.id}`}>
          {t("Why are they leaving the squad?", "ለምን ከቡድኑ እየወጡ ነው?")}
        </Label>
        <Textarea
          id={`rm-${member.id}`}
          name="reason"
          required
          placeholder={t(
            "e.g. Started a fight during the game.",
            "ለምሳሌ በጨዋታው ወቅት ጠብ ጀመሩ።",
          )}
        />
      </div>

      <div>
        <Button type="submit" size="sm" variant="outline" disabled={pending}>
          {pending && <Loader2 className="h-4 w-4 animate-spin" />}
          <UserMinus className="h-4 w-4" /> {t("Remove from squad", "ከቡድኑ አስወግድ")}
        </Button>
      </div>
    </form>
  );
}

function ReportForm({ groupId, member }: { groupId: string; member: SquadMember }) {
  const t = useT();
  const [state, action, pending] = useActionState(reportPlayer, INITIAL);

  return (
    <form action={action} className="mt-3 grid gap-3 rounded-lg bg-muted/60 p-3">
      <input type="hidden" name="group_id" value={groupId} />
      <input type="hidden" name="reported_player_id" value={member.player_id} />
      <Feedback state={state} />

      <div>
        <Label htmlFor={`rr-${member.id}`}>{t("What happened?", "ምን ተፈጠረ?")}</Label>
        <Input
          id={`rr-${member.id}`}
          name="reason"
          required
          placeholder={t("e.g. Punched another player", "ለምሳሌ ሌላ ተጫዋች መታ")}
        />
      </div>
      <div>
        <Label htmlFor={`rd-${member.id}`}>{t("Details", "ዝርዝር")}</Label>
        <Textarea id={`rd-${member.id}`} name="description" />
      </div>

      <p className="text-xs text-muted-foreground">
        {t(
          "Serious incidents go to a Kuas Meda admin, who decides whether to warn or ban the player.",
          "ከባድ ክስተቶች ወደ Kuas Meda አስተዳዳሪ ይሄዳሉ፣ እሱም ተጫዋቹን ማስጠንቀቅ ወይም ማገድ እንዳለበት ይወስናል።",
        )}
      </p>

      <div>
        <Button type="submit" size="sm" variant="outline" disabled={pending}>
          {pending ? (
            <Loader2 className="h-4 w-4 animate-spin" />
          ) : (
            <Send className="h-4 w-4" />
          )}
          {t("Send to admin", "ለአስተዳዳሪ ላክ")}
        </Button>
      </div>
    </form>
  );
}

function Feedback({ state }: { state: SquadState }) {
  if (state.error) {
    return (
      <p
        role="alert"
        className="flex items-start gap-1.5 text-sm text-red-600 dark:text-red-400"
      >
        <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" /> {state.error}
      </p>
    );
  }
  if (state.ok && state.message) {
    return (
      <p className="flex items-start gap-1.5 text-sm text-emerald-700 dark:text-emerald-400">
        <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" /> {state.message}
      </p>
    );
  }
  return null;
}
