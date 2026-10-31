"use client";

// The friend rows and the player search, shared by the Friends page, the
// profile's Friends tab and the Find groups search.

import Link from "next/link";
import { useEffect, useState, type ReactNode } from "react";
import { Loader2, Search, X } from "lucide-react";
import { FriendButton } from "@/components/player/chat-buttons";
import { searchPlayers } from "@/app/messages/actions";
import { useLanguage } from "@/lib/i18n";
import { initials as toInitials } from "@/lib/utils";
import type { PlayerSearchHit } from "@/lib/data/messages";
import type { Profile } from "@/types/database";

/** A friend or a request: avatar, name and handle, the actions on the right. */
export function FriendRow({
  player,
  children,
}: {
  player: Pick<Profile, "id" | "full_name" | "username" | "avatar_url" | "reliability_score">;
  children: ReactNode;
}) {
  const { t } = useLanguage();
  return (
    <div className="pk-friend">
      <Link href={`/players/${player.username ?? player.id}`} className="pk-friend__avatar">
        {player.avatar_url ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={player.avatar_url} alt="" />
        ) : (
          toInitials(player.full_name)
        )}
      </Link>
      <span className="min-w-0 flex-1">
        <Link href={`/players/${player.username ?? player.id}`} className="pk-friend__name pk-playerlink">
          {player.full_name}
        </Link>
        <span className="pk-friend__meta">
          {player.username ? `@${player.username} · ` : ""}
          {t(`${player.reliability_score}% reliable`, `${player.reliability_score}% ታማኝ`)}
        </span>
      </span>
      <span className="flex flex-wrap items-center justify-end gap-1.5">{children}</span>
    </div>
  );
}

/** The notice for a live database that has not run migration-friends.sql. */
export function FriendsSetupNotice() {
  const { t } = useLanguage();
  return (
    <p className="pk-fsearch__notice" role="status">
      {t(
        "Friend search isn't set up on this server yet: supabase/migration-friends.sql has to run in the Supabase SQL editor.",
        "የጓደኛ ፍለጋ በዚህ አገልጋይ ላይ ገና አልተዘጋጀም፦ supabase/migration-friends.sql በ Supabase SQL editor ውስጥ መስራት አለበት።",
      )}
    </p>
  );
}

/**
 * Find a player by name or @username. The database does the matching,
 * spelling mistakes included, and says where this player stands with each
 * hit, so the pill starts in the right state. `autoFocus` puts the cursor in
 * the box on the Friends page, where searching is the point.
 */
export function FriendSearch({ autoFocus = false }: { autoFocus?: boolean }) {
  const { t } = useLanguage();
  const [query, setQuery] = useState("");
  const [hits, setHits] = useState<PlayerSearchHit[] | null>(null);
  const [searching, setSearching] = useState(false);
  const [needsMigration, setNeedsMigration] = useState(false);

  useEffect(() => {
    const q = query.trim();
    if (q.replace(/^@/, "").length < 2) {
      setHits(null);
      setSearching(false);
      return;
    }
    setSearching(true);
    let stale = false;
    const id = window.setTimeout(async () => {
      const res = await searchPlayers(q);
      if (stale) return;
      setHits(res.hits);
      setNeedsMigration(res.needsMigration);
      setSearching(false);
    }, 250);
    return () => {
      stale = true;
      window.clearTimeout(id);
    };
  }, [query]);

  return (
    <div className="pk-fsearch">
      <label className="pk-fb__input">
        {searching ? <Loader2 className="h-4 w-4 flex-shrink-0 animate-spin" /> : <Search className="h-4 w-4 flex-shrink-0" />}
        <input
          type="search"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder={t("Search by name or @username", "በስም ወይም በ@የተጠቃሚ ስም ይፈልጉ")}
          aria-label={t("Find players", "ተጫዋቾችን ይፈልጉ")}
          autoComplete="off"
          enterKeyHint="search"
          autoFocus={autoFocus}
        />
        {query && (
          <button type="button" className="pk-fsearch__clear" aria-label={t("Clear", "ያጽዱ")} onClick={() => setQuery("")}>
            <X className="h-4 w-4" />
          </button>
        )}
      </label>
      {needsMigration && <FriendsSetupNotice />}
      {hits && hits.length === 0 && !searching && !needsMigration && (
        <p className="pk-fsearch__none">{t("No player matches that", "ያንን የሚመሳሰል ተጫዋች የለም")}</p>
      )}
      {hits && hits.length > 0 && (
        <div className="pk-friends pk-fsearch__hits" aria-live="polite">
          {hits.map((hit) => (
            <FriendRow key={hit.id} player={hit}>
              <FriendButton otherId={hit.id} state={hit.friend_state} friendshipId={hit.friendship_id} />
            </FriendRow>
          ))}
        </div>
      )}
    </div>
  );
}
