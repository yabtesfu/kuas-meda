"use client";

// The story archive: a dated grid of everything ever posted, tap to replay.

import { useState } from "react";
import Link from "next/link";
import { Star, UserRound } from "lucide-react";
import { PlayerShell, PlayerPageHead, PlayerFootNote } from "@/components/player/player-shell";
import { StoryViewer } from "@/components/profile-stories";
import { useT } from "@/lib/i18n";
import type { Profile, Story } from "@/types/database";

export function ArchiveClient({
  profile,
  archive,
  duesOwed,
  notifCount,
}: {
  profile: Profile;
  archive: Story[];
  duesOwed: number;
  notifCount: number;
}) {
  const t = useT();
  const [viewing, setViewing] = useState<number | null>(null);

  return (
    <PlayerShell
      profile={profile}
      duesOwed={duesOwed}
      notifCount={notifCount}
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
            <button key={s.id} type="button" className="pk-hlm__cell pk-arch__cell" onClick={() => setViewing(i)}>
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={s.image_url} alt="" />
              <span className="pk-hlm__date">
                {new Date(s.created_at).toLocaleDateString("en-US", { day: "numeric", month: "short", year: "numeric" })}
              </span>
              {s.is_highlight && (
                <span className="pk-arch__star" title={s.highlight_name ?? t("Highlight", "ድምቀት")}>
                  <Star className="h-3 w-3 fill-current" />
                </span>
              )}
            </button>
          ))}
        </div>
      )}

      <PlayerFootNote />

      {viewing != null && archive[viewing] && (
        <StoryViewer stories={archive} index={viewing} onIndex={setViewing} onClose={() => setViewing(null)} />
      )}
    </PlayerShell>
  );
}
