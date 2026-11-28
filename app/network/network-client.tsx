"use client";

// ---------------------------------------------------------------------------
// My network: friends and groups in one place, after Network.dc.html in the
// 2026-11-28 console export. A "Manage your connections" list on the left
// (Discover, Friends, Groups, Events, each with its own hue) switches the
// panel on the right, with the player's group under it. Discover holds one
// search for players and groups, what is waiting on the player, people they
// may know, and groups around them. Events are the open matches nearby that
// still need players.
// ---------------------------------------------------------------------------

import Link from "next/link";
import { useEffect, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import type { CSSProperties } from "react";
import { ArrowRight, CalendarDays, ChevronRight, Loader2, MapPin, Search, Shield, UserPlus, Users, X } from "lucide-react";
import { PlayerPageHead, PlayerShell } from "@/components/player/player-shell";
import { FriendRow, FriendsSetupNotice } from "@/components/player/friends";
import { FriendButton, MessageButton } from "@/components/player/chat-buttons";
import { searchPlayers } from "@/app/messages/actions";
import { respondToInvite, withdrawApplication } from "@/app/groups/actions";
import { lookupContact, searchGroups, type GroupHit } from "./actions";
import { useT } from "@/lib/i18n";
import { cn, initials } from "@/lib/utils";
import type { FriendRows, PlayerSearchHit } from "@/lib/data/messages";
import type { ConsoleCounts } from "@/lib/data/player";
import type { Network, NetworkEvent, NetworkGroup, Suggestion } from "@/lib/data/network";
import type { Profile } from "@/types/database";

export type NetworkView = "home" | "friends" | "groups" | "events";

export function NetworkClient({
  profile,
  friends,
  counts,
  network,
  myGroup,
  initialView,
}: {
  profile: Profile;
  friends: FriendRows;
  counts: ConsoleCounts;
  network: Network;
  myGroup: { id: string; title: string; current_players: number; max_players: number } | null;
  initialView: NetworkView;
}) {
  const t = useT();
  const [view, setView] = useState<NetworkView>(initialView);
  const pick = (next: NetworkView) => {
    setView(next);
    const url = new URL(window.location.href);
    if (next === "home") url.searchParams.delete("view");
    else url.searchParams.set("view", next);
    window.history.replaceState(null, "", url);
    window.scrollTo({ top: 0 });
  };

  const groupCount = (myGroup ? 1 : 0) + network.groups.filter((g) => g.reason === "previous").length;
  const panel: { key: NetworkView; label: string; sub: string; count: number | null; Icon: typeof Users; hue: string }[] = [
    { key: "home", label: t("Discover"), sub: t("Search and requests"), count: null, Icon: Search, hue: "56, 189, 248" },
    { key: "friends", label: t("Friends"), sub: t("People you play with"), count: friends.friends.length, Icon: Users, hue: "34, 197, 94" },
    { key: "groups", label: t("Groups"), sub: t("Your group and past ones"), count: groupCount, Icon: Shield, hue: "167, 139, 250" },
    { key: "events", label: t("Events"), sub: t("Open matches near you"), count: network.events.length, Icon: CalendarDays, hue: "245, 158, 11" },
  ];
  const waiting = friends.incoming.length + network.invites.length;

  return (
    <PlayerShell
      profile={profile}
      duesOwed={counts.duesOwed}
      notifCount={counts.notifCount}
      unreadMessages={counts.unreadMessages}
      friendRequests={friends.incoming.length}
      title="My network"
    >
      <PlayerPageHead
        eyebrow={waiting > 0 ? t(`${waiting} waiting on you`) : t("Friends, groups and open matches")}
        title={t("My network")}
        phoneAccount
      />

      <div className="pk-net">
        <aside className="pk-net__side">
          <nav className="pk-net__panel" aria-labelledby="net-panel">
            <p id="net-panel" className="pk-net__paneltitle">
              {t("Manage your connections")}
            </p>
            {panel.map(({ key, label, sub, count, Icon, hue }) => (
              <button
                key={key}
                type="button"
                className={cn("pk-net__link", view === key && "is-on")}
                onClick={() => pick(key)}
                aria-pressed={view === key}
              >
                <span className="pk-hue" style={{ "--row-hue": hue } as CSSProperties}>
                  <Icon className="h-5 w-5" aria-hidden />
                </span>
                <span className="pk-net__linktext">
                  <b>{label}</b>
                  <small>{sub}</small>
                </span>
                {count !== null && <span className="pk-net__linkcount">{count}</span>}
                <ChevronRight className="pk-net__chev h-4 w-4" aria-hidden />
              </button>
            ))}
          </nav>
          {myGroup && (
            <Link href={`/groups/${myGroup.id}`} className="pk-net__mine">
              <span className="pk-net__mineicon">
                <Users className="h-[22px] w-[22px]" aria-hidden />
              </span>
              <span className="pk-net__minetext">
                <small>{t("Your group")}</small>
                <b>{myGroup.title}</b>
                <span>{t(`${myGroup.current_players} of ${myGroup.max_players} players`)}</span>
              </span>
              <ArrowRight className="h-5 w-5 flex-shrink-0 opacity-70" aria-hidden />
            </Link>
          )}
        </aside>

        <div className="pk-net__main">
          {network.needsMigration && <FriendsSetupNotice />}

          {view === "home" && (
            <>
              <NetworkSearch />
              <Pending friends={friends} network={network} />
              <Suggestions people={network.suggestions} />
              <GroupsCard groups={network.groups} />
            </>
          )}

          {view === "friends" && <FriendsList friends={friends} />}
          {view === "groups" && <GroupsCard groups={network.groups} full myGroup={myGroup} />}
          {view === "events" && <EventsList events={network.events} />}
        </div>
      </div>
    </PlayerShell>
  );
}

// ---------------------------------------------------------------------------
// One search for players and groups. An exact phone number or email looks the
// player up directly; anything else searches names, @handles and group names.
// ---------------------------------------------------------------------------
function NetworkSearch() {
  const t = useT();
  const [query, setQuery] = useState("");
  const [people, setPeople] = useState<PlayerSearchHit[] | null>(null);
  const [groups, setGroups] = useState<GroupHit[]>([]);
  const [note, setNote] = useState<string | null>(null);
  const [searching, setSearching] = useState(false);

  useEffect(() => {
    const q = query.trim();
    const contact = /@.+\./.test(q) || q.replace(/\D/g, "").length >= 9;
    if (q.replace(/^@/, "").length < 2) {
      setPeople(null);
      setGroups([]);
      setNote(null);
      setSearching(false);
      return;
    }
    setSearching(true);
    let stale = false;
    const id = window.setTimeout(async () => {
      if (contact) {
        const res = await lookupContact(q);
        if (stale) return;
        setPeople(res.hit ? [res.hit] : []);
        setGroups([]);
        setNote(res.error ?? null);
      } else {
        const [players, found] = await Promise.all([searchPlayers(q), q.startsWith("@") ? Promise.resolve([]) : searchGroups(q)]);
        if (stale) return;
        setPeople(players.hits);
        setGroups(found);
        setNote(null);
      }
      setSearching(false);
    }, contact ? 600 : 250);
    return () => {
      stale = true;
      window.clearTimeout(id);
    };
  }, [query]);

  const nothing = people && people.length === 0 && groups.length === 0 && !searching;
  return (
    <div className="pk-fsearch">
      <label className="pk-fb__input pk-net__search">
        {searching ? <Loader2 className="h-5 w-5 flex-shrink-0 animate-spin" /> : <Search className="h-5 w-5 flex-shrink-0" />}
        <input
          type="search"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder={t("Name, group, phone or email")}
          aria-label={t("Search your network")}
          autoComplete="off"
          enterKeyHint="search"
        />
        {query && (
          <button type="button" className="pk-fsearch__clear" aria-label={t("Clear")} onClick={() => setQuery("")}>
            <X className="h-4 w-4" />
          </button>
        )}
      </label>
      {note && <p className="pk-fsearch__none">{note}</p>}
      {nothing && !note && <p className="pk-fsearch__none">{t("Nobody and no group matches that")}</p>}
      {people && people.length > 0 && (
        <div className="pk-net__hits" aria-live="polite">
          <p className="pk-net__label">{t("Players")}</p>
          <div className="pk-friends">
            {people.map((hit) => (
              <FriendRow key={hit.id} player={hit}>
                <FriendButton otherId={hit.id} state={hit.friend_state} friendshipId={hit.friendship_id} />
              </FriendRow>
            ))}
          </div>
        </div>
      )}
      {groups.length > 0 && (
        <div className="pk-net__hits">
          <p className="pk-net__label">{t("Groups")}</p>
          <div className="pk-net__grouplist">
            {groups.map((g) => (
              <Link key={g.id} href={`/groups/${g.id}`} className="pk-net__grouprow">
                <span className="pk-net__groupicon">
                  <Users className="h-4 w-4" />
                </span>
                <span className="min-w-0 flex-1">
                  <b>{g.title}</b>
                  <small>
                    {[g.field?.name, g.field?.sub_city, t(`${g.current_players} of ${g.max_players} players`)].filter(Boolean).join(" · ")}
                  </small>
                </span>
                {g.status === "closed" && <span className="pk-badge pk-badge--muted">{t("Closed")}</span>}
              </Link>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}

// ---------------------------------------------------------------------------
// What is waiting: friend requests both ways, group invites, applications.
// ---------------------------------------------------------------------------
function Pending({ friends, network }: { friends: FriendRows; network: Network }) {
  const t = useT();
  const router = useRouter();
  const [busy, start] = useTransition();
  const [working, setWorking] = useState<string | null>(null);
  const total = friends.incoming.length + friends.outgoing.length + network.invites.length + network.applications.length;
  if (total === 0) return null;

  const run = (id: string, fn: () => Promise<unknown>) =>
    start(async () => {
      setWorking(id);
      await fn();
      setWorking(null);
      router.refresh();
    });

  return (
    <section className="pk-card pk-fr__section">
      <h2 className="pk-subtitle pk-fr__title">
        {t("Pending")}
        <span className="pk-fr__count">{total}</span>
      </h2>
      <div className="pk-friends">
        {friends.incoming.map(({ friendship, player }) => (
          <FriendRow key={friendship.id} player={player}>
            <span className="pk-net__kind">{t("Wants to be friends")}</span>
            <FriendButton otherId={player.id} state="incoming" friendshipId={friendship.id} />
          </FriendRow>
        ))}
        {network.invites.map((inv) => (
          <div key={inv.id} className="pk-net__pending">
            <span className="pk-net__groupicon">
              <Users className="h-4 w-4" />
            </span>
            <span className="min-w-0 flex-1">
              <b>{inv.group?.title ?? t("A group")}</b>
              <small>{t(`Invite from ${inv.inviter?.full_name ?? "the owner"}`)}</small>
            </span>
            <button type="button" className="pk-btn pk-btn--primary pk-btn--sm" disabled={busy} onClick={() => inv.group && run(inv.id, () => respondToInvite(inv.group!.id, inv.id, true))}>
              {working === inv.id && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
              {t("Join")}
            </button>
            <button type="button" className="pk-btn pk-btn--secondary pk-btn--sm" disabled={busy} aria-label={t("Decline")} onClick={() => inv.group && run(inv.id, () => respondToInvite(inv.group!.id, inv.id, false))}>
              <X className="h-3.5 w-3.5" />
            </button>
          </div>
        ))}
        {friends.outgoing.map(({ friendship, player }) => (
          <FriendRow key={friendship.id} player={player}>
            <span className="pk-net__kind">{t("Request sent")}</span>
            <FriendButton otherId={player.id} state="pending" friendshipId={friendship.id} statusPill />
          </FriendRow>
        ))}
        {network.applications.map((app) => (
          <div key={app.id} className="pk-net__pending">
            <span className="pk-net__groupicon">
              <Users className="h-4 w-4" />
            </span>
            <span className="min-w-0 flex-1">
              {app.group ? (
                <Link href={`/groups/${app.group.id}`} className="pk-playerlink">
                  <b>{app.group.title}</b>
                </Link>
              ) : (
                <b>{t("A group")}</b>
              )}
              <small>{t("You applied. Waiting on the owner.")}</small>
            </span>
            <button type="button" className="pk-btn pk-btn--secondary pk-btn--sm" disabled={busy} onClick={() => run(app.id, () => withdrawApplication(app.id))}>
              {working === app.id && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
              {t("Withdraw")}
            </button>
          </div>
        ))}
      </div>
    </section>
  );
}

// ---------------------------------------------------------------------------
// People you may know, with the reason in plain words.
// ---------------------------------------------------------------------------
function reasonFor(p: Suggestion, t: (s: string) => string): string {
  if (p.mutual_friends > 0) return t(p.mutual_friends === 1 ? "1 mutual friend" : `${p.mutual_friends} mutual friends`);
  if (p.played_together > 0) return t("You've played together");
  return t("Plays in your area");
}

function Suggestions({ people }: { people: Suggestion[] }) {
  const t = useT();
  if (people.length === 0) {
    return (
      <section className="pk-card pk-net__know">
        <span className="pk-hue pk-net__knowicon" style={{ "--row-hue": "56, 189, 248" } as CSSProperties}>
          <UserPlus className="h-6 w-6" aria-hidden />
        </span>
        <div>
          <h2 className="pk-subtitle pk-fr__title">{t("People you may know")}</h2>
          <p className="pk-fr__hint">{t("Play a match, join a group or add a friend, and players around you show up here.")}</p>
        </div>
      </section>
    );
  }
  return (
    <section className="pk-card pk-fr__section">
      <h2 className="pk-subtitle pk-fr__title">{t("People you may know")}</h2>
      <div className="pk-net__people">
        {people.map((p) => (
          <article key={p.id} className="pk-net__person">
            <Link href={`/players/${p.username ?? p.id}`} className="pk-net__avatar" aria-label={p.full_name}>
              {p.avatar_url ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={p.avatar_url} alt="" />
              ) : (
                initials(p.full_name)
              )}
            </Link>
            <Link href={`/players/${p.username ?? p.id}`} className="pk-net__name">
              {p.full_name}
            </Link>
            <small className="pk-net__why">{reasonFor(p, t)}</small>
            <FriendButton otherId={p.id} state="none" friendshipId={null} />
          </article>
        ))}
      </div>
    </section>
  );
}

// ---------------------------------------------------------------------------
// Groups: your friends' groups, recruiting groups in your area, and the ones
// you were in before.
// ---------------------------------------------------------------------------
function GroupsCard({
  groups,
  full = false,
  myGroup = null,
}: {
  groups: NetworkGroup[];
  full?: boolean;
  myGroup?: { id: string; title: string } | null;
}) {
  const t = useT();
  const [tab, setTab] = useState<NetworkGroup["reason"]>(
    groups.some((g) => g.reason === "friends") ? "friends" : groups.some((g) => g.reason === "area") ? "area" : "previous",
  );
  const tabs: [NetworkGroup["reason"], string][] = [
    ["friends", t("Friends' groups")],
    ["area", t("In your area")],
    ["previous", t("Previous")],
  ];
  const shown = groups.filter((g) => g.reason === tab).slice(0, full ? 36 : 6);

  return (
    <section className="pk-card pk-fr__section">
      <div className="pk-net__headrow">
        <h2 className="pk-subtitle pk-fr__title">{t("Groups")}</h2>
        <Link href="/groups" className="pk-net__more">
          {t("Browse all groups")}
          <span aria-hidden> →</span>
        </Link>
      </div>
      {full && myGroup && (
        <Link href={`/groups/${myGroup.id}`} className="pk-net__grouprow pk-net__grouprow--mine">
          <span className="pk-net__groupicon">
            <Users className="h-4 w-4" />
          </span>
          <span className="min-w-0 flex-1">
            <small>{t("Your group")}</small>
            <b>{myGroup.title}</b>
          </span>
        </Link>
      )}
      <div className="pk-fb__chips pk-net__tabs" role="group" aria-label={t("Show groups")}>
        {tabs.map(([key, label]) => (
          <button key={key} type="button" className={cn("pk-fb__chip", tab === key && "is-on")} aria-pressed={tab === key} onClick={() => setTab(key)}>
            {label}
            <span className="pk-net__chipcount">{groups.filter((g) => g.reason === key).length}</span>
          </button>
        ))}
      </div>
      {shown.length === 0 ? (
        <p className="pk-fr__hint">
          {tab === "friends"
            ? t("When your friends join groups, they show up here.")
            : tab === "area"
              ? t("No group is recruiting where you play yet.")
              : t("Groups you leave stay listed here.")}
        </p>
      ) : (
        <div className="pk-net__grouplist">
          {shown.map((g) => (
            <Link key={g.id} href={`/groups/${g.id}`} className="pk-net__grouprow">
              <span className="pk-net__groupicon">
                <Users className="h-4 w-4" />
              </span>
              <span className="min-w-0 flex-1">
                <b>{g.title}</b>
                <small>
                  {[g.field_name, g.sub_city, t(`${g.current_players} of ${g.max_players} players`)].filter(Boolean).join(" · ")}
                </small>
              </span>
              {g.friends_in > 0 && (
                <span className="pk-badge pk-badge--muted">{t(g.friends_in === 1 ? "1 friend" : `${g.friends_in} friends`)}</span>
              )}
            </Link>
          ))}
        </div>
      )}
    </section>
  );
}

// ---------------------------------------------------------------------------
// Events: matches nearby or in friends' groups that still need players.
// ---------------------------------------------------------------------------
function EventsList({ events }: { events: NetworkEvent[] }) {
  const t = useT();
  const day = (iso: string) =>
    new Date(`${iso}T12:00:00Z`).toLocaleDateString("en-US", { weekday: "short", month: "short", day: "numeric", timeZone: "UTC" });
  return (
    <section className="pk-card pk-fr__section">
      <h2 className="pk-subtitle pk-fr__title">
        {t("Open matches near you")}
        <span className="pk-fr__count">{events.length}</span>
      </h2>
      {events.length === 0 ? (
        <div className="pk-net__empty">
          <span className="pk-net__emptyicon">
            <CalendarDays className="h-6 w-6" aria-hidden />
          </span>
          <p>{t("No match near you needs players right now. Check back after the weekend fills up.")}</p>
        </div>
      ) : (
        <div className="pk-net__grouplist">
          {events.map((e) => (
            <Link key={e.match_id} href={`/groups/${e.group_id}`} className="pk-net__grouprow">
              <span className="pk-net__date">
                <small>{day(e.date).split(",")[0]}</small>
                <b>{e.date.slice(8, 10).replace(/^0/, "")}</b>
              </span>
              <span className="min-w-0 flex-1">
                <b>{e.group_title}</b>
                <small>
                  <MapPin className="inline h-3 w-3" aria-hidden /> {e.field_name}
                  {e.sub_city ? `, ${e.sub_city}` : ""} · {e.start_time.slice(0, 5)}
                </small>
              </span>
              <span className="pk-badge pk-badge--success">{t(e.spots_left === 1 ? "1 spot" : `${e.spots_left} spots`)}</span>
            </Link>
          ))}
        </div>
      )}
    </section>
  );
}

// ---------------------------------------------------------------------------
// The full friends list.
// ---------------------------------------------------------------------------
function FriendsList({ friends }: { friends: FriendRows }) {
  const t = useT();
  const n = friends.friends.length;
  return (
    <section className="pk-card pk-fr__section">
      <h2 className="pk-subtitle pk-fr__title">
        {t("Friends")}
        <span className="pk-fr__count">{n}</span>
      </h2>
      {n === 0 ? (
        <p className="pk-fr__hint">
          <UserPlus className="h-3.5 w-3.5" aria-hidden />
          {t("Search a name, @username, phone number or email under Discover to add your first friend.")}
        </p>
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
  );
}
