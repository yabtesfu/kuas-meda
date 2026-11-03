"use client";

// ---------------------------------------------------------------------------
// A group's page in the player console: the head, then Overview, Matches,
// Chat and (for the owner and admins) Requests. The tab lives in ?tab= so a
// bell row or a toast can open the right one.
// ---------------------------------------------------------------------------

import Link from "next/link";
import { useState } from "react";
import { ArrowLeft } from "lucide-react";
import { PlayerPageHead } from "@/components/player/player-shell";
import { ChatStream, type CallupInfo } from "@/components/player/group-chat";
import { useLanguage } from "@/lib/i18n";
import { cn } from "@/lib/utils";
import type { FriendState } from "@/lib/data/messages";
import type { GroupPage } from "@/lib/data/groups";
import type { MatchBreakdown } from "@/lib/match-score";
import type { Field, FieldSlot, GroupApplication, Message, Profile, Rating } from "@/types/database";
import { OverviewTab } from "./overview-tab";
import { MatchesTab } from "./matches-tab";
import { RequestsTab } from "./requests-tab";

export type GroupTab = "overview" | "matches" | "chat" | "requests";

export interface InviteFriend {
  player: Profile;
  /** "this" when they are already in this group, "other" when in another. */
  inGroup: "this" | "other" | null;
  invited: boolean;
}

export interface GroupTabsProps {
  initialTab: GroupTab;
  viewer: Profile;
  page: GroupPage;
  callups: Record<string, CallupInfo>;
  friendStates: Record<string, { state: FriendState; id: string | null }>;
  inviteFriends: InviteFriend[];
  bookFields: (Field & { slots: FieldSlot[] })[];
  applicantRatings: Rating[];
  myRatings: Rating[];
  myApplication: GroupApplication | null;
  inAnotherGroup: boolean;
  score: number;
  breakdown: MatchBreakdown;
  chat: { conversationId: string; messages: Message[]; names: Record<string, string> } | null;
}

export function GroupTabs(props: GroupTabsProps) {
  const { t } = useLanguage();
  const { page, viewer, callups, chat } = props;
  const { group, role } = page;
  const manager = role === "captain" || role === "admin";
  const deleted = group.status === "deleted";

  const tabs: [GroupTab, string][] = [
    ["overview", t("Overview", "አጠቃላይ")],
    ...(role || deleted ? ([["matches", t("Matches", "ጨዋታዎች")], ["chat", t("Chat", "ውይይት")]] as [GroupTab, string][]) : []),
    ...(manager ? ([["requests", t(`Requests${page.applications.length ? ` ${page.applications.length}` : ""}`, `ጥያቄዎች${page.applications.length ? ` ${page.applications.length}` : ""}`)]] as [GroupTab, string][]) : []),
  ];
  const allowed = tabs.map(([key]) => key);
  const [tab, setTab] = useState<GroupTab>(allowed.includes(props.initialTab) ? props.initialTab : "overview");

  const pick = (key: GroupTab) => {
    setTab(key);
    const url = new URL(window.location.href);
    if (key === "overview") url.searchParams.delete("tab");
    else url.searchParams.set("tab", key);
    window.history.replaceState(null, "", url);
  };

  const roleLine =
    role === "captain"
      ? t("You own this group", "የዚህ ቡድን ባለቤት ነዎት")
      : role === "admin"
        ? t("You're an admin here", "እዚህ አስተዳዳሪ ነዎት")
        : role === "player"
          ? t("You're a member", "አባል ነዎት")
          : group.status === "closed"
            ? t("Not taking applications", "ማመልከቻ አይቀበልም")
            : deleted
              ? t("Closed down", "ተዘግቷል")
              : t("Recruiting", "ተጫዋች እየፈለገ");

  return (
    <>
      <PlayerPageHead
        eyebrow={`${roleLine} · ${t(`${group.current_players} of ${group.max_players} players`, `${group.current_players} ከ${group.max_players} ተጫዋቾች`)}`}
        title={group.title}
        actions={
          <Link href="/groups" className="pk-ghostbtn">
            <ArrowLeft className="h-3.5 w-3.5" />
            {t("All groups", "ሁሉም ቡድኖች")}
          </Link>
        }
        phoneAccount
      />

      {page.needsMigration && (
        <p className="pk-fsearch__notice" role="status">
          {t(
            "Lasting groups aren't set up on this server yet: run supabase/migration-lasting-groups-1.sql, then -2.sql, in the Supabase SQL editor.",
            "ዘላቂ ቡድኖች በዚህ አገልጋይ ላይ ገና አልተዘጋጁም፦ supabase/migration-lasting-groups-1.sql ከዚያ -2.sql በ Supabase SQL editor ውስጥ ያስኪዱ።",
          )}
        </p>
      )}

      {tabs.length > 1 && (
        <nav aria-label={t("Group sections", "የቡድን ክፍሎች")} className="pk-fb__chips pk-gp__tabs">
          {tabs.map(([key, label]) => (
            <button
              key={key}
              type="button"
              className={cn("pk-fb__chip", tab === key && "is-on")}
              aria-pressed={tab === key}
              onClick={() => pick(key)}
            >
              {label}
            </button>
          ))}
        </nav>
      )}

      {tab === "overview" && <OverviewTab {...props} onTab={pick} />}
      {tab === "matches" && <MatchesTab page={page} viewer={viewer} myRatings={props.myRatings} callups={callups} />}
      {tab === "requests" && manager && (
        <RequestsTab page={page} applicantRatings={props.applicantRatings} />
      )}
      {tab === "chat" && (
        <section className="pk-msg__thread pk-gp__chat" aria-label={t("Group chat", "የቡድን ውይይት")}>
          {chat ? (
            <ChatStream
              viewerId={viewer.id}
              conversationId={chat.conversationId}
              initial={chat.messages}
              names={chat.names}
              readOnly={deleted || !role}
              group={{ groupId: group.id, canManage: manager, isMember: !!role, pinnedId: page.pinnedMessageId, callups }}
            />
          ) : (
            <p className="pk-msg__hint">
              {t("The chat opens when the first player joins.", "የመጀመሪያው ተጫዋች ሲቀላቀል ውይይቱ ይከፈታል።")}
            </p>
          )}
        </section>
      )}
    </>
  );
}
