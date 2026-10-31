import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import type { Metadata } from "next";
import {
  ArrowLeft,
  CalendarClock,
  CheckCircle2,
  Crown,
  Gauge,
  Info,
  MapPin,
  UserPlus,
  Users,
  Wallet,
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent } from "@/components/ui/card";
import { MatchScoreRing } from "@/components/match-score";
import { ApplyToGroup } from "@/components/apply-to-group";
import { ApplicantActions } from "./applicant-actions";
import { Squad } from "./squad";
import { FieldMap } from "@/components/field-map";
import { StarRating } from "@/components/rating-stars";
import { ApplicationStatusBadge } from "@/components/status-badges";
import { formatBirr, formatDate, formatTimeRange, initials } from "@/lib/utils";
import {
  getGroupDetail,
  getRatingsForGroup,
  getRatingsAboutPlayers,
} from "@/lib/data/groups";
import { getUserWithProfile } from "@/lib/auth/get-user";
import { getFriendStates } from "@/lib/data/messages";
import { GroupChatButton, MessageButton } from "@/components/player/chat-buttons";
import { getConsoleCounts } from "@/lib/data/player";
import {
  PlayerShell,
  PlayerPageHead,
} from "@/components/player/player-shell";
import { computeMatchScore, computeMatchBreakdown } from "@/lib/match-score";
import { getServerT } from "@/lib/i18n-server";
import type { GroupStatus, Profile } from "@/types/database";

const SKILL_LABEL: Record<string, string> = {
  beginner: "Beginner",
  intermediate: "Intermediate",
  advanced: "Advanced",
  mixed: "Mixed level",
};

const SKILL_LABEL_AM: Record<string, string> = {
  beginner: "ጀማሪ",
  intermediate: "መካከለኛ",
  advanced: "የተራቀቀ",
  mixed: "የተቀላቀለ ደረጃ",
};

const STATUS_META: Record<
  GroupStatus,
  { en: string; am: string; tone: "success" | "warning" | "muted" | "danger" }
> = {
  open: { en: "Open", am: "ክፍት", tone: "success" },
  full: { en: "Full", am: "ሙሉ", tone: "warning" },
  completed: { en: "Completed", am: "ተጠናቋል", tone: "muted" },
  cancelled: { en: "Cancelled", am: "ተሰርዟል", tone: "danger" },
};

export async function generateMetadata({
  params,
}: {
  params: Promise<{ id: string }>;
}): Promise<Metadata> {
  const { id } = await params;
  const group = await getGroupDetail(id);
  return { title: group ? group.title : "Group" };
}

export default async function GroupDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const { t } = await getServerT();

  const { user, profile } = await getUserWithProfile();
  if (!user || !profile) redirect("/login");

  const group = await getGroupDetail(id);
  if (!group) notFound();

  const player = profile;
  const isOrganizer = group.created_by === profile.id;
  const members = group.members ?? [];
  const isMember = members.some(
    (m) => m.player_id === profile.id && m.status === "active",
  );
  const myApplication = (group.applications ?? []).find((a) => a.player_id === profile.id);
  const score = computeMatchScore(player, group);
  const breakdown = computeMatchBreakdown(player, group);
  const spotsLeft = group.max_players - group.current_players;
  const isFull = spotsLeft <= 0 || group.status !== "open";

  // Reviews this viewer has already written in this group (so the rating form
  // opens already filled), and the reputation of anyone waiting to join.
  const pendingApplicants = (group.applications ?? []).filter(
    (a) => a.status === "pending",
  );
  const [groupRatings, applicantRatings] = await Promise.all([
    getRatingsForGroup(group.id),
    isOrganizer
      ? getRatingsAboutPlayers(pendingApplicants.map((a) => a.player_id))
      : Promise.resolve([]),
  ]);
  const myRatings = groupRatings.filter((r) => r.rated_by === profile.id);
  const friendStates = await getFriendStates(
    profile.id,
    [...members.map((m) => m.player_id), ...pendingApplicants.map((a) => a.player_id), group.created_by].filter((id) => id !== profile.id),
  );

  const breakdownRows = [
    { label: t("Distance", "ርቀት"), value: breakdown.distance },
    { label: t("Skill match", "የክህሎት ተዛማጅነት"), value: breakdown.skill },
    { label: t("Reliability", "አስተማማኝነት"), value: breakdown.reliability },
    { label: t("Time fit", "የጊዜ ተስማሚነት"), value: breakdown.availability },
  ];

  // A player arrived from their rail, so the squad stays inside the console.
  const inConsole = profile.role === "player";

  const body = (
    <div className={inConsole ? "" : "container py-8"}>
      <Link
        href="/groups"
        className="mb-6 inline-flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground"
      >
        <ArrowLeft className="h-4 w-4" /> {t("All groups", "ሁሉም ቡድኖች")}
      </Link>

      <div className="grid gap-8 lg:grid-cols-[1.6fr_1fr]">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <Badge variant="outline">
              {t(
                SKILL_LABEL[group.skill_level],
                SKILL_LABEL_AM[group.skill_level],
              )}
            </Badge>
            <Badge variant={group.status === "open" ? "success" : "muted"}>
              {group.status}
            </Badge>
          </div>
          <h1 className="mt-3 text-3xl font-extrabold tracking-tight">
            {group.title}
          </h1>
          <p className="mt-3 max-w-2xl text-muted-foreground">
            {group.description}
          </p>

          {/* Key facts */}
          <div className="mt-6 grid gap-3 sm:grid-cols-2">
            <Fact
              icon={MapPin}
              label={t("Field", "ሜዳ")}
              value={`${group.field?.name} · ${group.field?.sub_city}`}
              href={`/fields/${group.field_id}`}
            />
            {group.slot && (
              <Fact
                icon={CalendarClock}
                label={t("Date & time", "ቀን እና ሰዓት")}
                value={`${formatDate(group.slot.date)} · ${formatTimeRange(
                  group.slot.start_time,
                  group.slot.end_time,
                )}`}
              />
            )}
            <Fact
              icon={Users}
              label={t("Players", "ተጫዋቾች")}
              value={`${group.current_players}/${group.max_players} · ${
                spotsLeft > 0
                  ? t(`${spotsLeft} spots left`, `${spotsLeft} ክፍት ቦታዎች`)
                  : t("Full", "ሙሉ")
              }`}
            />
            <Fact
              icon={Wallet}
              label={t("Price per player", "በአንድ ተጫዋች ዋጋ")}
              value={formatBirr(group.price_per_player)}
            />
          </div>

          {/* Location map */}
          {group.field && (
            <div className="mt-8">
              <h2 className="flex items-center gap-2 text-xl font-bold">
                <MapPin className="h-5 w-5 text-pitch" />{" "}
                {t("Where you'll play", "የሚጫወቱበት ቦታ")}
              </h2>
              <FieldMap
                className="mt-4"
                query={`${group.field.location_name}, ${group.field.city}, Ethiopia`}
                latitude={group.field.latitude}
                longitude={group.field.longitude}
                name={group.field.name}
                address={`${group.field.location_name}, ${group.field.sub_city}`}
              />
            </div>
          )}

          {/* Squad: rate a team mate, remove one, or escalate to an admin */}
          <Squad
            groupId={group.id}
            members={members}
            viewerId={profile.id}
            isCaptain={isOrganizer}
            isMember={isMember}
            myRatings={myRatings}
          />

          {/* Applicants (organizer only) */}
          {isOrganizer && group.applications && group.applications.length > 0 && (
            <div className="mt-8">
              <h2 className="flex items-center gap-2 text-xl font-bold">
                <Users className="h-5 w-5 text-pitch" />
                {t("Applicants", "አመልካቾች")} ({pendingApplicants.length}{" "}
                {t("pending", "በመጠባበቅ ላይ")})
              </h2>
              <p className="mt-1 text-sm text-muted-foreground">
                {t(
                  "Their rating comes from the squads they've played in before: check it before you accept.",
                  "ደረጃቸው ቀደም ብለው ከተጫወቱባቸው ቡድኖች ይመጣል፣ ከመቀበልዎ በፊት ይመልከቱት።",
                )}
              </p>
              <div className="mt-4 space-y-3">
                {group.applications.map((a) => {
                  const reviews = applicantRatings.filter(
                    (r) => r.rated_player_id === a.player_id,
                  );
                  return (
                    <Card key={a.id} className="p-4">
                      <div className="flex flex-wrap items-start justify-between gap-3">
                        <div className="min-w-0">
                          <p className="font-semibold">{a.player?.full_name}</p>
                          {a.player && (
                            <p className="mt-1 flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
                              <StarRating
                                score={a.player.rating}
                                count={a.player.rating_count}
                              />
                              <span>·</span>
                              <span className="capitalize">
                                {a.player.skill_level}
                              </span>
                              <span>·</span>
                              <span>
                                {t("Reliability", "ታማኝነት")}{" "}
                                {a.player.reliability_score}%
                              </span>
                            </p>
                          )}
                          {a.message && (
                            <p className="mt-2 text-sm text-muted-foreground">
                              “{a.message}”
                            </p>
                          )}

                          {/* What previous squads said about them. */}
                          {reviews.length > 0 && (
                            <details className="mt-2">
                              <summary className="cursor-pointer text-xs font-semibold text-pitch">
                                {t(
                                  `${reviews.length} review${reviews.length > 1 ? "s" : ""} from past squads`,
                                  `${reviews.length} ግምገማ ካለፉ ቡድኖች`,
                                )}
                              </summary>
                              <ul className="mt-2 space-y-1.5">
                                {reviews.slice(0, 5).map((r) => (
                                  <li
                                    key={r.id}
                                    className="rounded-lg bg-muted/60 p-2 text-xs"
                                  >
                                    <span className="font-medium">
                                      {t("Attendance", "መገኘት")}{" "}
                                      {r.attendance_score}/5 ·{" "}
                                      {t("Behaviour", "ባህሪ")} {r.behavior_score}/5
                                      · {t("Payment", "ክፍያ")} {r.payment_score}/5
                                    </span>
                                    {r.comment && (
                                      <p className="mt-0.5 text-muted-foreground">
                                        “{r.comment}”
                                      </p>
                                    )}
                                  </li>
                                ))}
                              </ul>
                            </details>
                          )}
                        </div>
                        <div className="flex flex-col items-end gap-2">
                          <ApplicationStatusBadge status={a.status} />
                          {a.status === "pending" && (
                            <ApplicantActions applicationId={a.id} />
                          )}
                        </div>
                      </div>
                    </Card>
                  );
                })}
              </div>
            </div>
          )}
        </div>

        {/* Sidebar */}
        <aside className="space-y-6">
          <Card>
            <CardContent className="p-5">
              <div className="flex items-center gap-4">
                <MatchScoreRing score={score} />
                <div>
                  <p className="text-sm text-muted-foreground">
                    {t("Your match score", "የእርስዎ የተዛማጅነት ውጤት")}
                  </p>
                  <p className="text-lg font-bold">
                    {score >= 80
                      ? t("Great fit for you", "ለእርስዎ በጣም ተስማሚ")
                      : score >= 60
                        ? t("Good fit", "ጥሩ ተስማሚ")
                        : t("Possible fit", "ሊሆን የሚችል ተስማሚ")}
                  </p>
                  <p className="text-xs text-muted-foreground">
                    {t("for", "ለ")} {player.full_name}
                  </p>
                </div>
              </div>

              <div className="mt-5 space-y-2.5">
                {breakdownRows.map((r) => (
                  <div key={r.label}>
                    <div className="flex justify-between text-xs">
                      <span className="text-muted-foreground">{r.label}</span>
                      <span className="font-semibold">{r.value}%</span>
                    </div>
                    <div className="mt-1 h-1.5 w-full overflow-hidden rounded-full bg-muted">
                      <div
                        className="h-full rounded-full bg-pitch"
                        style={{ width: `${r.value}%` }}
                      />
                    </div>
                  </div>
                ))}
              </div>
              <p className="mt-4 text-[11px] leading-relaxed text-muted-foreground">
                {t(
                  "Match score is a placeholder built from five signals. It's structured to become real matchmaking once live location and history data are connected.",
                  "የተዛማጅነት ውጤቱ ከአምስት ምልክቶች የተገነባ ጊዜያዊ ነው። ቀጥታ የአካባቢ እና የታሪክ መረጃ ሲገናኝ ወደ እውነተኛ ማዛመድ እንዲቀየር ተዘጋጅቷል",
                )}
              </p>
            </CardContent>
          </Card>

          <Card>
            <CardContent className="p-5">
              <h2 className="font-bold">{t("Join this group", "ይህን ቡድን ይቀላቀሉ")}</h2>
              <p className="mb-4 mt-1 text-sm text-muted-foreground">
                {t("Organized by", "የተዘጋጀው በ")} {group.organizer?.full_name}.
              </p>
              <ApplyToGroup groupId={group.id} full={isFull} />
            </CardContent>
          </Card>
        </aside>
      </div>
    </div>
  );

  if (inConsole && user) {
    const { duesOwed, notifCount, friendRequests } = await getConsoleCounts(user.id);
    const status = STATUS_META[group.status] ?? STATUS_META.open;
    const fit =
      score >= 80
        ? t("Great fit for you", "ለእርስዎ በጣም ተስማሚ")
        : score >= 60
          ? t("Good fit", "ጥሩ ተስማሚ")
          : t("Possible fit", "ሊሆን የሚችል ተስማሚ");

    return (
      <PlayerShell
        profile={profile}
        duesOwed={duesOwed}
        notifCount={notifCount}
        friendRequests={friendRequests}
        title={group.title}
        titleAm={group.title}
      >
        <PlayerPageHead
          location
          title={group.title}
          actions={
            <>
              <Link href="/groups" className="pk-ghostbtn">
                <ArrowLeft className="h-3.5 w-3.5" />
                {t("All groups", "ሁሉም ቡድኖች")}
              </Link>
              <Link href={`/fields/${group.field_id}`} className="pk-ghostbtn">
                <MapPin className="h-3.5 w-3.5" />
                {t("See the field", "ሜዳውን ይመልከቱ")}
              </Link>
            </>
          }
        />

        <div className="grid items-start gap-5 lg:grid-cols-[minmax(0,1.6fr)_minmax(300px,1fr)]">
          <div className="grid min-w-0 gap-5">
            {/* ---- the group itself ---- */}
            <section className="pk-card">
              <div className="pk-card__head pk-card__head--between">
                <div>
                  <span className="pk-card__icon">
                    <Info className="h-3.5 w-3.5" />
                  </span>
                  <div>
                    <h2 className="pk-card__title">{t("About this group", "ስለዚህ ቡድን")}</h2>
                    <p className="pk-card__desc">
                      {t(
                        SKILL_LABEL[group.skill_level],
                        SKILL_LABEL_AM[group.skill_level],
                      )}{" "}
                      · {formatBirr(group.price_per_player)}{" "}
                      {t("per player", "በአንድ ተጫዋች")}
                    </p>
                  </div>
                </div>
                <span className={`pk-badge pk-badge--${status.tone}`}>
                  {t(status.en, status.am)}
                </span>
              </div>

              <OrganizerChip
                organizer={group.organizer}
                self={isOrganizer}
                label={t("Organizer", "አዘጋጅ")}
                selfLabel={t("Your group", "የእርስዎ ቡድን")}
              />

              {group.description && (
                <p className="mt-4 max-w-2xl text-sm leading-relaxed text-[var(--pk-muted)]">
                  {group.description}
                </p>
              )}

              <div className="mt-5 grid gap-3 sm:grid-cols-2">
                <ConsoleFact
                  icon={MapPin}
                  label={t("Field", "ሜዳ")}
                  value={`${group.field?.name} · ${group.field?.sub_city}`}
                  href={`/fields/${group.field_id}`}
                />
                {group.slot && (
                  <ConsoleFact
                    icon={CalendarClock}
                    label={t("Date and time", "ቀን እና ሰዓት")}
                    value={`${formatDate(group.slot.date)} · ${formatTimeRange(
                      group.slot.start_time,
                      group.slot.end_time,
                    )}`}
                  />
                )}
                <ConsoleFact
                  icon={Users}
                  label={t("Players", "ተጫዋቾች")}
                  value={`${group.current_players}/${group.max_players} · ${
                    spotsLeft > 0
                      ? t(`${spotsLeft} spots left`, `${spotsLeft} ክፍት ቦታዎች`)
                      : t("Full", "ሙሉ")
                  }`}
                  /* The strip: how much of the squad is already seated. */
                  fill={
                    group.max_players > 0
                      ? Math.min(100, Math.round((group.current_players / group.max_players) * 100))
                      : 0
                  }
                />
                <ConsoleFact
                  icon={Wallet}
                  label={t("Price per player", "በአንድ ተጫዋች ዋጋ")}
                  value={formatBirr(group.price_per_player)}
                />
              </div>
            </section>

            <Squad
              groupId={group.id}
              members={members}
              viewerId={profile.id}
              isCaptain={isOrganizer}
              isMember={isMember}
              myRatings={myRatings}
              friends={friendStates}
              embedded
            />

            {/* ---- applicants, organizer only ---- */}
            {isOrganizer && group.applications && group.applications.length > 0 && (
              <section className="pk-card">
                <div className="pk-card__head pk-card__head--between">
                  <div>
                    <span className="pk-card__icon">
                      <Users className="h-3.5 w-3.5" />
                    </span>
                    <div>
                      <h2 className="pk-card__title">{t("Applicants", "አመልካቾች")}</h2>
                      <p className="pk-card__desc">
                        {t(
                          "Their rating comes from the squads they've played in before: check it before you accept.",
                          "ደረጃቸው ቀደም ብለው ከተጫወቱባቸው ቡድኖች ይመጣል፣ ከመቀበልዎ በፊት ይመልከቱት።",
                        )}
                      </p>
                    </div>
                  </div>
                  <span className="pk-card__meta">
                    {t(
                      `${pendingApplicants.length} pending`,
                      `${pendingApplicants.length} በመጠባበቅ ላይ`,
                    )}
                  </span>
                </div>

                <div className="grid gap-3">
                  {group.applications.map((a) => {
                    const reviews = applicantRatings.filter(
                      (r) => r.rated_player_id === a.player_id,
                    );
                    return (
                      <div
                        key={a.id}
                        className="flex flex-wrap items-start justify-between gap-3 rounded-[0.9rem] border border-[var(--pk-line)] bg-[var(--pk-input)] p-4"
                      >
                        <div className="flex min-w-0 items-start gap-3">
                          <PlayerAvatar player={a.player} />
                          <div className="min-w-0">
                            <p className="text-sm font-semibold text-[var(--pk-ink-2)]">
                              {a.player?.full_name}
                            </p>
                            {a.player && (
                              <p className="mt-1 flex flex-wrap items-center gap-2 text-xs text-[var(--pk-faint)]">
                                <StarRating
                                  score={a.player.rating}
                                  count={a.player.rating_count}
                                  embedded
                                />
                                <span>·</span>
                                <span className="capitalize">{a.player.skill_level}</span>
                                <span>·</span>
                                <span>
                                  {t("Reliability", "ታማኝነት")} {a.player.reliability_score}%
                                </span>
                              </p>
                            )}
                            {a.message && (
                              <p className="mt-2 text-sm text-[var(--pk-muted)]">“{a.message}”</p>
                            )}

                            {/* What previous squads said about them. */}
                            {reviews.length > 0 && (
                              <details className="mt-2">
                                <summary className="cursor-pointer text-xs font-bold text-[var(--pk-green)]">
                                  {t(
                                    `${reviews.length} review${reviews.length > 1 ? "s" : ""} from past squads`,
                                    `${reviews.length} ግምገማ ካለፉ ቡድኖች`,
                                  )}
                                </summary>
                                <ul className="mt-2 grid gap-1.5">
                                  {reviews.slice(0, 5).map((r) => (
                                    <li
                                      key={r.id}
                                      className="rounded-[0.6rem] border border-[var(--pk-line)] bg-[var(--pk-card)] p-2 text-xs"
                                    >
                                      <span className="font-semibold text-[var(--pk-ink-2)]">
                                        {t("Attendance", "መገኘት")} {r.attendance_score}/5 ·{" "}
                                        {t("Behaviour", "ባህሪ")} {r.behavior_score}/5 ·{" "}
                                        {t("Payment", "ክፍያ")} {r.payment_score}/5
                                      </span>
                                      {r.comment && (
                                        <p className="mt-0.5 text-[var(--pk-muted)]">“{r.comment}”</p>
                                      )}
                                    </li>
                                  ))}
                                </ul>
                              </details>
                            )}
                          </div>
                        </div>
                        <div className="flex flex-col items-end gap-2">
                          <ApplicationStatusBadge status={a.status} embedded />
                          {a.status === "pending" && (
                            <ApplicantActions applicationId={a.id} embedded />
                          )}
                          {(a.status === "pending" || a.status === "accepted") && (
                            <MessageButton otherId={a.player_id} />
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
              </section>
            )}
          </div>

          {/* ---- right column ---- */}
          <aside className="grid min-w-0 gap-5">
            <section className="pk-card">
              <div className="pk-card__head">
                <span className="pk-card__icon">
                  <Gauge className="h-3.5 w-3.5" />
                </span>
                <div>
                  <h2 className="pk-card__title">
                    {t("Your match score", "የእርስዎ የተዛማጅነት ውጤት")}
                  </h2>
                  <p className="pk-card__desc">
                    {t("for", "ለ")} {player.full_name}
                  </p>
                </div>
              </div>

              <div className="flex items-center gap-4">
                <MatchScoreRing score={score} embedded />
                <div className="min-w-0">
                  <p className="text-lg font-bold leading-tight text-[var(--pk-ink-2)]">{fit}</p>
                  <p className="mt-1 text-xs text-[var(--pk-faint)]">
                    {t(
                      "Distance, skill, reliability and time, weighed together.",
                      "ርቀት፣ ክህሎት፣ አስተማማኝነት እና ጊዜ፣ በአንድነት የተመዘኑ።",
                    )}
                  </p>
                </div>
              </div>

              <div className="mt-5 grid gap-3">
                {breakdownRows.map((r) => (
                  <div key={r.label}>
                    <div className="flex justify-between text-xs">
                      <span className="text-[var(--pk-muted)]">{r.label}</span>
                      <span className="font-bold text-[var(--pk-ink-2)]">{r.value}%</span>
                    </div>
                    <div className="mt-1.5 h-1.5 w-full overflow-hidden rounded-full bg-[var(--pk-track)]">
                      <div
                        className="h-full rounded-full bg-[var(--pk-green)]"
                        style={{ width: `${Math.max(0, Math.min(100, r.value))}%` }}
                      />
                    </div>
                  </div>
                ))}
              </div>
              <p className="pk-help mt-4 leading-relaxed">
                {t(
                  "Match score is a placeholder built from five signals. It's structured to become real matchmaking once live location and history data are connected.",
                  "የተዛማጅነት ውጤቱ ከአምስት ምልክቶች የተገነባ ጊዜያዊ ነው። ቀጥታ የአካባቢ እና የታሪክ መረጃ ሲገናኝ ወደ እውነተኛ ማዛመድ እንዲቀየር ተዘጋጅቷል",
                )}
              </p>
            </section>

            <section className="pk-card">
              <div className="pk-card__head">
                <span className="pk-card__icon">
                  <UserPlus className="h-3.5 w-3.5" />
                </span>
                <div>
                  <h2 className="pk-card__title">{t("Join this group", "ይህን ቡድን ይቀላቀሉ")}</h2>
                  <p className="pk-card__desc">
                    {t("Organized by", "የተዘጋጀው በ")}{" "}
                    <Link href={`/players/${group.organizer?.username ?? group.created_by}`} className="pk-playerlink">
                      {group.organizer?.full_name}
                    </Link>
                    .
                  </p>
                </div>
              </div>
              {isOrganizer ? (
                <div className="pk-empty">
                  <CheckCircle2 className="mx-auto mb-2 h-6 w-6 text-[var(--pk-green)]" />
                  <p className="pk-empty__title">{t("You run this squad", "ይህን ቡድን እርስዎ ያስተዳድራሉ")}</p>
                  <p className="pk-empty__sub">
                    {t(
                      "Accepted applicants take a seat the moment you say yes.",
                      "ተቀባይነት ያገኙ አመልካቾች እሺ እንዳሉ ወዲያውኑ ቦታ ይይዛሉ።",
                    )}
                  </p>
                  <div className="flex flex-wrap justify-center gap-2">
                    <GroupChatButton groupId={group.id} />
                    <Link href="/dashboard/player/matches" className="pk-btn pk-btn--secondary pk-btn--sm">
                      {t("My matches", "የእኔ ጨዋታዎች")}
                    </Link>
                  </div>
                </div>
              ) : isMember ? (
                <div className="pk-empty">
                  <CheckCircle2 className="mx-auto mb-2 h-6 w-6 text-[var(--pk-green)]" />
                  <p className="pk-empty__title">{t("You're in this squad", "በዚህ ቡድን ውስጥ ነዎት")}</p>
                  <p className="pk-empty__sub">
                    {t(
                      "The match sits under My matches with its dues.",
                      "ጨዋታው ከክፍያው ጋር በእኔ ጨዋታዎች ስር ይገኛል።",
                    )}
                  </p>
                  <div className="flex flex-wrap justify-center gap-2">
                    <GroupChatButton groupId={group.id} />
                    <MessageButton otherId={group.created_by} label={t("Message organizer", "አዘጋጁን መልዕክት")} />
                  </div>
                </div>
              ) : (
                <>
                  <ApplyToGroup groupId={group.id} full={isFull} embedded />
                  {myApplication && myApplication.status !== "rejected" && (
                    <div className="mt-3 flex justify-center">
                      <MessageButton otherId={group.created_by} label={t("Message organizer", "አዘጋጁን መልዕክት")} />
                    </div>
                  )}
                </>
              )}
            </section>
          </aside>
        </div>

      </PlayerShell>
    );
  }
  return body;
}

/** The organizer, as a chip on the inset field colour. */
function OrganizerChip({
  organizer,
  self,
  label,
  selfLabel,
}: {
  organizer?: Profile;
  self: boolean;
  label: string;
  selfLabel: string;
}) {
  if (!organizer) return null;
  return (
    <Link
      href={`/players/${organizer.username ?? organizer.id}`}
      className="pk-playerlink inline-flex max-w-full items-center gap-2.5 rounded-full border border-[var(--pk-line)] bg-[var(--pk-input)] py-1 pl-1 pr-3.5"
    >
      <PlayerAvatar player={organizer} size="sm" />
      <span className="min-w-0">
        <span className="block text-[0.6rem] font-bold uppercase tracking-[0.12em] text-[var(--pk-faint)]">
          {label}
        </span>
        <span className="flex items-center gap-1.5 text-sm font-semibold text-[var(--pk-ink-2)]">
          <span className="truncate">{organizer.full_name}</span>
          <Crown className="h-3.5 w-3.5 shrink-0 text-amber-500" />
          {self && <span className="pk-badge pk-badge--success">{selfLabel}</span>}
        </span>
      </span>
    </Link>
  );
}

/** Photo when there is one, initials in the card ring otherwise. */
function PlayerAvatar({ player, size = "md" }: { player?: Profile; size?: "sm" | "md" }) {
  const box = size === "sm" ? "h-8 w-8 text-xs" : "h-10 w-10 text-sm";
  return (
    <span
      className={`grid ${box} shrink-0 place-items-center overflow-hidden rounded-full bg-[var(--pk-active)] font-bold text-[var(--pk-green)]`}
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

/** A key fact as a rounded row on the inset field colour, with an optional meter. */
function ConsoleFact({
  icon: Icon,
  label,
  value,
  href,
  fill,
}: {
  icon: typeof MapPin;
  label: string;
  value: string;
  href?: string;
  fill?: number;
}) {
  const inner = (
    <>
      <span className="grid h-9 w-9 shrink-0 place-items-center rounded-full bg-[var(--pk-active)] text-[var(--pk-green)]">
        <Icon className="h-4 w-4" />
      </span>
      <span className="min-w-0 flex-1">
        <span className="pk-card__meta block">{label}</span>
        <span className="mt-0.5 block truncate text-sm font-semibold text-[var(--pk-ink-2)]">
          {value}
        </span>
        {typeof fill === "number" && (
          <span className="mt-2 block h-1.5 overflow-hidden rounded-full bg-[var(--pk-track)]">
            <span
              className="block h-full rounded-full bg-[var(--pk-green)]"
              style={{ width: `${fill}%` }}
            />
          </span>
        )}
      </span>
    </>
  );
  const cls =
    "flex items-start gap-3 rounded-[0.9rem] border border-[var(--pk-line)] bg-[var(--pk-input)] p-3.5";
  return href ? (
    <Link
      href={href}
      className={`${cls} transition-transform duration-200 hover:-translate-y-0.5 motion-reduce:transform-none`}
    >
      {inner}
    </Link>
  ) : (
    <div className={cls}>{inner}</div>
  );
}

function Fact({
  icon: Icon,
  label,
  value,
  href,
}: {
  icon: typeof MapPin;
  label: string;
  value: string;
  href?: string;
}) {
  const body = (
    <div className="flex items-start gap-3 rounded-xl border border-border p-4">
      <Icon className="mt-0.5 h-5 w-5 shrink-0 text-pitch" />
      <div className="min-w-0">
        <p className="text-xs uppercase tracking-wide text-muted-foreground">
          {label}
        </p>
        <p className="font-semibold">{value}</p>
      </div>
    </div>
  );
  return href ? (
    <Link href={href} className="transition-colors hover:bg-muted/40">
      {body}
    </Link>
  ) : (
    body
  );
}
