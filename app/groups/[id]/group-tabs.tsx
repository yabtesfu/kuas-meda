"use client";

// ---------------------------------------------------------------------------
// A group's page in the player console: the head, then Overview, Matches,
// Chat and (for the owner and admins) Requests. The tab lives in ?tab= so a
// bell row or a toast can open the right one.
// ---------------------------------------------------------------------------

import Image from "next/image";
import Link from "next/link";
import { useState } from "react";
import { ArrowLeft, Check, Share2 } from "lucide-react";
import { ChromeBell } from "@/components/player/player-shell";
import { ChatStream, type CallupInfo } from "@/components/player/group-chat";
import { useLanguage } from "@/lib/i18n";
import { cn, initials } from "@/lib/utils";
import type { FriendState } from "@/lib/data/messages";
import type { GroupPage } from "@/lib/data/groups";
import type { Field, FieldSlot, GroupApplication, Message, PlayerPreferences, Profile, Rating } from "@/types/database";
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
  /** The viewer's own group when it is another one: they can't join this. */
  otherGroupId: string | null;
  /** The viewer's football preferences, for the match panel. */
  prefs: PlayerPreferences;
  chat: { conversationId: string; messages: Message[]; names: Record<string, string> } | null;
}

export function GroupTabs(props: GroupTabsProps) {
  const { t } = useLanguage();
  const { page, viewer, callups, chat } = props;
  const { group, role } = page;
  const manager = role === "captain" || role === "admin";
  const deleted = group.status === "deleted";

  const tabs: [GroupTab, string][] = [
    ["overview", t("Overview")],
    ...(role || deleted ? ([["matches", t("Matches")], ["chat", t("Chat")]] as [GroupTab, string][]) : []),
    ...(manager ? ([["requests", t(`Requests${page.applications.length ? ` ${page.applications.length}` : ""}`)]] as [GroupTab, string][]) : []),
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

  const full = group.current_players >= group.max_players;
  const [statusText, statusTone] = deleted
    ? [t("Closed down"), "bad"]
    : group.status === "closed"
      ? [t("Not recruiting"), "muted"]
      : full
        ? [t("Full"), "warn"]
        : [t("Open"), "ok"];
  const captain = page.members.find((m) => m.status === "active" && m.role_in_group === "captain")?.player;
  const cover = group.field?.image_url ?? page.upcoming[0]?.field?.image_url ?? null;

  return (
    <>
      <section className="pk-fd__hero pk-gd__hero">
        <span aria-hidden className="pk-fd__media">
          {cover ? (
            <Image src={cover} alt="" fill priority sizes="(max-width: 1060px) 100vw, 1120px" className="pk-fd__photo object-cover" />
          ) : null}
          <span className="pk-gd__scrim" />
        </span>
        <div className="pk-fd__herobar">
          <Link href="/groups" className="pk-fd__glass" aria-label={t("All groups")}>
            <ArrowLeft className="h-[18px] w-[18px]" />
          </Link>
          <span className="pk-gd__tools">
            <ShareGroup title={group.title} />
            <span className="pk-fd__chrome">
              <ChromeBell />
            </span>
          </span>
        </div>
      </section>

      <header className="pk-gd__head">
        <div className="pk-gd__titlerow">
          <h1 className="pk-gd__name">{group.title}</h1>
          <span className={`pk-pill pk-pill--${statusTone}`}>{statusText}</span>
        </div>
        {captain && (
          <p className="pk-gd__by">
            <span className="pk-gd__byface" aria-hidden>
              {captain.avatar_url ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={captain.avatar_url} alt="" />
              ) : (
                initials(captain.full_name)
              )}
            </span>
            <span>
              {t("Organized by")}{" "}
              <Link href={`/players/${captain.username ?? captain.id}`} className="pk-playerlink">
                {captain.full_name}
              </Link>
            </span>
          </p>
        )}
      </header>

      {page.needsMigration && (
        <p className="pk-fsearch__notice" role="status">
          {t(
            "Lasting groups aren't set up on this server yet: run supabase/migration-lasting-groups-1.sql, then -2.sql, in the Supabase SQL editor.",
          )}
        </p>
      )}

      {tabs.length > 1 && (
        <nav aria-label={t("Group sections")} className="pk-fb__chips pk-gp__tabs">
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
        <section className="pk-msg__thread pk-gp__chat" aria-label={t("Group chat")}>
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
              {t("The chat opens when the first player joins.")}
            </p>
          )}
        </section>
      )}
    </>
  );
}

/** Shares the group's link, or copies it where the browser can't share. */
function ShareGroup({ title }: { title: string }) {
  const { t } = useLanguage();
  const [copied, setCopied] = useState(false);
  const share = async () => {
    const url = `${window.location.origin}${window.location.pathname}`;
    if (navigator.share) {
      try {
        await navigator.share({ title, url });
      } catch {
        // The player closed the share sheet.
      }
      return;
    }
    try {
      await navigator.clipboard.writeText(url);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2000);
    } catch {
      // No clipboard either: nothing to do.
    }
  };
  return (
    <button type="button" className="pk-fd__glass" onClick={share} aria-label={copied ? t("Link copied") : t("Share this group")}>
      {copied ? <Check className="h-[18px] w-[18px]" /> : <Share2 className="h-[18px] w-[18px]" />}
      <span className="sr-only" aria-live="polite">
        {copied ? t("Link copied") : ""}
      </span>
    </button>
  );
}
