"use client";

// The story archive: a dated grid of everything ever posted, tap to replay.

import { useState } from "react";
import Link from "next/link";
import { Images, Star, UserRound } from "lucide-react";
import { PlayerShell, PlayerPageHead } from "@/components/player/player-shell";
import { StoryViewer } from "@/components/profile-stories";
import { useLanguage } from "@/lib/i18n";
import type { Profile, Story } from "@/types/database";

export function ArchiveClient({
  profile,
  archive,
  duesOwed,
  notifCount,
  friendRequests = 0,
}: {
  profile: Profile;
  archive: Story[];
  duesOwed: number;
  notifCount: number;
  friendRequests?: number;
}) {
  const { lang, t } = useLanguage();
  const [viewing, setViewing] = useState<number | null>(null);
  const highlights = archive.filter((s) => s.is_highlight).length;
  const dateOf = (iso: string) =>
    new Date(iso).toLocaleDateString(lang === "am" ? "am-ET" : "en-US", {
      day: "numeric",
      month: "short",
      year: "numeric",
    });

  return (
    <PlayerShell
      profile={profile}
      duesOwed={duesOwed}
      notifCount={notifCount}
      friendRequests={friendRequests}
      title="Archive"
      titleAm="ማህደር"
    >
      <PlayerPageHead
        title={t("Story archive", "የታሪክ ማህደር")}
        actions={
          <Link href="/profile" className="pk-ghostbtn">
            <UserRound className="h-3.5 w-3.5" />
            {t("Back to profile", "ወደ መገለጫ ተመለስ")}
          </Link>
        }
      />

      <section className="pk-card">
        <div className="pk-card__head pk-card__head--between">
          <div>
            <span className="pk-card__icon">
              <Images className="h-3.5 w-3.5" />
            </span>
            <div>
              <h2 className="pk-card__title">{t("Every story", "እያንዳንዱ ታሪክ")}</h2>
              <p className="pk-card__desc">
                {t("Tap one to replay it. Starred ones sit in a highlight.", "ለመመልከት አንዱን ይንኩ። ኮከብ ያላቸው በድምቀት ውስጥ ናቸው።")}
              </p>
            </div>
          </div>
          {archive.length > 0 && (
            <span className="pk-badge pk-badge--muted">
              {t(
                `${archive.length} ${archive.length === 1 ? "story" : "stories"} · ${highlights} in highlights`,
                `${archive.length} ታሪኮች · ${highlights} በድምቀት`,
              )}
            </span>
          )}
        </div>

        {archive.length === 0 ? (
          <div className="pk-empty">
            <p className="pk-empty__title">{t("Nothing archived yet", "ገና ምንም አልተቀመጠም")}</p>
            <p className="pk-empty__sub">
              {t("Every story you post lands here after its 24 hours.", "የሚለጥፉት እያንዳንዱ ታሪክ ከ24 ሰዓቱ በኋላ እዚህ ይገባል።")}
            </p>
            <Link href="/dashboard/player" className="pk-btn pk-btn--primary" style={{ fontSize: "0.82rem" }}>
              {t("Post a story", "ታሪክ ለጥፍ")}
            </Link>
          </div>
        ) : (
          <div className="pk-arch">
            {archive.map((s, i) => (
              <button
                key={s.id}
                type="button"
                className="pk-hlm__cell pk-arch__cell"
                onClick={() => setViewing(i)}
                aria-label={t(`Replay the story from ${dateOf(s.created_at)}`, `የ${dateOf(s.created_at)} ታሪክ አጫውት`)}
              >
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={s.image_url} alt="" />
                <span className="pk-hlm__date">{dateOf(s.created_at)}</span>
                {s.is_highlight && (
                  <span className="pk-arch__star" title={s.highlight_name ?? t("Highlight", "ድምቀት")}>
                    <Star className="h-3 w-3 fill-current" />
                  </span>
                )}
              </button>
            ))}
          </div>
        )}
      </section>

      {viewing != null && archive[viewing] && (
        <StoryViewer stories={archive} index={viewing} onIndex={setViewing} onClose={() => setViewing(null)} />
      )}

    </PlayerShell>
  );
}
