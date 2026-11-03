"use client";

import Link from "next/link";

import { useActionState, useState, type ButtonHTMLAttributes } from "react";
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
import { cn, initials } from "@/lib/utils";
import { FriendButton, MessageButton } from "@/components/player/chat-buttons";
import type { FriendState } from "@/lib/data/messages";
import type { GroupMember, Profile, Rating } from "@/types/database";
import {
  removeMember,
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
 * player even when they apply to a new group", this is both of those, plus a
 * route to escalate to an admin when it's more serious than a bad review.
 *
 * `embedded` is the same list inside the player console: a .pk-card, rows on
 * the inset field colour, pills for every action.
 */
export function Squad({
  groupId,
  members,
  viewerId,
  isCaptain,
  isMember,
  myRatings,
  friends,
  embedded = false,
}: {
  groupId: string;
  members: SquadMember[];
  viewerId: string;
  isCaptain: boolean;
  isMember: boolean;
  myRatings: Rating[];
  /** Where the viewer stands with each member, for the friend pill. */
  friends?: Record<string, { state: FriendState; id: string | null }>;
  embedded?: boolean;
}) {
  const t = useT();

  const active = members.filter((m) => m.status === "active");
  const removed = members.filter((m) => m.status === "removed");
  const ratedIds = new Set(myRatings.map((r) => r.rated_player_id));

  const cards = active.map((m) => (
    <MemberCard
      key={m.id}
      groupId={groupId}
      member={m}
      viewerId={viewerId}
      isCaptain={isCaptain}
      isMember={isMember}
      alreadyRated={ratedIds.has(m.player_id)}
      myRating={myRatings.find((r) => r.rated_player_id === m.player_id) ?? null}
      friend={friends?.[m.player_id]}
      embedded={embedded}
    />
  ));

  if (embedded) {
    return (
      <section className="pk-card">
        <div className="pk-card__head pk-card__head--between">
          <div>
            <span className="pk-card__icon">
              <Crown className="h-3.5 w-3.5" />
            </span>
            <div>
              <h2 className="pk-card__title">{t("Current squad", "የአሁኑ ቡድን")}</h2>
              <p className="pk-card__desc">
                {isMember
                  ? t(
                      "Rate a team mate after the match, or report one to an admin.",
                      "ከጨዋታው በኋላ የቡድን አጋርን ይገምግሙ ወይም ለአስተዳዳሪ ሪፖርት ያድርጉ።",
                    )
                  : t(
                      "Who is already in. Join and you can rate them after the match.",
                      "አስቀድመው የገቡት። ይቀላቀሉ እና ከጨዋታው በኋላ መገምገም ይችላሉ።",
                    )}
              </p>
            </div>
          </div>
          <span className="pk-card__meta">{active.length}</span>
        </div>

        {active.length === 0 ? (
          <div className="pk-empty">
            <p className="pk-empty__title">{t("Nobody in yet", "ገና ማንም አልገባም")}</p>
            <p className="pk-empty__sub">
              {t("The first accepted player shows up here.", "የመጀመሪያው ተቀባይነት ያገኘ ተጫዋች እዚህ ይታያል።")}
            </p>
          </div>
        ) : (
          <div className="grid gap-3 sm:grid-cols-2">{cards}</div>
        )}

        {removed.length > 0 && (
          <div className="mt-5 border-t border-[var(--pk-line)] pt-4">
            <p className="pk-form__eyebrow">
              {t("Removed from this squad", "ከዚህ ቡድን የተወገዱ")} ({removed.length})
            </p>
            <div className="mt-3 grid gap-3 sm:grid-cols-2">
              {removed.map((m) => (
                <div
                  key={m.id}
                  className="rounded-[0.9rem] border border-dashed border-[var(--pk-line-2)] p-3.5 opacity-75"
                >
                  <div className="flex items-center gap-3">
                    <Avatar player={m.player} muted />
                    <div className="min-w-0">
                      <p className="flex items-center gap-1.5 truncate text-sm font-semibold text-[var(--pk-ink-2)]">
                        {m.player?.full_name}
                        <span className="pk-badge pk-badge--muted">{t("Removed", "ተወግዷል")}</span>
                      </p>
                      {m.removal_reason && (
                        <p className="mt-0.5 text-xs text-[var(--pk-faint)]">{m.removal_reason}</p>
                      )}
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}
      </section>
    );
  }

  return (
    <div className="mt-8">
      <h2 className="flex items-center gap-2 text-xl font-bold">
        <Crown className="h-5 w-5 text-pitch" />
        {t("Current squad", "የአሁኑ ቡድን")} ({active.length})
      </h2>

      <div className="mt-4 grid gap-3 sm:grid-cols-2">{cards}</div>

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

/** Console avatar: the photo when there is one, initials in the card ring otherwise. */
function Avatar({ player, muted = false }: { player?: Profile; muted?: boolean }) {
  return (
    <span
      className={cn(
        "grid h-10 w-10 shrink-0 place-items-center overflow-hidden rounded-full text-sm font-bold",
        muted
          ? "bg-[var(--pk-track)] text-[var(--pk-faint)]"
          : "bg-[var(--pk-active)] text-[var(--pk-green)]",
      )}
    >
      {player?.avatar_url ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={player.avatar_url} alt="" className="h-full w-full object-cover" />
      ) : player ? (
        initials(player.full_name)
      ) : (
        "?"
      )}
    </span>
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
  friend,
  embedded,
}: {
  groupId: string;
  member: SquadMember;
  viewerId: string;
  isCaptain: boolean;
  isMember: boolean;
  alreadyRated: boolean;
  myRating: Rating | null;
  friend?: { state: FriendState; id: string | null };
  embedded: boolean;
}) {
  const t = useT();
  const [panel, setPanel] = useState<"rate" | "remove" | "report" | null>(null);

  const isSelf = member.player_id === viewerId;
  const canRate = isMember && !isSelf;
  const canRemove = isCaptain && !isSelf;
  // Squad mates can message each other; anyone signed in can ask to be friends.
  const canChat = (isMember || isCaptain) && !isSelf;

  const actions = (canRate || canRemove || (embedded && !isSelf)) && (
    <div
      className={cn(
        "mt-3 flex flex-wrap gap-1.5 pt-3",
        embedded ? "border-t border-[var(--pk-line)]" : "border-t border-border",
      )}
    >
      {embedded && !isSelf && friend && (
        <FriendButton otherId={member.player_id} state={friend.state} friendshipId={friend.id} />
      )}
      {embedded && canChat && <MessageButton otherId={member.player_id} />}
      {canRate && (
        <>
          <Pill
            embedded={embedded}
            tone="ghost"
            active={panel === "rate"}
            onClick={() => setPanel(panel === "rate" ? null : "rate")}
          >
            <Star className="h-3.5 w-3.5" />
            {alreadyRated ? t("Edit review", "ግምገማ ያርትዑ") : t("Rate", "ይገምግሙ")}
          </Pill>
          <Pill
            embedded={embedded}
            tone="ghost"
            active={panel === "report"}
            onClick={() => setPanel(panel === "report" ? null : "report")}
          >
            <ShieldAlert className="h-3.5 w-3.5" /> {t("Report", "ሪፖርት")}
          </Pill>
        </>
      )}
      {canRemove && (
        <Pill
          embedded={embedded}
          tone="ghost"
          active={panel === "remove"}
          onClick={() => setPanel(panel === "remove" ? null : "remove")}
        >
          <UserMinus className="h-3.5 w-3.5" /> {t("Remove", "አስወግድ")}
        </Pill>
      )}
    </div>
  );

  const panels = (
    <>
      {panel === "rate" && (
        <RateForm groupId={groupId} member={member} myRating={myRating} embedded={embedded} />
      )}
      {panel === "remove" && <RemoveForm groupId={groupId} member={member} embedded={embedded} />}
      {panel === "report" && <ReportForm groupId={groupId} member={member} embedded={embedded} />}
    </>
  );

  if (embedded) {
    return (
      <div className="rounded-[0.9rem] border border-[var(--pk-line)] bg-[var(--pk-input)] p-3.5">
        <div className="flex min-w-0 items-center gap-3">
          <Link href={`/players/${member.player?.username ?? member.player_id}`} className="rounded-full">
            <Avatar player={member.player} />
          </Link>
          <div className="min-w-0">
            <p className="flex items-center gap-1 truncate text-sm font-semibold text-[var(--pk-ink-2)]">
              <Link href={`/players/${member.player?.username ?? member.player_id}`} className="pk-playerlink truncate">
                {member.player?.full_name}
              </Link>
              {isSelf && <span className="pk-badge pk-badge--muted">{t("You", "እርስዎ")}</span>}
              {member.role_in_group === "captain" && (
                <Crown className="h-3.5 w-3.5 text-amber-500" aria-label={t("Captain", "ካፒቴን")} />
              )}
            </p>
            <p className="flex flex-wrap items-center gap-1 text-xs text-[var(--pk-faint)]">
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
        {actions}
        {panels}
      </div>
    );
  }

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
      {actions}
      {panels}
    </Card>
  );
}

/* ---- the two skins of every control, so each form is written once ---- */

function Pill({
  embedded,
  tone,
  active = false,
  className,
  children,
  ...rest
}: {
  embedded: boolean;
  tone: "primary" | "outline" | "ghost";
  active?: boolean;
} & ButtonHTMLAttributes<HTMLButtonElement>) {
  if (!embedded) {
    const variant = tone === "primary" ? "default" : tone;
    return (
      <Button type="button" size="sm" variant={variant} className={className} {...rest}>
        {children}
      </Button>
    );
  }
  return (
    <button
      type="button"
      className={cn(
        "pk-btn pk-btn--sm",
        tone === "primary" ? "pk-btn--primary" : "pk-btn--secondary",
        active && "border-[rgba(34,197,94,0.5)] text-[var(--pk-green)]",
        className,
      )}
      {...rest}
    >
      {children}
    </button>
  );
}

function FieldLabel({
  embedded,
  htmlFor,
  children,
}: {
  embedded: boolean;
  htmlFor: string;
  children: React.ReactNode;
}) {
  return embedded ? (
    <label htmlFor={htmlFor} className="pk-label">
      {children}
    </label>
  ) : (
    <Label htmlFor={htmlFor}>{children}</Label>
  );
}

function FormShell({
  embedded,
  action,
  children,
}: {
  embedded: boolean;
  action: (payload: FormData) => void;
  children: React.ReactNode;
}) {
  return (
    <form
      action={action}
      className={
        embedded
          ? "pk-form mt-3 rounded-[0.8rem] border border-[var(--pk-line)] bg-[var(--pk-card)] p-3"
          : "mt-3 grid gap-3 rounded-lg bg-muted/60 p-3"
      }
    >
      {children}
    </form>
  );
}

function Note({ embedded, children }: { embedded: boolean; children: React.ReactNode }) {
  return embedded ? (
    <p className="pk-help !mt-0">{children}</p>
  ) : (
    <p className="text-xs text-muted-foreground">{children}</p>
  );
}

function RateForm({
  groupId,
  member,
  myRating,
  embedded,
}: {
  groupId: string;
  member: SquadMember;
  myRating: Rating | null;
  embedded: boolean;
}) {
  const t = useT();
  const [state, action, pending] = useActionState(ratePlayer, INITIAL);

  return (
    <FormShell embedded={embedded} action={action}>
      <input type="hidden" name="group_id" value={groupId} />
      <input type="hidden" name="rated_player_id" value={member.player_id} />
      <Feedback state={state} embedded={embedded} />

      <StarInput
        name="attendance_score"
        defaultValue={myRating?.attendance_score ?? 0}
        label={t("Turned up on time", "በሰዓቱ መገኘት")}
        embedded={embedded}
      />
      <StarInput
        name="behavior_score"
        defaultValue={myRating?.behavior_score ?? 0}
        label={t("Behaviour on the pitch", "በሜዳ ላይ ያለ ባህሪ")}
        embedded={embedded}
      />
      <StarInput
        name="teamwork_score"
        defaultValue={myRating?.teamwork_score ?? 0}
        label={t("Teamwork", "የቡድን ስራ")}
        embedded={embedded}
      />
      <StarInput
        name="payment_score"
        defaultValue={myRating?.payment_score ?? 0}
        label={t("Paid their share", "ድርሻቸውን መክፈል")}
        embedded={embedded}
      />

      <div>
        <FieldLabel embedded={embedded} htmlFor={`c-${member.id}`}>
          {t("Note", "ማስታወሻ")}
        </FieldLabel>
        {embedded ? (
          <textarea
            id={`c-${member.id}`}
            name="comment"
            className="pk-input pk-input--area"
            defaultValue={myRating?.comment ?? ""}
            placeholder={t("Anything the next captain should know?", "ቀጣዩ ካፒቴን ማወቅ ያለበት ነገር?")}
          />
        ) : (
          <Textarea
            id={`c-${member.id}`}
            name="comment"
            defaultValue={myRating?.comment ?? ""}
            placeholder={t("Anything the next captain should know?", "ቀጣዩ ካፒቴን ማወቅ ያለበት ነገር?")}
          />
        )}
      </div>

      <Note embedded={embedded}>
        {t(
          "This becomes part of their player rating, which organizers see when they apply to a new group.",
          "ይህ የተጫዋቹ ደረጃ አካል ይሆናል፣ ወደ አዲስ ቡድን ሲያመለክቱ አዘጋጆች ያዩታል።",
        )}
      </Note>

      <div>
        <Pill embedded={embedded} tone="primary" type="submit" disabled={pending}>
          {pending && <Loader2 className="h-4 w-4 animate-spin" />}
          {t("Save review", "ግምገማ አስቀምጥ")}
        </Pill>
      </div>
    </FormShell>
  );
}

function RemoveForm({
  groupId,
  member,
  embedded,
}: {
  groupId: string;
  member: SquadMember;
  embedded: boolean;
}) {
  const t = useT();
  const [state, action, pending] = useActionState(async (_prev: SquadState, fd: FormData): Promise<SquadState> => {
    const res = await removeMember(groupId, member.player_id, String(fd.get("reason") ?? ""));
    return res.ok ? { ok: true, message: t("Player removed.", "ተጫዋቹ ተወግደዋል።") } : { ok: false, error: res.error };
  }, INITIAL);
  const placeholder = t(
    "e.g. Started a fight during the game.",
    "ለምሳሌ በጨዋታው ወቅት ጠብ ጀመሩ።",
  );

  return (
    <FormShell embedded={embedded} action={action}>
      <input type="hidden" name="group_id" value={groupId} />
      <input type="hidden" name="player_id" value={member.player_id} />
      <Feedback state={state} embedded={embedded} />

      <div>
        <FieldLabel embedded={embedded} htmlFor={`rm-${member.id}`}>
          {t("Why are they leaving the squad?", "ለምን ከቡድኑ እየወጡ ነው?")}
        </FieldLabel>
        {embedded ? (
          <textarea
            id={`rm-${member.id}`}
            name="reason"
            required
            className="pk-input pk-input--area"
            placeholder={placeholder}
          />
        ) : (
          <Textarea id={`rm-${member.id}`} name="reason" required placeholder={placeholder} />
        )}
      </div>

      <div>
        <Pill embedded={embedded} tone="outline" type="submit" disabled={pending}>
          {pending && <Loader2 className="h-4 w-4 animate-spin" />}
          <UserMinus className="h-4 w-4" /> {t("Remove from squad", "ከቡድኑ አስወግድ")}
        </Pill>
      </div>
    </FormShell>
  );
}

function ReportForm({
  groupId,
  member,
  embedded,
}: {
  groupId: string;
  member: SquadMember;
  embedded: boolean;
}) {
  const t = useT();
  const [state, action, pending] = useActionState(reportPlayer, INITIAL);
  const placeholder = t("e.g. Punched another player", "ለምሳሌ ሌላ ተጫዋች መታ");

  return (
    <FormShell embedded={embedded} action={action}>
      <input type="hidden" name="group_id" value={groupId} />
      <input type="hidden" name="reported_player_id" value={member.player_id} />
      <Feedback state={state} embedded={embedded} />

      <div>
        <FieldLabel embedded={embedded} htmlFor={`rr-${member.id}`}>
          {t("What happened?", "ምን ተፈጠረ?")}
        </FieldLabel>
        {embedded ? (
          <input
            id={`rr-${member.id}`}
            name="reason"
            required
            className="pk-input"
            placeholder={placeholder}
          />
        ) : (
          <Input id={`rr-${member.id}`} name="reason" required placeholder={placeholder} />
        )}
      </div>
      <div>
        <FieldLabel embedded={embedded} htmlFor={`rd-${member.id}`}>
          {t("Details", "ዝርዝር")}
        </FieldLabel>
        {embedded ? (
          <textarea id={`rd-${member.id}`} name="description" className="pk-input pk-input--area" />
        ) : (
          <Textarea id={`rd-${member.id}`} name="description" />
        )}
      </div>

      <Note embedded={embedded}>
        {t(
          "Serious incidents go to a Kuas Meda admin, who decides whether to warn or ban the player.",
          "ከባድ ክስተቶች ወደ Kuas Meda አስተዳዳሪ ይሄዳሉ፣ እሱም ተጫዋቹን ማስጠንቀቅ ወይም ማገድ እንዳለበት ይወስናል።",
        )}
      </Note>

      <div>
        <Pill embedded={embedded} tone="outline" type="submit" disabled={pending}>
          {pending ? (
            <Loader2 className="h-4 w-4 animate-spin" />
          ) : (
            <Send className="h-4 w-4" />
          )}
          {t("Send to admin", "ለአስተዳዳሪ ላክ")}
        </Pill>
      </div>
    </FormShell>
  );
}

function Feedback({ state, embedded }: { state: SquadState; embedded: boolean }) {
  if (state.error) {
    return embedded ? (
      <p role="alert" className="pk-alert flex items-start gap-1.5">
        <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" /> {state.error}
      </p>
    ) : (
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
      <p
        className={cn(
          "flex items-start gap-1.5 text-sm",
          embedded ? "text-emerald-500" : "text-emerald-700 dark:text-emerald-400",
        )}
      >
        <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" /> {state.message}
      </p>
    );
  }
  return null;
}
