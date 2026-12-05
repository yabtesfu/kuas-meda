"use client";

import Link from "next/link";
import { useEffect, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { ArrowLeft, Check, Loader2, MessageCircle, Search, UserPlus, X } from "lucide-react";
import { acceptFriendRequest, openDirectChat, removeFriendship, searchPlayers, sendFriendRequest } from "@/app/messages/actions";
import type { ActivityFeed, FriendEntry } from "@/lib/data/activity";
import type { PlayerSearchHit } from "@/lib/data/messages";
import { useT } from "@/lib/i18n";
import { cn, initials } from "@/lib/utils";

const IGNORE_KEY = "km-ignored-requests";

function readIgnored(): string[] {
  try {
    return JSON.parse(localStorage.getItem(IGNORE_KEY) ?? "[]") as string[];
  } catch {
    return [];
  }
}

function Face({ name, avatar }: { name: string; avatar: string | null }) {
  return (
    <span className="pk-fr__face" aria-hidden>
      {avatar ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={avatar} alt="" />
      ) : (
        initials(name)
      )}
    </span>
  );
}

function Who({ p }: { p: FriendEntry | PlayerSearchHit }) {
  const name = "name" in p ? p.name : p.full_name;
  const avatar = "avatar" in p ? p.avatar : p.avatar_url;
  return (
    <Link href={`/players/${p.username ?? p.id}`} className="pk-fr__who">
      <Face name={name} avatar={avatar ?? null} />
      <span>
        <b>{name}</b>
        {p.username && <small>@{p.username}</small>}
      </span>
    </Link>
  );
}

/**
 * Friend requests both ways and the friends list, with a search to find new
 * players: the notifications drawer's second view and the phone's sheet.
 */
export function FriendsPanel({ feed, onBack, onChanged }: { feed: ActivityFeed | null; onBack?: () => void; onChanged?: () => void }) {
  const t = useT();
  const router = useRouter();
  const [tab, setTab] = useState<"received" | "sent" | "friends">("received");
  const [ignored, setIgnored] = useState<string[]>([]);
  const [gone, setGone] = useState<string[]>([]);
  const [pending, start] = useTransition();
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [query, setQuery] = useState("");
  const [hits, setHits] = useState<PlayerSearchHit[]>([]);
  const [searching, setSearching] = useState(false);

  useEffect(() => setIgnored(readIgnored()), []);
  useEffect(() => {
    const term = query.trim();
    if (term.length < 2) {
      setHits([]);
      return;
    }
    setSearching(true);
    let stale = false;
    const id = window.setTimeout(async () => {
      const res = await searchPlayers(term).catch(() => ({ hits: [] as PlayerSearchHit[] }));
      if (!stale) {
        setHits(res.hits.slice(0, 6));
        setSearching(false);
      }
    }, 250);
    return () => {
      stale = true;
      window.clearTimeout(id);
    };
  }, [query]);

  const incoming = (feed?.incoming ?? []).filter((f) => !gone.includes(f.friendshipId));
  const received = incoming.filter((f) => !ignored.includes(f.friendshipId));
  const quiet = incoming.length - received.length;
  const sent = (feed?.sent ?? []).filter((f) => !gone.includes(f.friendshipId));
  const friends = feed?.friends ?? [];

  const act = (key: string, run: () => Promise<{ error?: string } | void>) =>
    start(async () => {
      setBusy(key);
      setError(null);
      const res = await run();
      setBusy(null);
      if (res && "error" in res && res.error) {
        setError(t(res.error));
        return;
      }
      setGone((g) => [...g, key]);
      router.refresh();
      onChanged?.();
    });
  const ignore = (id: string) => {
    const next = [...ignored, id];
    setIgnored(next);
    try {
      localStorage.setItem(IGNORE_KEY, JSON.stringify(next));
    } catch {}
  };

  const TABS = [
    ["received", t("Received"), received.length],
    ["sent", t("Sent"), sent.length],
    ["friends", t("Friends"), friends.length],
  ] as const;

  return (
    <div className="pk-fr">
      {onBack && (
        <button type="button" className="pk-fr__back" onClick={onBack}>
          <ArrowLeft className="h-4 w-4" aria-hidden />
          {t("All notifications")}
        </button>
      )}
      <label className="pk-fr__search">
        {searching ? <Loader2 className="h-4 w-4 animate-spin" aria-hidden /> : <Search className="h-4 w-4" aria-hidden />}
        <span className="sr-only">{t("Find players")}</span>
        <input type="search" value={query} onChange={(e) => setQuery(e.target.value)} placeholder={t("Find players by name or @handle")} autoComplete="off" />
      </label>
      {query.trim().length >= 2 ? (
        <div className="pk-fr__list">
          {hits.map((p) => (
            <div key={p.id} className="pk-fr__row">
              <Who p={p} />
              {p.friend_state === "friends" ? (
                <span className="pk-fr__note">{t("Friends")}</span>
              ) : p.friend_state === "pending" ? (
                <span className="pk-fr__note">{t("Requested")}</span>
              ) : p.friend_state === "incoming" ? (
                <span className="pk-fr__note">{t("Wants to be friends")}</span>
              ) : (
                <button type="button" className="pk-act pk-act--primary" disabled={pending && busy === p.id} onClick={() => act(p.id, () => sendFriendRequest(p.id))}>
                  <UserPlus className="h-3.5 w-3.5" aria-hidden />
                  {gone.includes(p.id) ? t("Sent") : t("Add")}
                </button>
              )}
            </div>
          ))}
          {!searching && hits.length === 0 && <p className="pk-nlist__empty">{t("No player matches that yet.")}</p>}
        </div>
      ) : (
        <>
          <div role="tablist" aria-label={t("Friends")} className="pk-nchips pk-fr__tabs">
            {TABS.map(([key, label, n]) => (
              <button key={key} type="button" role="tab" aria-selected={tab === key} className={cn("pk-nchip", tab === key && "is-on")} onClick={() => setTab(key)}>
                {label} <span className="pk-fr__count">{n}</span>
              </button>
            ))}
          </div>
          {error && (
            <p className="pk-fr__error" role="alert">
              {error}
            </p>
          )}
          <div className="pk-fr__list">
            {tab === "received" &&
              (received.length ? (
                received.map((f) => (
                  <div key={f.friendshipId} className="pk-fr__row is-req">
                    <Who p={f} />
                    <span className="pk-fr__acts">
                      <button type="button" className="pk-act pk-act--primary" disabled={pending && busy === f.friendshipId} onClick={() => act(f.friendshipId, () => acceptFriendRequest(f.friendshipId))}>
                        <Check className="h-3.5 w-3.5" aria-hidden />
                        {t("Accept")}
                      </button>
                      <button type="button" className="pk-act" disabled={pending && busy === f.friendshipId} onClick={() => act(f.friendshipId, () => removeFriendship(f.friendshipId))}>
                        {t("Reject")}
                      </button>
                      <button type="button" className="pk-fr__ignore" aria-label={t(`Ignore ${f.name}`)} title={t("Ignore")} onClick={() => ignore(f.friendshipId)}>
                        <X className="h-4 w-4" aria-hidden />
                      </button>
                    </span>
                  </div>
                ))
              ) : (
                <p className="pk-nlist__empty">{t("No requests waiting on you.")}</p>
              ))}
            {tab === "received" && quiet > 0 && (
              <button
                type="button"
                className="pk-fr__more"
                onClick={() => {
                  setIgnored([]);
                  try {
                    localStorage.removeItem(IGNORE_KEY);
                  } catch {}
                }}
              >
                {t(`Show ${quiet} ignored ${quiet === 1 ? "request" : "requests"}`)}
              </button>
            )}
            {tab === "sent" &&
              (sent.length ? (
                sent.map((f) => (
                  <div key={f.friendshipId} className="pk-fr__row">
                    <Who p={f} />
                    <span className="pk-fr__acts">
                      <span className="pk-fr__note">{t("Waiting")}</span>
                      <button type="button" className="pk-act" disabled={pending && busy === f.friendshipId} onClick={() => act(f.friendshipId, () => removeFriendship(f.friendshipId))}>
                        {t("Cancel")}
                      </button>
                    </span>
                  </div>
                ))
              ) : (
                <p className="pk-nlist__empty">{t("No requests sent.")}</p>
              ))}
            {tab === "friends" &&
              (friends.length ? (
                friends.map((f) => (
                  <div key={f.friendshipId} className="pk-fr__row">
                    <Who p={f} />
                    <button type="button" className="pk-act" onClick={() => start(() => openDirectChat(f.id))}>
                      <MessageCircle className="h-3.5 w-3.5" aria-hidden />
                      {t("Message")}
                    </button>
                  </div>
                ))
              ) : (
                <p className="pk-nlist__empty">{t("No friends yet. Search above to find players you know.")}</p>
              ))}
          </div>
        </>
      )}
    </div>
  );
}

/** A link to the friends panel: the drawer on a desktop, a sheet on a phone, and Home's panel when scripts are off. */
export function FriendsLink({ className, children, ...rest }: { className?: string; children: React.ReactNode; "aria-label"?: string; title?: string }) {
  return (
    <a
      href="/dashboard/player?panel=friends"
      className={className}
      onClick={(e) => {
        e.preventDefault();
        window.dispatchEvent(new Event("km:friends"));
      }}
      {...rest}
    >
      {children}
    </a>
  );
}
