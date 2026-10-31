"use client";

// ---------------------------------------------------------------------------
// Friends. The search at the top is the way in; below it the three lists a
// player asks for in this order: requests waiting on them, their friends,
// and the requests they sent. Each section says how many it holds so the
// counts the profile shows have one home.
// ---------------------------------------------------------------------------

import Link from "next/link";
import { UserPlus, Users } from "lucide-react";
import { PlayerPageHead, PlayerShell } from "@/components/player/player-shell";
import { FriendRow, FriendSearch } from "@/components/player/friends";
import { FriendButton, MessageButton } from "@/components/player/chat-buttons";
import { useLanguage } from "@/lib/i18n";
import type { FriendRows } from "@/lib/data/messages";
import type { ConsoleCounts } from "@/lib/data/player";
import type { Profile } from "@/types/database";

export function FriendsClient({
  profile,
  friends,
  counts,
}: {
  profile: Profile;
  friends: FriendRows;
  counts: ConsoleCounts;
}) {
  const { t } = useLanguage();
  const n = friends.friends.length;

  return (
    <PlayerShell
      profile={profile}
      duesOwed={counts.duesOwed}
      notifCount={counts.notifCount}
      unreadMessages={counts.unreadMessages}
      friendRequests={friends.incoming.length}
      title="Friends"
      titleAm="ጓደኞች"
    >
      <PlayerPageHead
        eyebrow={t(n === 1 ? "1 friend" : `${n} friends`, `${n} ጓደኞች`)}
        title={t("Friends", "ጓደኞች")}
        phoneAccount
      />

      <section className="pk-card">
        <FriendSearch autoFocus />
      </section>

      {friends.incoming.length > 0 && (
        <section className="pk-card pk-fr__section">
          <h2 className="pk-subtitle pk-fr__title">
            {t("Requests", "ጥያቄዎች")}
            <span className="pk-fr__count">{friends.incoming.length}</span>
          </h2>
          <div className="pk-friends">
            {friends.incoming.map(({ friendship, player }) => (
              <FriendRow key={friendship.id} player={player}>
                <FriendButton otherId={player.id} state="incoming" friendshipId={friendship.id} />
              </FriendRow>
            ))}
          </div>
        </section>
      )}

      <section className="pk-card pk-fr__section">
        <h2 className="pk-subtitle pk-fr__title">
          {t("Friends", "ጓደኞች")}
          <span className="pk-fr__count">{n}</span>
        </h2>
        {n === 0 ? (
          <div className="pk-empty pk-empty--roomy">
            <span className="pk-empty__icon">
              <Users className="h-5 w-5" />
            </span>
            <p className="pk-empty__title">{t("No friends yet", "ገና ጓደኛ የለም")}</p>
            <p className="pk-empty__sub">
              {t(
                "Search a name or @username above, or add the players you join games with from any squad list.",
                "ከላይ ስም ወይም @የተጠቃሚ ስም ይፈልጉ፣ ወይም አብረው የሚጫወቷቸውን ተጫዋቾች ከማንኛውም የቡድን ዝርዝር ይጨምሩ።",
              )}
            </p>
            <Link href="/groups" className="pk-btn pk-btn--secondary pk-btn--sm">
              {t("Find groups", "ቡድኖች ያግኙ")}
            </Link>
          </div>
        ) : (
          <div className="pk-friends">
            {friends.friends.map(({ friendship, player }) => (
              <FriendRow key={friendship.id} player={player}>
                <MessageButton otherId={player.id} className="pk-btn pk-btn--primary pk-btn--sm" />
                <FriendButton otherId={player.id} state="friends" friendshipId={friendship.id} />
              </FriendRow>
            ))}
          </div>
        )}
      </section>

      {friends.outgoing.length > 0 && (
        <section className="pk-card pk-fr__section">
          <h2 className="pk-subtitle pk-fr__title">
            {t("Sent", "የተላኩ")}
            <span className="pk-fr__count">{friends.outgoing.length}</span>
          </h2>
          <p className="pk-fr__hint">
            <UserPlus className="h-3.5 w-3.5" aria-hidden />
            {t("Waiting on them. Tap Pending to take a request back.", "እነሱን በመጠበቅ ላይ። ጥያቄ ለመመለስ በመጠበቅ ላይ የሚለውን ይንኩ።")}
          </p>
          <div className="pk-friends">
            {friends.outgoing.map(({ friendship, player }) => (
              <FriendRow key={friendship.id} player={player}>
                <FriendButton otherId={player.id} state="pending" friendshipId={friendship.id} />
              </FriendRow>
            ))}
          </div>
        </section>
      )}
    </PlayerShell>
  );
}
