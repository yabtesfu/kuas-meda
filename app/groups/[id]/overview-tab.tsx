"use client";

import { FriendsLink } from "@/components/player/friends-panel";
import Link from "next/link";
import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import {
  Banknote,
  BellRing,
  CalendarClock,
  CalendarDays,
  CalendarPlus,
  Check,
  ChevronDown,
  CircleCheck,
  Clock,
  Crown,
  Hourglass,
  LayoutGrid,
  Loader2,
  LogOut,
  MapPin,
  MoreHorizontal,
  Pencil,
  Phone,
  Shield,
  ShieldCheck,
  Shirt,
  Signal,
  Trash2,
  UserPlus,
  X,
} from "lucide-react";
import { ApplyToGroup } from "@/components/apply-to-group";
import { FriendButton, MessageButton } from "@/components/player/chat-buttons";
import { FriendRow } from "@/components/player/friends";
import { SKILL_LABEL } from "@/components/group-card";
import { POSITION_LABEL, PositionsNeededField } from "@/components/player/positions-needed";
import { fmtKm, kmTo, usePlayerLocation } from "@/components/player/player-location";
import {
  bookMatch,
  cancelInvite,
  cancelMatch,
  deleteGroup,
  inviteToGroup,
  leaveGroup,
  remindCallup,
  removeMember,
  respondToMatch,
  setMemberRole,
  transferOwnership,
  updateGroup,
  withdrawApplication,
} from "@/app/groups/actions";
import { groupErrorCopy } from "@/lib/groups/errors";
import { useLanguage } from "@/lib/i18n";
import { computeMatchBreakdown, computeMatchScore } from "@/lib/match-score";
import { cn, formatBirr, initials } from "@/lib/utils";
import { POSITIONS, type GroupMember, type Position, type Profile } from "@/types/database";
import type { GroupTab, GroupTabsProps } from "./group-tabs";

type Panel = null | "invite" | "book" | "edit" | "delete" | "leave";

/** Runs a group action and words its refusal. */
function useAct() {
  const { lang, t } = useLanguage();
  const router = useRouter();
  const [pending, start] = useTransition();
  const [error, setError] = useState<string | null>(null);
  const run = (fn: () => Promise<{ ok: boolean; error?: string }>, done?: () => void) =>
    start(async () => {
      setError(null);
      const res = await fn();
      if (res.ok) {
        done?.();
        router.refresh();
      } else setError(groupErrorCopy(res.error, t, lang));
    });
  return { pending, error, run, setError };
}

export function OverviewTab(props: GroupTabsProps & { onTab: (tab: GroupTab) => void }) {
  const { lang, t } = useLanguage();
  const { page, viewer, callups } = props;
  const { group, role } = page;
  const manager = role === "captain" || role === "admin";
  const owner = role === "captain";
  const deleted = group.status === "deleted";
  const next = page.upcoming[0] ?? null;
  const nextCall = next ? callups[next.id] : null;
  const [panel, setPanel] = useState<Panel>(null);
  const [showMembers, setShowMembers] = useState(manager);
  const act = useAct();
  const toggle = (p: Panel) => {
    act.setError(null);
    setPanel((cur) => (cur === p ? null : p));
  };

  const day = (iso: string) =>
    new Date(`${iso}T12:00:00Z`).toLocaleDateString("en-US", {
      weekday: "long",
      month: "short",
      day: "numeric",
      timeZone: "UTC",
    });
  const shortDay = (iso: string) =>
    new Date(`${iso}T12:00:00Z`).toLocaleDateString("en-US", { weekday: "short", month: "short", day: "numeric", timeZone: "UTC" });
  const members = page.members
    .filter((m) => m.status === "active")
    .sort((a, b) => rank(a) - rank(b) || (a.player?.full_name ?? "").localeCompare(b.player?.full_name ?? ""));
  const captain = members.find((m) => m.role_in_group === "captain");
  const others = members.filter((m) => m !== captain);
  const skill = SKILL_LABEL[group.skill_level] ? t(SKILL_LABEL[group.skill_level]) : group.skill_level;
  const spots = Math.max(0, group.max_players - group.current_players);
  const field = next?.field ?? group.field;
  const needs = POSITIONS.filter((p) => (group.positions_needed?.[p] ?? 0) > 0);
  const mine = (p: Position) => p === viewer.preferred_position || p === viewer.secondary_position;

  // What a member or the owner can do here; it sits in the side card.
  const manage =
    !deleted && role ? (
      <>
        <div className="pk-gp__actions">
          {manager && (
            <>
              <button type="button" className={cn("pk-btn pk-btn--sm", panel === "book" ? "pk-btn--primary" : "pk-btn--secondary")} aria-expanded={panel === "book"} onClick={() => toggle("book")}>
                <CalendarPlus className="h-3.5 w-3.5" />
                {t("Book a match")}
              </button>
              <button type="button" className={cn("pk-btn pk-btn--sm", panel === "invite" ? "pk-btn--primary" : "pk-btn--secondary")} aria-expanded={panel === "invite"} onClick={() => toggle("invite")}>
                <UserPlus className="h-3.5 w-3.5" />
                {t("Invite friends")}
              </button>
            </>
          )}
          {owner && (
            <button type="button" className={cn("pk-btn pk-btn--sm", panel === "edit" ? "pk-btn--primary" : "pk-btn--secondary")} aria-expanded={panel === "edit"} onClick={() => toggle("edit")}>
              <Pencil className="h-3.5 w-3.5" />
              {t("Edit")}
            </button>
          )}
          {role && !owner && (
            <button type="button" className="pk-btn pk-btn--sm pk-btn--secondary" aria-expanded={panel === "leave"} onClick={() => toggle("leave")}>
              <LogOut className="h-3.5 w-3.5" />
              {t("Leave group")}
            </button>
          )}
          {owner && (
            <button type="button" className="pk-btn pk-btn--sm pk-btn--secondary pk-gp__danger" aria-expanded={panel === "delete"} onClick={() => toggle("delete")}>
              <Trash2 className="h-3.5 w-3.5" />
              {t("Delete group")}
            </button>
          )}
        </div>

        {panel === "book" && <BookPanel {...props} act={act} onDone={() => setPanel(null)} />}
        {panel === "invite" && <InvitePanel {...props} />}
        {panel === "edit" && <EditPanel group={group} act={act} onDone={() => setPanel(null)} />}
        {panel === "leave" && (
          <div className="pk-gp__panel">
            <p className="pk-help !mt-0">
              {t(
                "You can join another group once you leave. Any dues you owe here must be paid first.",
              )}
            </p>
            <button type="button" className="pk-btn pk-btn--sm pk-btn--danger" disabled={act.pending} onClick={() => act.run(() => leaveGroup(group.id))}>
              {act.pending && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
              {t("Leave the group")}
            </button>
          </div>
        )}
        {panel === "delete" && <DeletePanel title={group.title} groupId={group.id} act={act} />}
        {act.error && <p className="pk-fd__error" role="alert">{act.error}</p>}
      </>
    ) : null;

  return (
    <div className="pk-gd">
      <div className="pk-gd__top">
        <dl className="pk-gd__facts">
          <div>
            <CalendarDays aria-hidden />
            <dt className="sr-only">{t("When")}</dt>
            <dd>
              <b>{next?.slot ? shortDay(next.slot.date) : t("No match booked")}</b>
              <small>
                {next?.slot
                  ? `${next.slot.start_time.slice(0, 5)} ${t("to")} ${next.slot.end_time.slice(0, 5)}`
                  : t("The owner books matches")}
              </small>
            </dd>
          </div>
          <div>
            <MapPin aria-hidden />
            <dt className="sr-only">{t("Where")}</dt>
            <dd>
              <b>
                <Link href={`/fields/${field?.id ?? group.field_id}`} className="pk-playerlink">
                  {field?.name ?? t("Field")}
                </Link>
              </b>
              <small>{field?.sub_city}</small>
            </dd>
          </div>
          <div>
            <Shirt aria-hidden />
            <dt className="sr-only">{t("Format and level")}</dt>
            <dd>
              <b>{field?.field_type ?? t("Any size")}</b>
              <small>{skill}</small>
            </dd>
          </div>
          <div>
            <Banknote aria-hidden />
            <dt className="sr-only">{t("Price")}</dt>
            <dd>
              <b>{formatBirr(group.price_per_player)}</b>
              <small>{t("Per player")}</small>
            </dd>
          </div>
        </dl>

        {/* ---- the players ---- */}
        <section className="pk-card pk-gd__players" aria-labelledby="gd-players">
          <div className="pk-gd__sechead">
            <h2 id="gd-players" className="pk-gd__sectitle">{t("Players")}</h2>
            <span className="pk-gd__tally">
              <b>
                {group.current_players} / {group.max_players}
              </b>
              {spots > 0 && !deleted ? ` · ${t(`${spots} spot${spots === 1 ? "" : "s"} open`)}` : ""}
            </span>
          </div>
          <div className="pk-gd__squad">
            {captain && (
              <Link href={playerHref(captain)} className="pk-gd__cap">
                <span className="pk-gd__av is-cap">
                  <Crown className="pk-gd__crown" aria-hidden />
                  <Face member={captain} />
                </span>
                <b>{firstName(captain)}</b>
                <small>{t("Captain")}</small>
              </Link>
            )}
            {others.length > 0 && (
              <>
                <span className="pk-gd__rule" aria-hidden />
                <span className="pk-gd__faces">
                  {others.slice(0, FACES).map((m) => (
                    <Link key={m.id} href={playerHref(m)} className="pk-gd__av" title={m.player?.full_name} aria-label={m.player?.full_name ?? t("Player")}>
                      <Face member={m} />
                    </Link>
                  ))}
                  {others.length > FACES && (
                    <button
                      type="button"
                      className="pk-gd__av pk-gd__extra"
                      aria-expanded={showMembers}
                      aria-controls="gd-members"
                      aria-label={t(`Show all ${members.length} players`)}
                      onClick={() => setShowMembers(true)}
                    >
                      +{others.length - FACES}
                    </button>
                  )}
                </span>
              </>
            )}
          </div>
          <button type="button" className="pk-gp__more" aria-expanded={showMembers} aria-controls="gd-members" onClick={() => setShowMembers((v) => !v)}>
            {showMembers ? t("Hide the list") : t("See everyone")}
          </button>
          {showMembers && (
            <div id="gd-members">
              <div className="pk-friends pk-gp__members">
                {members.map((m) => (
                  <MemberRow
                    key={m.id}
                    member={m}
                    viewer={viewer}
                    groupId={group.id}
                    viewerRole={role}
                    friendStates={props.friendStates}
                    phone={page.phones?.[m.player_id]}
                    // can_message: squad mates, friends, or an applicant and the owner.
                    canMessage={
                      !!role ||
                      props.friendStates[m.player_id]?.state === "friends" ||
                      (m.role_in_group === "captain" && props.myApplication?.status === "pending")
                    }
                  />
                ))}
              </div>
            </div>
          )}
        </section>

        {needs.length > 0 && (
          <section className="pk-card pk-gd__needs" aria-labelledby="gd-needs">
            <h2 id="gd-needs" className="pk-gd__sectitle">{t("Positions needed")}</h2>
            <ul className="pk-gd__chips">
              {needs.map((p) => (
                <li key={p} className={cn("pk-gd__need", mine(p) && "is-mine")}>
                  {t(`${POSITION_LABEL[p]} (${group.positions_needed?.[p]})`)}
                  {mine(p) && <span className="sr-only">{t(", one of your positions")}</span>}
                </li>
              ))}
            </ul>
          </section>
        )}
      </div>

      <aside className="pk-gd__side">
        <DecisionCard {...props} manage={manage} />
      </aside>

      <div className="pk-gd__rest">
        {role && (
          <section className="pk-card">
            <div className="pk-card__head pk-card__head--between">
              <div>
                <span className="pk-card__icon">
                  <CalendarClock className="h-3.5 w-3.5" />
                </span>
                <div>
                  <h2 className="pk-card__title">{t("Next match")}</h2>
                  <p className="pk-card__desc">
                    {next?.slot
                      ? `${day(next.slot.date)} · ${next.slot.start_time.slice(0, 5)} ${t("to")} ${next.slot.end_time.slice(0, 5)}`
                      : t("No match booked yet")}
                  </p>
                </div>
              </div>
              {next?.booking && (
                <span className={cn("pk-badge", next.booking.status === "approved" ? "pk-badge--success" : "pk-badge--warning")}>
                  {next.booking.status === "approved" ? t("Confirmed") : t("Waiting for the field")}
                </span>
              )}
            </div>

            {next && nextCall ? (
              <>
                <p className="pk-gp__line">
                  <MapPin className="h-4 w-4" aria-hidden />
                  <Link href={`/fields/${next.field?.id ?? group.field_id}`} className="pk-playerlink">
                    {next.field?.name ?? group.field?.name}
                  </Link>
                  <span>·</span>
                  <span>
                    {t(
                      `${nextCall.inCount} in, ${nextCall.outCount} out, ${Math.max(0, nextCall.memberCount - nextCall.inCount - nextCall.outCount)} not answered`,
                    )}
                  </span>
                </p>
                <div className="pk-gp__row">
                  {role && !nextCall.started && (
                    <span className="inline-flex gap-2" role="group" aria-label={t("Are you coming?")}>
                      <button
                        type="button"
                        className={cn("pk-btn pk-btn--sm", nextCall.mine === "in" ? "pk-btn--primary" : "pk-btn--secondary")}
                        aria-pressed={nextCall.mine === "in"}
                        disabled={act.pending}
                        onClick={() => act.run(() => respondToMatch(group.id, next.id, "in"))}
                      >
                        <Check className="h-3.5 w-3.5" />
                        {t("I'm in")}
                      </button>
                      <button
                        type="button"
                        className={cn("pk-btn pk-btn--sm", nextCall.mine === "out" ? "pk-btn--danger" : "pk-btn--secondary")}
                        aria-pressed={nextCall.mine === "out"}
                        disabled={act.pending}
                        onClick={() => act.run(() => respondToMatch(group.id, next.id, "out"))}
                      >
                        <X className="h-3.5 w-3.5" />
                        {t("I'm out")}
                      </button>
                    </span>
                  )}
                  {manager && !nextCall.started && (
                    <>
                      {nextCall.memberCount - nextCall.inCount - nextCall.outCount > 0 && (
                        <button type="button" className="pk-ghostbtn" disabled={act.pending} onClick={() => act.run(() => remindCallup(group.id, next.id))}>
                          <BellRing className="h-3.5 w-3.5" />
                          {t("Remind the rest")}
                        </button>
                      )}
                      <button type="button" className="pk-ghostbtn" disabled={act.pending} onClick={() => act.run(() => cancelMatch(group.id, next.id))}>
                        {t("Cancel match")}
                      </button>
                    </>
                  )}
                </div>
              </>
            ) : (
              <p className="pk-help !mt-1">
                {manager
                  ? t("Book a slot below and everyone in the group gets the call up.")
                  : t("The owner or an admin books the group's matches.")}
              </p>
            )}
            {page.upcoming.length > 1 && (
              <button type="button" className="pk-gp__more" onClick={() => props.onTab("matches")}>
                {t(`${page.upcoming.length - 1} more booked`)} <span aria-hidden>→</span>
              </button>
            )}
          </section>

        )}

        {group.description && (
          <section className="pk-card">
            <h2 className="pk-gd__sectitle">{t("About this group")}</h2>
            <p className="pk-gp__about !mb-0 mt-2">{group.description}</p>
          </section>
        )}
      </div>
    </div>
  );
}

const rank = (m: GroupMember) => (m.role_in_group === "captain" ? 0 : m.role_in_group === "admin" ? 1 : 2);
/** Faces drawn beside the captain before the rest fold into a count. */
const FACES = 5;
type Member = GroupMember & { player?: Profile };
const playerHref = (m: Member) => `/players/${m.player?.username ?? m.player_id}`;
const firstName = (m: Member) => (m.player?.full_name ?? "").split(" ")[0];

function Face({ member }: { member: Member }) {
  return member.player?.avatar_url ? (
    // eslint-disable-next-line @next/next/no-img-element
    <img src={member.player.avatar_url} alt="" />
  ) : (
    <>{initials(member.player?.full_name ?? "?")}</>
  );
}

/**
 * How the group fits the viewer and the one action their state allows; for a
 * member or the owner, their place in it and what they can do.
 */
function DecisionCard({
  page,
  viewer,
  myApplication,
  otherGroupId,
  prefs,
  manage,
}: GroupTabsProps & { manage: React.ReactNode }) {
  const { t } = useLanguage();
  const router = useRouter();
  const [withdrawing, startWithdraw] = useTransition();
  const loc = usePlayerLocation();
  const { group, role } = page;
  const next = page.upcoming[0] ?? null;
  const field = group.field;

  if (group.status === "deleted") {
    return (
      <section className="pk-card pk-gd__decide">
        <p className="pk-gd__state is-off">{t("This group closed down")}</p>
      </section>
    );
  }

  if (role) {
    return (
      <section className="pk-card pk-gd__decide">
        <p className="pk-gd__state is-in">
          <CircleCheck aria-hidden />
          {role === "captain" ? t("You own this group") : role === "admin" ? t("You're an admin here") : t("You're in")}
        </p>
        {manage}
      </section>
    );
  }

  const km =
    loc?.point && field?.latitude != null && field?.longitude != null ? kmTo(loc.point, field.latitude, field.longitude) : null;
  const ctx = { km, prefs, startTime: next?.slot?.start_time ?? null, field };
  const b = computeMatchBreakdown(viewer, group, ctx);
  const score = computeMatchScore(viewer, group, ctx);
  const grade = (v: number) => (v >= 95 ? t("Excellent") : v >= 80 ? t("Good") : v >= 60 ? t("Close") : t("A stretch"));
  const cells: { icon: typeof Signal; label: string; value: string }[] = [
    { icon: Signal, label: t("Skill match"), value: grade(b.skill) },
  ];
  if (b.distance != null)
    cells.push({ icon: MapPin, label: t("Distance"), value: km != null ? fmtKm(km) : b.distance >= 85 ? t("In your areas") : t("Outside your areas") });
  if (b.availability != null) cells.push({ icon: Clock, label: t("Time fit"), value: b.availability >= 100 ? t("Excellent") : t("Outside your times") });
  if (b.position != null)
    cells.push({ icon: Shirt, label: t("Position"), value: b.position >= 100 ? t("Needed") : b.position >= 75 ? t("Your second") : t("Not needed") });
  if (b.format != null) cells.push({ icon: LayoutGrid, label: t("Field size"), value: b.format >= 100 ? t("Your size") : t("Not your size") });
  cells.push({ icon: ShieldCheck, label: t("Your reliability"), value: `${b.reliability}%` });
  const missing = b.distance == null || (next && b.availability == null);

  const full = group.current_players >= group.max_players;
  let action: React.ReactNode;
  if (otherGroupId) {
    action = (
      <>
        <Link href={`/groups/${otherGroupId}`} className="pk-btn pk-btn--secondary pk-btn--block">
          {t("Open your group")}
        </Link>
        <p className="pk-help text-center">{t("You're in another group. Leave it to join this one.")}</p>
      </>
    );
  } else if (myApplication?.status === "pending") {
    action = (
      <>
        <p className="pk-gd__state is-wait">
          <Hourglass aria-hidden />
          {t("Application pending")}
        </p>
        <p className="pk-help text-center">{t("The owner answers it. You'll get a notification either way.")}</p>
        <button
          type="button"
          className="pk-ghostbtn mx-auto"
          disabled={withdrawing}
          onClick={() =>
            startWithdraw(async () => {
              await withdrawApplication(myApplication.id);
              router.refresh();
            })
          }
        >
          {withdrawing && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
          {t("Withdraw application")}
        </button>
      </>
    );
  } else if (group.status !== "recruiting") {
    action = <p className="pk-gd__state is-off">{t("Not taking applications")}</p>;
  } else if (full) {
    action = (
      <>
        <p className="pk-gd__state is-off">{t("Group full")}</p>
        <button type="button" className="pk-btn pk-btn--secondary pk-btn--block" disabled>
          {t("Join waitlist")}
        </button>
        <p className="pk-help text-center">{t("Waitlists open soon. Until then, check back when a spot frees up.")}</p>
      </>
    );
  } else {
    action = <ApplyToGroup groupId={group.id} full={false} embedded />;
  }

  return (
    <section className="pk-card pk-gd__decide" aria-labelledby="gd-match">
      <div className="pk-gd__sechead">
        <h2 id="gd-match" className="pk-gd__sectitle">{t("Your match")}</h2>
        <span className="pk-gd__score">{t(`${score}% match`)}</span>
      </div>
      <ul className="pk-gd__fit">
        {cells.map(({ icon: Icon, label, value }) => (
          <li key={label}>
            <Icon aria-hidden />
            <span>
              <small>{label}</small>
              <b>{value}</b>
            </span>
          </li>
        ))}
      </ul>
      {missing && (
        <p className="pk-help">
          {t("Share your location and set your play times to see more. ")}
          <Link href="/settings?tab=football" className="pk-playerlink">
            {t("Football preferences")}
          </Link>
        </p>
      )}
      <div className="pk-gd__act">{action}</div>
    </section>
  );
}

function MemberRow({
  member,
  viewer,
  groupId,
  viewerRole,
  friendStates,
  phone,
  canMessage,
}: {
  member: GroupMember & { player?: Profile };
  viewer: Profile;
  groupId: string;
  viewerRole: GroupTabsProps["page"]["role"];
  friendStates: GroupTabsProps["friendStates"];
  /** Present only when the database lets the viewer read it. */
  phone?: string;
  canMessage: boolean;
}) {
  const { t } = useLanguage();
  const [open, setOpen] = useState(false);
  const [reason, setReason] = useState("");
  const act = useAct();
  const self = member.player_id === viewer.id;
  const owner = viewerRole === "captain";
  const canRemove = !self && member.role_in_group !== "captain" && (owner || (viewerRole === "admin" && member.role_in_group === "player"));
  const canRole = owner && !self && member.role_in_group !== "captain";
  const player = member.player ?? ({ id: member.player_id, full_name: t("Player"), username: null, avatar_url: null, reliability_score: 0 } as unknown as Profile);
  const badge =
    member.role_in_group === "captain" ? (
      <span className="pk-badge pk-badge--warning">
        <Crown className="h-3 w-3" />
        {t("Owner")}
      </span>
    ) : member.role_in_group === "admin" ? (
      <span className="pk-badge pk-badge--muted">
        <Shield className="h-3 w-3" />
        {t("Admin")}
      </span>
    ) : null;
  const fs = friendStates[member.player_id];

  return (
    <div className="pk-gp__member">
      <FriendRow player={player}>
        {badge}
        {self ? (
          <span className="pk-badge pk-badge--muted">{t("You")}</span>
        ) : (
          <>
            {phone && (
              <a href={`tel:${phone}`} className="pk-btn pk-btn--secondary pk-btn--sm" aria-label={t(`Call ${player.full_name}`)}>
                <Phone className="h-3.5 w-3.5" />
                {phone}
              </a>
            )}
            {canMessage && <MessageButton otherId={member.player_id} className="pk-btn pk-btn--secondary pk-btn--sm" />}
            {fs && fs.state !== "friends" && <FriendButton otherId={member.player_id} state={fs.state} friendshipId={fs.id} />}
          </>
        )}
        {(canRemove || canRole) && (
          <button type="button" className="pk-roundbtn pk-roundbtn--sm" aria-expanded={open} aria-label={t("Manage member")} onClick={() => setOpen((v) => !v)}>
            <MoreHorizontal className="h-4 w-4" />
          </button>
        )}
      </FriendRow>
      {open && (
        <div className="pk-gp__panel">
          {canRole && (
            <div className="pk-gp__row">
              {member.role_in_group === "admin" ? (
                <>
                  <button type="button" className="pk-btn pk-btn--sm pk-btn--secondary" disabled={act.pending} onClick={() => act.run(() => setMemberRole(groupId, member.player_id, "player"))}>
                    {t("Remove admin")}
                  </button>
                  <button type="button" className="pk-btn pk-btn--sm pk-btn--secondary" disabled={act.pending} onClick={() => act.run(() => transferOwnership(groupId, member.player_id))}>
                    <Crown className="h-3.5 w-3.5" />
                    {t("Hand over ownership")}
                  </button>
                </>
              ) : (
                <button type="button" className="pk-btn pk-btn--sm pk-btn--secondary" disabled={act.pending} onClick={() => act.run(() => setMemberRole(groupId, member.player_id, "admin"))}>
                  <Shield className="h-3.5 w-3.5" />
                  {t("Make admin")}
                </button>
              )}
            </div>
          )}
          {canRemove && (
            <div className="grid gap-2">
              <label className="pk-label" htmlFor={`rm-${member.id}`}>
                {t("Why are they leaving the group? They see this.")}
              </label>
              <textarea id={`rm-${member.id}`} className="pk-input pk-input--area" value={reason} onChange={(e) => setReason(e.target.value)} maxLength={300} />
              <div>
                <button type="button" className="pk-btn pk-btn--sm pk-btn--danger" disabled={act.pending || !reason.trim()} onClick={() => act.run(() => removeMember(groupId, member.player_id, reason))}>
                  {act.pending && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
                  {t("Remove from the group")}
                </button>
              </div>
            </div>
          )}
          {act.error && <p className="pk-fd__error" role="alert">{act.error}</p>}
        </div>
      )}
    </div>
  );
}

function BookPanel({
  page,
  bookFields,
  act,
  onDone,
}: GroupTabsProps & { act: ReturnType<typeof useAct>; onDone: () => void }) {
  const { lang, t } = useLanguage();
  const { group } = page;
  const fields = [...bookFields].sort((a, b) => Number(b.id === group.field_id) - Number(a.id === group.field_id));
  const [fieldId, setFieldId] = useState(fields[0]?.id ?? "");
  const slots = fields.find((f) => f.id === fieldId)?.slots ?? [];
  const [slotId, setSlotId] = useState("");
  const day = (iso: string) =>
    new Date(`${iso}T12:00:00Z`).toLocaleDateString("en-US", { weekday: "short", month: "short", day: "numeric", timeZone: "UTC" });

  if (fields.length === 0) {
    return <p className="pk-help">{t("No field has an open slot right now.")}</p>;
  }
  return (
    <div className="pk-gp__panel pk-gp__book">
      <div>
        <label className="pk-label" htmlFor="book-field">{t("Field")}</label>
        <div className="relative">
          <select id="book-field" className="pk-input appearance-none !pr-9" value={fieldId} onChange={(e) => { setFieldId(e.target.value); setSlotId(""); }}>
            {fields.map((f) => (
              <option key={f.id} value={f.id}>
                {f.name} · {f.sub_city}
              </option>
            ))}
          </select>
          <ChevronDown className="pointer-events-none absolute right-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[var(--pk-faint)]" />
        </div>
      </div>
      <div>
        <label className="pk-label" htmlFor="book-slot">{t("Slot")}</label>
        <div className="relative">
          <select id="book-slot" className="pk-input appearance-none !pr-9" value={slotId} onChange={(e) => setSlotId(e.target.value)}>
            <option value="">{slots.length ? t("Pick a slot") : t("No open slots on this field")}</option>
            {slots.map((s) => (
              <option key={s.id} value={s.id}>
                {day(s.date)} · {s.start_time.slice(0, 5)} {t("to")} {s.end_time.slice(0, 5)} · {formatBirr(s.price)}
              </option>
            ))}
          </select>
          <ChevronDown className="pointer-events-none absolute right-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[var(--pk-faint)]" />
        </div>
      </div>
      <p className="pk-help !mt-0">
        {t("The field's operator confirms the booking. Everyone in the group gets the call up now.")}
      </p>
      <div>
        <button type="button" className="pk-btn pk-btn--sm pk-btn--primary" disabled={!slotId || act.pending} onClick={() => act.run(() => bookMatch(group.id, slotId), onDone)}>
          {act.pending && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
          {t("Book this match")}
        </button>
      </div>
    </div>
  );
}

function InvitePanel({ page, inviteFriends }: GroupTabsProps) {
  const { lang, t } = useLanguage();
  const router = useRouter();
  const [busy, start] = useTransition();
  const [error, setError] = useState<string | null>(null);
  const [sent, setSent] = useState<Record<string, boolean>>({});
  const invites = new Map(page.invites.map((i) => [i.player_id, i.id]));
  const run = (fn: () => Promise<{ ok: boolean; error?: string }>, id: string, value: boolean) =>
    start(async () => {
      setError(null);
      const res = await fn();
      if (res.ok) {
        setSent((s) => ({ ...s, [id]: value }));
        router.refresh();
      } else setError(groupErrorCopy(res.error, t, lang));
    });

  if (inviteFriends.length === 0) {
    return (
      <p className="pk-help">
        {t("Invites go to your friends. ")}
        <FriendsLink className="pk-playerlink">{t("Find friends")}</FriendsLink>
      </p>
    );
  }
  return (
    <div className="pk-gp__panel">
      <div className="pk-friends">
        {inviteFriends.map(({ player, inGroup, invited }) => {
          const isInvited = sent[player.id] ?? invited;
          const inviteId = invites.get(player.id);
          return (
            <FriendRow key={player.id} player={player}>
              {inGroup === "this" ? (
                <span className="pk-badge pk-badge--success">{t("Member")}</span>
              ) : inGroup === "other" ? (
                <span className="pk-badge pk-badge--muted">{t("In a group")}</span>
              ) : isInvited ? (
                <button type="button" className="pk-btn pk-btn--sm pk-btn--secondary" disabled={busy || !inviteId} title={t("Cancel invite")} onClick={() => inviteId && run(() => cancelInvite(page.group.id, inviteId), player.id, false)}>
                  {t("Invited")}
                </button>
              ) : (
                <button type="button" className="pk-btn pk-btn--sm pk-btn--primary" disabled={busy} onClick={() => run(() => inviteToGroup(page.group.id, player.id), player.id, true)}>
                  <UserPlus className="h-3.5 w-3.5" />
                  {t("Invite")}
                </button>
              )}
            </FriendRow>
          );
        })}
      </div>
      {error && <p className="pk-fd__error" role="alert">{error}</p>}
    </div>
  );
}

function EditPanel({
  group,
  act,
  onDone,
}: {
  group: GroupTabsProps["page"]["group"];
  act: ReturnType<typeof useAct>;
  onDone: () => void;
}) {
  const { t } = useLanguage();
  return (
    <form
      className="pk-gp__panel grid gap-3"
      onSubmit={(e) => {
        e.preventDefault();
        const fd = new FormData(e.currentTarget);
        act.run(() => updateGroup(group.id, fd), onDone);
      }}
    >
      <div>
        <label className="pk-label" htmlFor="ed-title">{t("Name")}</label>
        <input id="ed-title" name="title" className="pk-input" defaultValue={group.title} required maxLength={80} />
      </div>
      <div>
        <label className="pk-label" htmlFor="ed-about">{t("About")}</label>
        <textarea id="ed-about" name="description" className="pk-input pk-input--area" defaultValue={group.description ?? ""} maxLength={500} />
      </div>
      <div className="grid gap-3 sm:grid-cols-2">
        <div>
          <label className="pk-label" htmlFor="ed-skill">{t("Level")}</label>
          <div className="relative">
            <select id="ed-skill" name="skill_level" className="pk-input appearance-none !pr-9" defaultValue={group.skill_level}>
              {Object.entries(SKILL_LABEL).map(([k, v]) => (
                <option key={k} value={k}>
                  {t(v)}
                </option>
              ))}
            </select>
            <ChevronDown className="pointer-events-none absolute right-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[var(--pk-faint)]" />
          </div>
        </div>
        <div>
          <label className="pk-label" htmlFor="ed-max">{t("Max players")}</label>
          <input id="ed-max" name="max_players" type="number" min={Math.max(2, group.current_players)} max={40} className="pk-input" defaultValue={group.max_players} />
        </div>
      </div>
      <PositionsNeededField initial={group.positions_needed} />
      <label className="pk-switchrow">
        <span className="min-w-0">
          <span className="pk-switchrow__label">{t("Accepting applications")}</span>
          <span className="pk-help">{t("Off keeps the group out of new players' way. Invites still work.")}</span>
        </span>
        <input type="checkbox" name="recruiting" defaultChecked={group.status === "recruiting"} className="pk-gp__check" />
      </label>
      <div>
        <button type="submit" className="pk-btn pk-btn--sm pk-btn--primary" disabled={act.pending}>
          {act.pending && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
          {t("Save")}
        </button>
      </div>
    </form>
  );
}

function DeletePanel({ title, groupId, act }: { title: string; groupId: string; act: ReturnType<typeof useAct> }) {
  const { t } = useLanguage();
  const [typed, setTyped] = useState("");
  return (
    <div className="pk-gp__panel grid gap-2">
      <p className="pk-help !mt-0">
        {t(
          "Everyone is freed, booked matches are cancelled and the chat becomes read only. This can't be undone.",
        )}
      </p>
      <label className="pk-label" htmlFor="del-title">
        {t(`Type ${title} to confirm`)}
      </label>
      <input id="del-title" className="pk-input" value={typed} onChange={(e) => setTyped(e.target.value)} autoComplete="off" />
      <div>
        <button type="button" className="pk-btn pk-btn--sm pk-btn--danger" disabled={act.pending || typed.trim() !== title.trim()} onClick={() => act.run(() => deleteGroup(groupId, typed))}>
          {act.pending && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
          {t("Delete the group")}
        </button>
      </div>
    </div>
  );
}

