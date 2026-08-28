"use client";

// ---------------------------------------------------------------------------
// Player profile, laid out the way LinkedIn lays out a person.
//
// One hero card: cover photo on top (drag a photo onto it to change it), the
// avatar overlapping the cover's bottom left, the name block and Edit profile
// on one row, and the five stat columns closing the card. Stories run as a
// horizontal strip directly under the stats, full width. Then the football
// record beside achievements, and match history closing the page.
// ---------------------------------------------------------------------------

import { useRef, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { CalendarDays, Check, Loader2, Pencil, Star, Trophy, Volleyball } from "lucide-react";
import { PlayerShell, HeroSparks, PlayerFootNote } from "@/components/player/player-shell";
import { HighlightsRow } from "@/components/player/player-stories";
import { EditProfileModal } from "@/components/player/edit-profile-modal";
import { MatchHistoryTable } from "@/components/player/match-history";
import { useLanguage } from "@/lib/i18n";
import { formatBirr, initials as toInitials } from "@/lib/utils";
import { removeCover, updateCover } from "./actions";
import { CoverStudio } from "@/components/player/cover-editor";
import { shrinkImage } from "@/lib/images";
import type { PlayerStats } from "@/lib/data/player";
import type { Profile, Story } from "@/types/database";

export function PlayerProfile({
  profile,
  stories,
  archive,
  stats,
  openEditor = false,
}: {
  profile: Profile;
  stories: Story[];
  /** Everything ever posted, for the highlight picker. */
  archive: Story[];
  stats: PlayerStats;
  /** Arrive with the edit dialog already open (the console's settings gear). */
  openEditor?: boolean;
}) {
  const { lang, t } = useLanguage();
  const router = useRouter();
  const [editing, setEditing] = useState(openEditor);
  const [studio, setStudio] = useState(false);
  const [coverUrl, setCoverUrl] = useState(profile.cover_url ?? null);
  const [coverError, setCoverError] = useState<string | null>(null);
  const [coverBusy, startCover] = useTransition();
  const coverInput = useRef<HTMLInputElement>(null);

  const handle = profile.username ? `@${profile.username}` : profile.full_name;
  const initials = toInitials(profile.full_name);
  const memberSince = new Date(profile.created_at).toLocaleDateString(
    lang === "am" ? "am-ET" : "en-US",
    { month: "short", year: "numeric" },
  );

  const uploadCover = (file: File | undefined) => {
    if (!file) return;
    setCoverError(null);
    startCover(async () => {
      const fd = new FormData();
      fd.append("cover", await shrinkImage(file, 2400));
      const res = await updateCover(fd);
      if (res.ok && res.url) {
        setCoverUrl(res.url);
        setStudio(false);
        router.refresh();
      } else {
        setCoverError(res.error ?? t("Upload failed.", "መጫን አልተሳካም።"));
      }
    });
  };

  const deleteCover = () => {
    setCoverError(null);
    startCover(async () => {
      const res = await removeCover();
      if (res.ok) {
        setCoverUrl(null);
        setStudio(false);
        router.refresh();
      } else {
        setCoverError(res.error ?? t("Could not remove the cover.", "ሽፋኑን ማስወገድ አልተቻለም።"));
      }
    });
  };

  // Achievements: current / max, done when full.
  const ach = [
    { label: t("First match", "የመጀመሪያ ጨዋታ"), cur: Math.min(stats.matchesPlayed, 1), max: 1 },
    { label: t("Regular: five matches", "ቋሚ፡ አምስት ጨዋታዎች"), cur: Math.min(stats.matchesPlayed, 5), max: 5 },
    { label: t("Group starter", "ቡድን ጀማሪ"), cur: Math.min(stats.groupsCreated, 1), max: 1 },
    { label: t("Perfect month", "ፍጹም ወር"), cur: stats.perfectStreakDays, max: 30 },
  ].map((a) => ({ ...a, done: a.cur >= a.max, width: `${Math.round((100 * a.cur) / a.max)}%` }));
  const done = ach.filter((a) => a.done).length;

  return (
    <PlayerShell
      profile={profile}
      duesOwed={stats.duesOwed}
      notifCount={stats.notifCount}
      title="My profile"
      titleAm="የእኔ መገለጫ"
    >
      {/* ---- hero card ---- */}
      <section className="pk-li">
        <div className="pk-li__cover">
          {coverUrl && (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={coverUrl} alt="" />
          )}
          <div className="pk-li__shade" />
          <HeroSparks />
          <input
            ref={coverInput}
            type="file"
            accept="image/*"
            className="hidden"
            onChange={(e) => {
              uploadCover(e.target.files?.[0]);
              e.target.value = "";
            }}
          />
          <button
            type="button"
            className="pk-li__coverbtn"
            onClick={() => setStudio(true)}
            aria-label={t("Edit cover photo", "የሽፋን ፎቶ አርትዕ")}
          >
            {coverBusy ? <Loader2 className="h-4 w-4 animate-spin" /> : <Pencil className="h-4 w-4" />}
          </button>
        </div>

        <div className="pk-li__body">
          <div className="pk-avatar pk-avatar--lg pk-li__avatar">
            <div className="pk-avatar__ring">
              <div className="pk-avatar__inner">
                {profile.avatar_url ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img src={profile.avatar_url} alt="" />
                ) : (
                  initials
                )}
              </div>
            </div>
            <span className="pk-avatar__badge">
              <Star className="h-2.5 w-2.5 fill-[#fbbf24] text-[#fbbf24]" />
              {profile.rating.toFixed(1)}
            </span>
          </div>

          <div className="pk-li__inforow">
            <div className="pk-li__who">
              <div className="pk-li__namerow">
                <h1 className="pk-li__name">{profile.full_name}</h1>
                <Volleyball className="pk-li__ball" aria-hidden />
                <span className="pk-verified">
                  <Check className="h-[11px] w-[11px]" strokeWidth={3} />
                </span>
              </div>
              <p className="pk-li__handle">{handle}</p>
              {profile.bio?.trim() && <p className="pk-li__bio">{profile.bio.trim()}</p>}
              {coverError && <p className="pk-help pk-help--error">{coverError}</p>}
            </div>

            <div className="pk-li__side">
              <button type="button" onClick={() => setEditing(true)} className="pk-btn pk-btn--primary">
                <Pencil className="h-3.5 w-3.5" />
                {t("Edit profile", "መገለጫ ያርትዑ")}
              </button>
              <div className="pk-li__stats">
                <div className="pk-stat">
                  <p className="pk-stat__label">{t("Rating", "ደረጃ")}</p>
                  <p className="pk-stat__value">
                    <Star className="h-[12px] w-[12px] fill-[#fbbf24] text-[#fbbf24]" />
                    {profile.rating.toFixed(1)}
                  </p>
                </div>
                <div className="pk-stat">
                  <p className="pk-stat__label">{t("Reliability", "ታማኝነት")}</p>
                  <p className="pk-stat__value pk-stat__value--green">{profile.reliability_score}%</p>
                </div>
                <div className="pk-stat">
                  <p className="pk-stat__label">{t("Matches", "ጨዋታዎች")}</p>
                  <p className="pk-stat__value">{stats.matchesPlayed}</p>
                </div>
                <div className="pk-stat">
                  <p className="pk-stat__label">{t("Groups", "ቡድኖች")}</p>
                  <p className="pk-stat__value">{stats.groupsJoined}</p>
                </div>
                <div className="pk-stat">
                  <p className="pk-stat__label">{t("Member since", "አባል ከሆኑበት")}</p>
                  <p className="pk-stat__value">{memberSince}</p>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {studio && (
        <CoverStudio
          coverUrl={coverUrl}
          busy={coverBusy}
          onClose={() => setStudio(false)}
          onPick={() => coverInput.current?.click()}
          onSave={(file) => uploadCover(file)}
          onDelete={deleteCover}
        />
      )}

      {/* ---- highlights and live stories, bare, right under the stats ---- */}
      <HighlightsRow stories={stories} archive={archive} />

      {/* ---- record + achievements ---- */}
      <div className="pk-grid pk-grid--duo">
        <section className="pk-card">
          <div className="pk-card__head" style={{ marginBottom: "0.5rem" }}>
            <span className="pk-card__icon">
              <Trophy className="h-3.5 w-3.5" />
            </span>
            <h2 className="pk-card__title">{t("Football record", "የእግር ኳስ መዝገብ")}</h2>
          </div>
          <div className="pk-record__row">
            <span>{t("Matches played", "የተጫወቷቸው ጨዋታዎች")}</span>
            <span>{stats.matchesPlayed}</span>
          </div>
          <div className="pk-record__row">
            <span>{t("Groups joined", "የተቀላቀሏቸው ቡድኖች")}</span>
            <span>{stats.groupsJoined}</span>
          </div>
          <div className="pk-record__row">
            <span>{t("Fields visited", "የጎበኟቸው ሜዳዎች")}</span>
            <span>{stats.fieldsVisited}</span>
          </div>
          <div className="pk-record__row">
            <span>{t("Attendance on time", "በሰዓቱ መገኘት")}</span>
            <span className="pk-green">{stats.attendancePct}%</span>
          </div>
          <div className="pk-record__row">
            <span>{t("Dues owed", "ያለብዎት ክፍያ")}</span>
            <span className={stats.duesOwed > 0 ? "pk-amber" : "pk-mint"}>{formatBirr(stats.duesOwed)}</span>
          </div>
        </section>

        <section className="pk-card">
          <div className="pk-card__head pk-card__head--between" style={{ marginBottom: "0.4rem" }}>
            <h2 className="pk-card__title">{t("Achievements", "ስኬቶች")}</h2>
            <span className="pk-badge pk-badge--muted">{t(`${done} of 4`, `ከ4 ${done}`)}</span>
          </div>
          {ach.map((a) => (
            <div key={a.label} className="pk-ach__row">
              <span className={`pk-ach__chip ${a.done ? "is-done" : ""}`}>
                <Trophy className="h-[15px] w-[15px]" />
              </span>
              <div className="min-w-0 flex-1">
                <p className="pk-ach__label">{a.label}</p>
                <div className="pk-ach__track">
                  <div className={`pk-ach__fill ${a.done ? "is-done" : ""}`} style={{ width: a.width }} />
                </div>
              </div>
              <span className="pk-ach__count">
                {a.cur}/{a.max}
              </span>
            </div>
          ))}
        </section>
      </div>

      {/* ---- match history, full width ---- */}
      <section className="pk-card">
        <div className="pk-card__head" style={{ marginBottom: "0.75rem" }}>
          <span className="pk-card__icon">
            <CalendarDays className="h-3.5 w-3.5" />
          </span>
          <div>
            <h2 className="pk-card__title">{t("Match history", "የጨዋታ ታሪክ")}</h2>
            <p className="pk-card__desc">
              {t("Your recent games and how each one went.", "የቅርብ ጊዜ ጨዋታዎችዎ እና እያንዳንዱ እንዴት እንደሄደ።")}
            </p>
          </div>
        </div>
        <MatchHistoryTable rows={stats.history.slice(0, 6)} />
      </section>

      <PlayerFootNote />

      {editing && <EditProfileModal profile={profile} onClose={() => setEditing(false)} />}
    </PlayerShell>
  );
}
