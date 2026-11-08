"use client";

import Link from "next/link";
import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import {
  BellRing,
  CalendarClock,
  CalendarPlus,
  Check,
  ChevronDown,
  Crown,
  Info,
  Loader2,
  LogOut,
  MapPin,
  MoreHorizontal,
  Pencil,
  Phone,
  Shield,
  Trash2,
  UserPlus,
  Users,
  X,
} from "lucide-react";
import { ApplyToGroup } from "@/components/apply-to-group";
import { FriendButton, MessageButton } from "@/components/player/chat-buttons";
import { FriendRow } from "@/components/player/friends";
import { SKILL_LABEL } from "@/components/group-card";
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
} from "@/app/groups/actions";
import { groupErrorCopy } from "@/lib/groups/errors";
import { useLanguage } from "@/lib/i18n";
import { cn, formatBirr } from "@/lib/utils";
import type { GroupMember, Profile } from "@/types/database";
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
  const act = useAct();
  const toggle = (p: Panel) => {
    act.setError(null);
    setPanel((cur) => (cur === p ? null : p));
  };

  const day = (iso: string) =>
    new Date(`${iso}T12:00:00Z`).toLocaleDateString(lang === "am" ? "am-ET" : "en-US", {
      weekday: "long",
      month: "short",
      day: "numeric",
      timeZone: "UTC",
    });
  const members = page.members
    .filter((m) => m.status === "active")
    .sort((a, b) => rank(a) - rank(b) || (a.player?.full_name ?? "").localeCompare(b.player?.full_name ?? ""));
  const skill = SKILL_LABEL[group.skill_level] ? t(...SKILL_LABEL[group.skill_level]) : group.skill_level;
  const spots = group.max_players - group.current_players;

  return (
    <div className="grid items-start gap-5 lg:grid-cols-[minmax(0,1.6fr)_minmax(300px,1fr)]">
      <div className="grid min-w-0 gap-5">
        {/* ---- the next match ---- */}
        <section className="pk-card">
          <div className="pk-card__head pk-card__head--between">
            <div>
              <span className="pk-card__icon">
                <CalendarClock className="h-3.5 w-3.5" />
              </span>
              <div>
                <h2 className="pk-card__title">{t("Next match", "ቀጣይ ጨዋታ")}</h2>
                <p className="pk-card__desc">
                  {next?.slot
                    ? `${day(next.slot.date)} · ${next.slot.start_time.slice(0, 5)} ${t("to", "እስከ")} ${next.slot.end_time.slice(0, 5)}`
                    : t("No match booked yet", "ገና ጨዋታ አልተያዘም")}
                </p>
              </div>
            </div>
            {next?.booking && (
              <span className={cn("pk-badge", next.booking.status === "approved" ? "pk-badge--success" : "pk-badge--warning")}>
                {next.booking.status === "approved" ? t("Confirmed", "ተረጋግጧል") : t("Waiting for the field", "ሜዳውን በመጠበቅ ላይ")}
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
                    `${nextCall.inCount} ይመጣሉ፣ ${nextCall.outCount} አይመጡም፣ ${Math.max(0, nextCall.memberCount - nextCall.inCount - nextCall.outCount)} አልመለሱም`,
                  )}
                </span>
              </p>
              <div className="pk-gp__row">
                {role && !nextCall.started && (
                  <span className="inline-flex gap-2" role="group" aria-label={t("Are you coming?", "ይመጣሉ?")}>
                    <button
                      type="button"
                      className={cn("pk-btn pk-btn--sm", nextCall.mine === "in" ? "pk-btn--primary" : "pk-btn--secondary")}
                      aria-pressed={nextCall.mine === "in"}
                      disabled={act.pending}
                      onClick={() => act.run(() => respondToMatch(group.id, next.id, "in"))}
                    >
                      <Check className="h-3.5 w-3.5" />
                      {t("I'm in", "እመጣለሁ")}
                    </button>
                    <button
                      type="button"
                      className={cn("pk-btn pk-btn--sm", nextCall.mine === "out" ? "pk-btn--danger" : "pk-btn--secondary")}
                      aria-pressed={nextCall.mine === "out"}
                      disabled={act.pending}
                      onClick={() => act.run(() => respondToMatch(group.id, next.id, "out"))}
                    >
                      <X className="h-3.5 w-3.5" />
                      {t("I'm out", "አልመጣም")}
                    </button>
                  </span>
                )}
                {manager && !nextCall.started && (
                  <>
                    {nextCall.memberCount - nextCall.inCount - nextCall.outCount > 0 && (
                      <button type="button" className="pk-ghostbtn" disabled={act.pending} onClick={() => act.run(() => remindCallup(group.id, next.id))}>
                        <BellRing className="h-3.5 w-3.5" />
                        {t("Remind the rest", "ቀሪዎቹን ያስታውሱ")}
                      </button>
                    )}
                    <button type="button" className="pk-ghostbtn" disabled={act.pending} onClick={() => act.run(() => cancelMatch(group.id, next.id))}>
                      {t("Cancel match", "ጨዋታውን ይሰርዙ")}
                    </button>
                  </>
                )}
              </div>
            </>
          ) : (
            <p className="pk-help !mt-1">
              {manager
                ? t("Book a slot below and everyone in the group gets the call up.", "ከታች ሰዓት ያስይዙ፣ በቡድኑ ውስጥ ያሉ ሁሉ ጥሪ ይደርሳቸዋል።")
                : t("The owner or an admin books the group's matches.", "የቡድኑን ጨዋታዎች የሚያስይዙት ባለቤቱ ወይም አስተዳዳሪ ናቸው።")}
            </p>
          )}
          {page.upcoming.length > 1 && (
            <button type="button" className="pk-gp__more" onClick={() => props.onTab("matches")}>
              {t(`${page.upcoming.length - 1} more booked`, `${page.upcoming.length - 1} ተጨማሪ ተይዘዋል`)} <span aria-hidden>→</span>
            </button>
          )}
        </section>

        {/* ---- what this viewer can do ---- */}
        {!deleted && (
          <section className="pk-card">
            <div className="pk-gp__actions">
              {manager && (
                <>
                  <button type="button" className={cn("pk-btn pk-btn--sm", panel === "book" ? "pk-btn--primary" : "pk-btn--secondary")} aria-expanded={panel === "book"} onClick={() => toggle("book")}>
                    <CalendarPlus className="h-3.5 w-3.5" />
                    {t("Book a match", "ጨዋታ ያስይዙ")}
                  </button>
                  <button type="button" className={cn("pk-btn pk-btn--sm", panel === "invite" ? "pk-btn--primary" : "pk-btn--secondary")} aria-expanded={panel === "invite"} onClick={() => toggle("invite")}>
                    <UserPlus className="h-3.5 w-3.5" />
                    {t("Invite friends", "ጓደኞችን ይጋብዙ")}
                  </button>
                </>
              )}
              {owner && (
                <button type="button" className={cn("pk-btn pk-btn--sm", panel === "edit" ? "pk-btn--primary" : "pk-btn--secondary")} aria-expanded={panel === "edit"} onClick={() => toggle("edit")}>
                  <Pencil className="h-3.5 w-3.5" />
                  {t("Edit", "ያርትዑ")}
                </button>
              )}
              {role && !owner && (
                <button type="button" className="pk-btn pk-btn--sm pk-btn--secondary" aria-expanded={panel === "leave"} onClick={() => toggle("leave")}>
                  <LogOut className="h-3.5 w-3.5" />
                  {t("Leave group", "ከቡድኑ ይውጡ")}
                </button>
              )}
              {owner && (
                <button type="button" className="pk-btn pk-btn--sm pk-btn--secondary pk-gp__danger" aria-expanded={panel === "delete"} onClick={() => toggle("delete")}>
                  <Trash2 className="h-3.5 w-3.5" />
                  {t("Delete group", "ቡድኑን ይሰርዙ")}
                </button>
              )}
              {!role && <JoinControls {...props} />}
            </div>

            {panel === "book" && <BookPanel {...props} act={act} onDone={() => setPanel(null)} />}
            {panel === "invite" && <InvitePanel {...props} />}
            {panel === "edit" && <EditPanel group={group} act={act} onDone={() => setPanel(null)} />}
            {panel === "leave" && (
              <div className="pk-gp__panel">
                <p className="pk-help !mt-0">
                  {t(
                    "You can join another group once you leave. Any dues you owe here must be paid first.",
                    "ከወጡ በኋላ ሌላ ቡድን መቀላቀል ይችላሉ። እዚህ ያለብዎት ክፍያ መጀመሪያ መከፈል አለበት።",
                  )}
                </p>
                <button type="button" className="pk-btn pk-btn--sm pk-btn--danger" disabled={act.pending} onClick={() => act.run(() => leaveGroup(group.id))}>
                  {act.pending && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
                  {t("Leave the group", "ከቡድኑ ይውጡ")}
                </button>
              </div>
            )}
            {panel === "delete" && <DeletePanel title={group.title} groupId={group.id} act={act} />}
            {act.error && <p className="pk-fd__error" role="alert">{act.error}</p>}
          </section>
        )}

        {/* ---- the members ---- */}
        <section className="pk-card">
          <div className="pk-card__head">
            <span className="pk-card__icon">
              <Users className="h-3.5 w-3.5" />
            </span>
            <h2 className="pk-card__title">
              {t(`Members ${members.length} of ${group.max_players}`, `አባላት ${members.length} ከ${group.max_players}`)}
            </h2>
          </div>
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
        </section>
      </div>

      {/* ---- about ---- */}
      <aside className="grid min-w-0 gap-5">
        <section className="pk-card">
          <div className="pk-card__head">
            <span className="pk-card__icon">
              <Info className="h-3.5 w-3.5" />
            </span>
            <h2 className="pk-card__title">{t("About this group", "ስለዚህ ቡድን")}</h2>
          </div>
          {group.description && <p className="pk-gp__about">{group.description}</p>}
          <dl className="pk-gp__facts">
            <div>
              <dt>{t("Field", "ሜዳ")}</dt>
              <dd>
                <Link href={`/fields/${group.field_id}`} className="pk-playerlink">
                  {group.field?.name} · {group.field?.sub_city}
                </Link>
              </dd>
            </div>
            <div>
              <dt>{t("Level", "ደረጃ")}</dt>
              <dd>{skill}</dd>
            </div>
            <div>
              <dt>{t("Per player", "ለአንድ ተጫዋች")}</dt>
              <dd>{formatBirr(group.price_per_player)}</dd>
            </div>
            <div>
              <dt>{t("Spots", "ቦታዎች")}</dt>
              <dd>{spots > 0 ? t(`${spots} open`, `${spots} ክፍት`) : t("Full", "ሞልቷል")}</dd>
            </div>
          </dl>
          {!role && (
            <div className="pk-gp__score">
              <span className="pk-ring" title={t("Match score", "የተዛማጅነት ውጤት")}>
                <svg viewBox="0 0 46 46" aria-hidden>
                  <circle className="pk-ring__track" cx="23" cy="23" r="19" />
                  <circle className="pk-ring__fill" cx="23" cy="23" r="19" style={{ strokeDasharray: `${((props.score / 100) * 119.4).toFixed(1)} 119.4` }} />
                </svg>
                <small>{props.score}%</small>
              </span>
              <span className="pk-help !mt-0">
                {t("Your match score: distance, skill, reliability and timing.", "የተዛማጅነት ውጤትዎ፦ ርቀት፣ ክህሎት፣ አስተማማኝነት እና ጊዜ።")}
              </span>
            </div>
          )}
        </section>
      </aside>
    </div>
  );
}

const rank = (m: GroupMember) => (m.role_in_group === "captain" ? 0 : m.role_in_group === "admin" ? 1 : 2);

function JoinControls({ page, myApplication, inAnotherGroup }: GroupTabsProps) {
  const { t } = useLanguage();
  const { group } = page;
  if (inAnotherGroup) {
    return <span className="pk-help !mt-0">{t("You're in another group. Leave it to join this one.", "በሌላ ቡድን ውስጥ ነዎት። ይህን ለመቀላቀል መጀመሪያ ከዚያ ይውጡ።")}</span>;
  }
  if (myApplication?.status === "pending") {
    return <span className="pk-badge pk-badge--warning">{t("Application sent", "ማመልከቻ ተልኳል")}</span>;
  }
  const full = group.current_players >= group.max_players || group.status !== "recruiting";
  return <ApplyToGroup groupId={group.id} full={full} embedded />;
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
  const player = member.player ?? ({ id: member.player_id, full_name: t("Player", "ተጫዋች"), username: null, avatar_url: null, reliability_score: 0 } as unknown as Profile);
  const badge =
    member.role_in_group === "captain" ? (
      <span className="pk-badge pk-badge--warning">
        <Crown className="h-3 w-3" />
        {t("Owner", "ባለቤት")}
      </span>
    ) : member.role_in_group === "admin" ? (
      <span className="pk-badge pk-badge--muted">
        <Shield className="h-3 w-3" />
        {t("Admin", "አስተዳዳሪ")}
      </span>
    ) : null;
  const fs = friendStates[member.player_id];

  return (
    <div className="pk-gp__member">
      <FriendRow player={player}>
        {badge}
        {self ? (
          <span className="pk-badge pk-badge--muted">{t("You", "እርስዎ")}</span>
        ) : (
          <>
            {phone && (
              <a href={`tel:${phone}`} className="pk-btn pk-btn--secondary pk-btn--sm" aria-label={t(`Call ${player.full_name}`, `${player.full_name}ን ይደውሉ`)}>
                <Phone className="h-3.5 w-3.5" />
                {phone}
              </a>
            )}
            {canMessage && <MessageButton otherId={member.player_id} className="pk-btn pk-btn--secondary pk-btn--sm" />}
            {fs && fs.state !== "friends" && <FriendButton otherId={member.player_id} state={fs.state} friendshipId={fs.id} />}
          </>
        )}
        {(canRemove || canRole) && (
          <button type="button" className="pk-roundbtn pk-roundbtn--sm" aria-expanded={open} aria-label={t("Manage member", "አባሉን ያስተዳድሩ")} onClick={() => setOpen((v) => !v)}>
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
                    {t("Remove admin", "አስተዳዳሪነቱን ያንሱ")}
                  </button>
                  <button type="button" className="pk-btn pk-btn--sm pk-btn--secondary" disabled={act.pending} onClick={() => act.run(() => transferOwnership(groupId, member.player_id))}>
                    <Crown className="h-3.5 w-3.5" />
                    {t("Hand over ownership", "ባለቤትነቱን ያስተላልፉ")}
                  </button>
                </>
              ) : (
                <button type="button" className="pk-btn pk-btn--sm pk-btn--secondary" disabled={act.pending} onClick={() => act.run(() => setMemberRole(groupId, member.player_id, "admin"))}>
                  <Shield className="h-3.5 w-3.5" />
                  {t("Make admin", "አስተዳዳሪ ያድርጉ")}
                </button>
              )}
            </div>
          )}
          {canRemove && (
            <div className="grid gap-2">
              <label className="pk-label" htmlFor={`rm-${member.id}`}>
                {t("Why are they leaving the group? They see this.", "ለምን ከቡድኑ ይወጣሉ? ያዩታል።")}
              </label>
              <textarea id={`rm-${member.id}`} className="pk-input pk-input--area" value={reason} onChange={(e) => setReason(e.target.value)} maxLength={300} />
              <div>
                <button type="button" className="pk-btn pk-btn--sm pk-btn--danger" disabled={act.pending || !reason.trim()} onClick={() => act.run(() => removeMember(groupId, member.player_id, reason))}>
                  {act.pending && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
                  {t("Remove from the group", "ከቡድኑ ያስወግዱ")}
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
    new Date(`${iso}T12:00:00Z`).toLocaleDateString(lang === "am" ? "am-ET" : "en-US", { weekday: "short", month: "short", day: "numeric", timeZone: "UTC" });

  if (fields.length === 0) {
    return <p className="pk-help">{t("No field has an open slot right now.", "አሁን ክፍት ሰዓት ያለው ሜዳ የለም።")}</p>;
  }
  return (
    <div className="pk-gp__panel pk-gp__book">
      <div>
        <label className="pk-label" htmlFor="book-field">{t("Field", "ሜዳ")}</label>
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
        <label className="pk-label" htmlFor="book-slot">{t("Slot", "ሰዓት")}</label>
        <div className="relative">
          <select id="book-slot" className="pk-input appearance-none !pr-9" value={slotId} onChange={(e) => setSlotId(e.target.value)}>
            <option value="">{slots.length ? t("Pick a slot", "ሰዓት ይምረጡ") : t("No open slots on this field", "በዚህ ሜዳ ክፍት ሰዓት የለም")}</option>
            {slots.map((s) => (
              <option key={s.id} value={s.id}>
                {day(s.date)} · {s.start_time.slice(0, 5)} {t("to", "እስከ")} {s.end_time.slice(0, 5)} · {formatBirr(s.price)}
              </option>
            ))}
          </select>
          <ChevronDown className="pointer-events-none absolute right-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[var(--pk-faint)]" />
        </div>
      </div>
      <p className="pk-help !mt-0">
        {t("The field's operator confirms the booking. Everyone in the group gets the call up now.", "የሜዳው አንቀሳቃሽ ማስያዣውን ያረጋግጣሉ። በቡድኑ ያሉ ሁሉ አሁን ጥሪ ይደርሳቸዋል።")}
      </p>
      <div>
        <button type="button" className="pk-btn pk-btn--sm pk-btn--primary" disabled={!slotId || act.pending} onClick={() => act.run(() => bookMatch(group.id, slotId), onDone)}>
          {act.pending && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
          {t("Book this match", "ይህን ጨዋታ ያስይዙ")}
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
        {t("Invites go to your friends. ", "ግብዣ የሚላከው ለጓደኞችዎ ነው። ")}
        <Link href="/friends" className="pk-playerlink">{t("Find friends", "ጓደኞችን ያግኙ")}</Link>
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
                <span className="pk-badge pk-badge--success">{t("Member", "አባል")}</span>
              ) : inGroup === "other" ? (
                <span className="pk-badge pk-badge--muted">{t("In a group", "በቡድን ውስጥ")}</span>
              ) : isInvited ? (
                <button type="button" className="pk-btn pk-btn--sm pk-btn--secondary" disabled={busy || !inviteId} title={t("Cancel invite", "ግብዣውን ይሰርዙ")} onClick={() => inviteId && run(() => cancelInvite(page.group.id, inviteId), player.id, false)}>
                  {t("Invited", "ተጋብዘዋል")}
                </button>
              ) : (
                <button type="button" className="pk-btn pk-btn--sm pk-btn--primary" disabled={busy} onClick={() => run(() => inviteToGroup(page.group.id, player.id), player.id, true)}>
                  <UserPlus className="h-3.5 w-3.5" />
                  {t("Invite", "ይጋብዙ")}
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
        <label className="pk-label" htmlFor="ed-title">{t("Name", "ስም")}</label>
        <input id="ed-title" name="title" className="pk-input" defaultValue={group.title} required maxLength={80} />
      </div>
      <div>
        <label className="pk-label" htmlFor="ed-about">{t("About", "ስለ ቡድኑ")}</label>
        <textarea id="ed-about" name="description" className="pk-input pk-input--area" defaultValue={group.description ?? ""} maxLength={500} />
      </div>
      <div className="grid gap-3 sm:grid-cols-2">
        <div>
          <label className="pk-label" htmlFor="ed-skill">{t("Level", "ደረጃ")}</label>
          <div className="relative">
            <select id="ed-skill" name="skill_level" className="pk-input appearance-none !pr-9" defaultValue={group.skill_level}>
              {Object.entries(SKILL_LABEL).map(([k, v]) => (
                <option key={k} value={k}>
                  {t(...v)}
                </option>
              ))}
            </select>
            <ChevronDown className="pointer-events-none absolute right-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[var(--pk-faint)]" />
          </div>
        </div>
        <div>
          <label className="pk-label" htmlFor="ed-max">{t("Max players", "ከፍተኛ ተጫዋቾች")}</label>
          <input id="ed-max" name="max_players" type="number" min={Math.max(2, group.current_players)} max={40} className="pk-input" defaultValue={group.max_players} />
        </div>
      </div>
      <label className="pk-switchrow">
        <span className="min-w-0">
          <span className="pk-switchrow__label">{t("Accepting applications", "ማመልከቻ ይቀበላል")}</span>
          <span className="pk-help">{t("Off keeps the group out of new players' way. Invites still work.", "ሲጠፋ ቡድኑ ለአዲስ ተጫዋቾች አይታይም። ግብዣ ግን ይሰራል።")}</span>
        </span>
        <input type="checkbox" name="recruiting" defaultChecked={group.status === "recruiting"} className="pk-gp__check" />
      </label>
      <div>
        <button type="submit" className="pk-btn pk-btn--sm pk-btn--primary" disabled={act.pending}>
          {act.pending && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
          {t("Save", "ያስቀምጡ")}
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
          "ሁሉም ነፃ ይሆናሉ፣ የተያዙ ጨዋታዎች ይሰረዛሉ፣ ውይይቱም ለንባብ ብቻ ይሆናል። ይህ ሊቀለበስ አይችልም።",
        )}
      </p>
      <label className="pk-label" htmlFor="del-title">
        {t(`Type ${title} to confirm`, `ለማረጋገጥ ${title} ይጻፉ`)}
      </label>
      <input id="del-title" className="pk-input" value={typed} onChange={(e) => setTyped(e.target.value)} autoComplete="off" />
      <div>
        <button type="button" className="pk-btn pk-btn--sm pk-btn--danger" disabled={act.pending || typed.trim() !== title.trim()} onClick={() => act.run(() => deleteGroup(groupId, typed))}>
          {act.pending && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
          {t("Delete the group", "ቡድኑን ይሰርዙ")}
        </button>
      </div>
    </div>
  );
}

