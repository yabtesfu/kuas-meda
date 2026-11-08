"use client";

// ---------------------------------------------------------------------------
// Another player's profile, on the own profile's skin so the two read as
// siblings: the cover, the head with the friend and Message pills where the
// own page has Edit profile, the four tiles, then the tabs. The database
// has already decided what this viewer may see; when the rest is locked a
// single card says so under the tiles.
// ---------------------------------------------------------------------------

import { useState, type ReactNode } from "react";
import { CalendarDays, Check, Clock3, Handshake, Lock, Phone, Star, Users, X, Zap } from "lucide-react";
import { ChromeBell, ChromeMenu, PlayerShell } from "@/components/player/player-shell";
import { StoryViewer } from "@/components/profile-stories";
import { MatchRows } from "@/components/player/match-history";
import { SKILL_LABEL } from "@/components/group-card";
import { FriendButton, MessageButton } from "@/components/player/chat-buttons";
import { achievementsFor, isDone, progress } from "@/components/player/achievements";
import { weekdayOf, weeklyStreak } from "@/components/player/record";
import { AwardsCard, GamesCard, RateRow, RecordCard, type GameFilter } from "@/app/profile/player-profile";
import type { ConsoleCounts, PlayerStats } from "@/lib/data/player";
import type { PlayerPage } from "@/lib/data/players";
import { todayInAddis } from "@/lib/fields/availability";
import { useLanguage } from "@/lib/i18n";
import { cn, initials as toInitials } from "@/lib/utils";
import type { Profile } from "@/types/database";

type Tab = "overview" | "games" | "stats" | "awards";

const TABS: [Tab, string, string][] = [
  ["overview", "Overview", "አጠቃላይ"],
  ["games", "Games", "ጨዋታዎች"],
  ["stats", "Stats", "ስታትስ"],
  ["awards", "Awards", "ሽልማቶች"],
];

// Perfect month reads dues and Trusted member reads applications, neither of
// which another player may see.
const PRIVATE_BADGES = ["perfect-month", "trusted-member"];

const pct = (part: number, whole: number) =>
  whole <= 0 ? 0 : Math.max(0, Math.min(100, Math.round((part / whole) * 100)));

export function PlayerPageClient({
  viewer,
  page,
  counts,
}: {
  viewer: Profile;
  page: PlayerPage;
  counts: ConsoleCounts;
}) {
  const { lang, t } = useLanguage();
  const { card, visible, stories, matches, ratings } = page;
  const [tab, setTab] = useState<Tab>("overview");
  const [awardsOpen, setAwardsOpen] = useState(false);
  const [gameFilter, setGameFilter] = useState<GameFilter>("all");
  const [viewing, setViewing] = useState<number | null>(null);

  const handle = card.username ? `@${card.username}` : card.full_name;
  const memberSince = new Date(card.created_at).toLocaleDateString(lang === "am" ? "am-ET" : "en-US", {
    month: "short",
    year: "numeric",
  });
  const skillLabel = SKILL_LABEL[card.skill_level] ? t(...SKILL_LABEL[card.skill_level]) : card.skill_level;
  // 1 to 5 attendance scores read as a percentage, 100 until someone rates them.
  const attendancePct = ratings?.attendance ? Math.round((ratings.attendance / 5) * 100) : 100;
  const played = matches.filter((m) => m.status === "attended");
  const weekendPct = pct(played.filter((m) => weekdayOf(m.date) >= 5).length, played.length);

  // The profile's cards read PlayerStats; the money and application fields
  // stay at their empty values, since this page never receives them.
  const stats: PlayerStats = {
    matchesPlayed: card.matches_played,
    upcoming: matches.filter((m) => m.status === "upcoming"),
    history: matches,
    groupsJoined: card.groups_joined,
    fieldsVisited: card.fields_visited,
    attendancePct,
    totalSpent: 0,
    duesOwed: 0,
    unpaidCount: 0,
    spendWeek: [],
    spendAll: [],
    activity: [],
    seasonMatches: [],
    seasonSpend: [],
    paymentsPct: 100,
    groupsCreated: card.groups_created,
    perfectStreakDays: 0,
    location: null,
    notifCount: 0,
    friendRequests: 0,
    friendCount: 0,
    dues: [],
    transactions: [],
    memberships: [],
    fieldCovers: {},
    acceptedApplications: 0,
    positiveRatings: ratings?.positive ?? 0,
  };
  const achievements = achievementsFor({ ...card } as unknown as Profile, stats).filter(
    (a) => !PRIVATE_BADGES.includes(a.key),
  );
  const streak = weeklyStreak(matches, todayInAddis());
  const missed = matches.filter((m) => m.status === "removed").length;
  const firstName = card.full_name.split(" ")[0];

  return (
    <PlayerShell
      profile={viewer}
      duesOwed={counts.duesOwed}
      notifCount={counts.notifCount}
      friendRequests={counts.friendRequests}
      unreadMessages={counts.unreadMessages}
      title="Player profile"
      titleAm="የተጫዋች መገለጫ"
    >
      <section className="pk-pf__cover">
        <span aria-hidden className="pk-pf__media">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={card.cover_url ?? "/player-home/picks.webp"} alt="" className="pk-pf__photo" />
          <span className="pk-pf__tint" />
          <span className="pk-pf__scrim" />
        </span>
        <div className="pk-pf__top">
          <h2 lang="tr" className="pk-pf__title">
            {t("Player profile", "የተጫዋች መገለጫ")}
          </h2>
          <span className="pk-pf__tools">
            <span className="pk-pf__chrome">
              <ChromeBell />
            </span>
            <ChromeMenu />
          </span>
        </div>
      </section>

      <div className="pk-pf__head">
        <div className="pk-pf__who">
          <span className="pk-pf__avatar">
            {card.avatar_url ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={card.avatar_url} alt="" />
            ) : (
              toInitials(card.full_name)
            )}
            <span className="pk-pf__rating">
              <Star className="h-[11px] w-[11px] fill-current" />
              {card.rating.toFixed(1)}
            </span>
          </span>
          <div className="min-w-0 pb-1.5">
            <p className="pk-pf__name">{card.full_name}</p>
            <p className="pk-pf__line">
              {handle} · {skillLabel}
              {card.is_private && ` · ${t("Private", "የግል")}`}
            </p>
            {card.bio.trim() && <p className="pk-pf__bio">{card.bio.trim()}</p>}
          </div>
        </div>
        <div className="pk-pf__actions">
          <FriendButton otherId={card.id} state={card.friend_state} friendshipId={card.friendship_id} />
          <MessageButton otherId={card.id} className="pk-btn pk-btn--secondary pk-btn--sm" />
          {page.phone && (
            <a href={`tel:${page.phone}`} className="pk-btn pk-btn--secondary pk-btn--sm" aria-label={t(`Call ${card.full_name}`, `${card.full_name}ን ይደውሉ`)}>
              <Phone className="h-3.5 w-3.5" />
              {page.phone}
            </a>
          )}
        </div>
      </div>

      <div className="pk-pf__tiles">
        <div className="pk-pf__tile">
          <b>{card.matches_played}</b>
          <small>{t("Matches", "ጨዋታዎች")}</small>
        </div>
        <div className="pk-pf__tile">
          <b className="is-green">{card.reliability_score}%</b>
          <small>{t("Reliable", "ታማኝ")}</small>
        </div>
        <div className="pk-pf__tile">
          <b>{card.fields_visited}</b>
          <small>{t("Fields", "ሜዳዎች")}</small>
        </div>
        <div className="pk-pf__tile">
          <b>{memberSince}</b>
          <small>{t("Joined", "የተቀላቀሉበት")}</small>
        </div>
      </div>

      {!visible ? (
        <section className="pk-card pk-pf__locked">
          <span className="pk-empty__icon">
            <Lock className="h-5 w-5" />
          </span>
          <b>{t("This profile is private", "ይህ መገለጫ የግል ነው")}</b>
          <p>
            {card.friend_state === "pending"
              ? t(`Once ${firstName} accepts your request you will see their stories, games and stats.`, `${firstName} ጥያቄዎን ሲቀበሉ ታሪኮቻቸውን፣ ጨዋታዎቻቸውን እና ስታቲስቲክሳቸውን ያያሉ።`)
              : t(`Add ${firstName} as a friend to see their stories, games and stats.`, `ታሪኮቻቸውን፣ ጨዋታዎቻቸውን እና ስታቲስቲክሳቸውን ለማየት ${firstName}ን ጓደኛ ያድርጉ።`)}
          </p>
        </section>
      ) : (
        <>
          <nav aria-label={t("Profile sections", "የመገለጫ ክፍሎች")} className="pk-fb__chips pk-pf__tabs">
            {TABS.map(([key, en, am]) => (
              <button
                key={key}
                type="button"
                className={cn("pk-fb__chip", tab === key && "is-on")}
                aria-pressed={tab === key}
                onClick={() => setTab(key)}
              >
                {t(en, am)}
              </button>
            ))}
          </nav>

          {tab === "overview" && (
            <>
              {stories.length > 0 && (
                <div className="pk-storycol">
                  {stories.map((story, i) => (
                    <div key={story.id} className="pk-story">
                      <button
                        type="button"
                        className="pk-story__ring"
                        onClick={() => setViewing(i)}
                        aria-label={story.highlight_name || story.caption || t("Story", "ታሪክ")}
                      >
                        {/* eslint-disable-next-line @next/next/no-img-element */}
                        <img src={story.image_url} alt="" />
                      </button>
                      <span className="pk-story__label">{story.highlight_name || story.caption || t("Story", "ታሪክ")}</span>
                    </div>
                  ))}
                </div>
              )}
              <div className="pk-pf__grid">
                <section className="pk-card pk-photo pk-pf__cons" style={{ "--pk-photo": "url(/player-home/chart.webp)" } as React.CSSProperties}>
                  <div className="pk-pf__cons-head">
                    <span className="pk-pf__cons-icon">
                      <Zap className="h-5 w-5" />
                    </span>
                    <div>
                      <p className="pk-pf__cons-title">{t("Consistency", "ቋሚነት")}</p>
                      <p className="pk-pf__cons-sub">{t("What organizers see before they approve", "አዘጋጆች ከማጽደቃቸው በፊት የሚያዩት")}</p>
                    </div>
                  </div>
                  {(
                    [
                      [<Clock3 key="a" className="h-4 w-4" />, t("Attendance on time", "በሰዓቱ መገኘት"), attendancePct],
                      [<Handshake key="b" className="h-4 w-4" />, t("Reliability", "ታማኝነት"), card.reliability_score],
                      [<CalendarDays key="c" className="h-4 w-4" />, t("Weekend games", "የቅዳሜና እሁድ ጨዋታዎች"), weekendPct],
                    ] as [ReactNode, string, number][]
                  ).map(([icon, label, value]) => (
                    <div key={label} className="pk-pf__bar">
                      <span className="pk-pf__bar-icon">{icon}</span>
                      <span className="min-w-0">
                        <span className="pk-pf__track">
                          <span style={{ width: `${Math.max(0, Math.min(100, value))}%` }} />
                        </span>
                        <span className="pk-pf__bar-label">{label}</span>
                      </span>
                      <b>{value}%</b>
                    </div>
                  ))}
                </section>

                <section className="pk-pf__ach">
                  <div className="pk-sec__head">
                    <h3 className="pk-fd__h2">{t("Achievements", "ስኬቶች")}</h3>
                    <button type="button" onClick={() => setTab("awards")} className="pk-pf__achlink">
                      {t(`${achievements.filter(isDone).length} of ${achievements.length} unlocked`, `ከ${achievements.length} ${achievements.filter(isDone).length} ተከፍተዋል`)}
                    </button>
                  </div>
                  <div className="pk-pf__medals">
                    {[...achievements].sort((x, y) => progress(y) - progress(x)).slice(0, 3).map((a) => (
                      <div key={a.key} className={cn("pk-pf__medal", isDone(a) && "is-done")}>
                        <span className="pk-pf__medal-ring">
                          {/* eslint-disable-next-line @next/next/no-img-element */}
                          <img src={a.image} alt="" />
                        </span>
                        <span className="pk-pf__medal-title">{lang === "am" ? a.title[1] : a.title[0]}</span>
                        <span className="pk-pf__track pk-pf__track--thin">
                          <span style={{ width: `${Math.round(progress(a) * 100)}%` }} />
                        </span>
                        <small>{a.count ?? `${a.current} ${t("of", "ከ")} ${a.target}`}</small>
                      </div>
                    ))}
                  </div>
                </section>
              </div>
              <section className="pk-card pk-mt-hist">
                <h3 className="pk-mt-hist__title">{t("Match history", "የጨዋታ ታሪክ")}</h3>
                <MatchRows rows={matches.slice(0, 6)} linkTo="field" />
              </section>
            </>
          )}

          {tab === "games" && <GamesCard history={matches} filter={gameFilter} onFilter={setGameFilter} linkTo="field" />}

          {tab === "stats" && (
            <div className="pk-grid pk-grid--stats">
              <RecordCard stats={stats} dues={false} />
              <section className="pk-card">
                <div className="pk-card__head" style={{ marginBottom: "0.5rem" }}>
                  <span className="pk-card__iconbig pk-card__iconbig--emerald">
                    <Users className="h-5 w-5" />
                  </span>
                  <div>
                    <h2 className="pk-card__title">{t("Team mate ratings", "የቡድን አጋር ደረጃዎች")}</h2>
                    <p className="pk-card__desc">
                      {ratings && ratings.count > 0
                        ? t(ratings.count === 1 ? "From 1 rating" : `From ${ratings.count} ratings`, `ከ${ratings.count} ደረጃዎች`)
                        : t("No ratings yet", "እስካሁን ደረጃ የለም")}
                    </p>
                  </div>
                </div>
                <div className="pk-rates pk-rates--card">
                  <RateRow icon={<Clock3 className="h-[15px] w-[15px]" />} label={t("Attendance", "መገኘት")} value={score(ratings?.attendance) || t("Unrated", "ደረጃ የለም")} width={bar(ratings?.attendance)} color="#16a34a" tint="rgba(22, 163, 74, 0.13)" delay={0.1} />
                  <RateRow icon={<Handshake className="h-[15px] w-[15px]" />} label={t("Behavior", "ባህሪ")} value={score(ratings?.behavior) || t("Unrated", "ደረጃ የለም")} width={bar(ratings?.behavior)} color="#60a5fa" tint="rgba(96, 165, 250, 0.13)" delay={0.19} />
                  <RateRow icon={<Users className="h-[15px] w-[15px]" />} label={t("Teamwork", "የቡድን ስራ")} value={score(ratings?.teamwork) || t("Unrated", "ደረጃ የለም")} width={bar(ratings?.teamwork)} color="#a78bfa" tint="rgba(167, 139, 250, 0.13)" delay={0.28} />
                </div>
              </section>
              <section className="pk-card">
                <div className="pk-card__head" style={{ marginBottom: "0.5rem" }}>
                  <span className="pk-card__iconbig pk-card__iconbig--emerald">
                    <Zap className="h-5 w-5" />
                  </span>
                  <h2 className="pk-card__title">{t("Consistency", "ቋሚነት")}</h2>
                </div>
                <div className="pk-rates pk-rates--card">
                  <RateRow icon={<Zap className="h-[15px] w-[15px]" />} label={t("Weekly streak", "ሳምንታዊ ተከታታይ")} value={t(`${streak} weeks`, `${streak} ሳምንታት`)} width={Math.min(100, streak * 25)} color="#34d399" tint="rgba(52, 211, 153, 0.13)" delay={0.1} />
                  <RateRow icon={<Check className="h-[15px] w-[15px]" />} label={t("Games played", "የተጫወቱ ጨዋታዎች")} value={String(card.matches_played)} width={Math.min(100, card.matches_played * 5)} color="#16a34a" tint="rgba(22, 163, 74, 0.13)" delay={0.19} />
                  <RateRow icon={<X className="h-[15px] w-[15px]" />} label={t("Missed games", "ያመለጡ ጨዋታዎች")} value={String(missed)} width={pct(missed, matches.length)} color="#fbbf24" tint="rgba(251, 191, 36, 0.13)" delay={0.28} />
                </div>
              </section>
            </div>
          )}

          {tab === "awards" && <AwardsCard list={achievements} open={awardsOpen} onToggle={() => setAwardsOpen((v) => !v)} />}

          {viewing != null && stories[viewing] && (
            <StoryViewer stories={stories} index={viewing} onIndex={setViewing} onClose={() => setViewing(null)} />
          )}
        </>
      )}
    </PlayerShell>
  );
}

const score = (v: number | null | undefined) => (v ? `${v.toFixed(1)} / 5` : "");
const bar = (v: number | null | undefined) => (v ? Math.round((v / 5) * 100) : 0);
