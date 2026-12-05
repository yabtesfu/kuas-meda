"use client";

import Link from "next/link";
import {
  createContext,
  useContext,
  useEffect,
  useState,
  type ReactNode,
} from "react";
import { usePathname, useRouter } from "next/navigation";
import { LayoutGrid, MessageCircle, X } from "lucide-react";
import { FriendsPanel } from "@/components/player/friends-panel";
import { getActivity } from "@/app/dashboard/player/console-actions";
import type { ActivityFeed } from "@/lib/data/activity";
import { PitchIcon, PlayerRail } from "@/components/player/player-rail";
import { AddStoryBadge } from "@/components/player/player-stories";
import { SiteFooter } from "@/components/site-footer";
import { DisplayTitle } from "@/components/display-title";
import {
  NotificationPanel,
  notificationText,
} from "@/components/player/notification-panel";
import { getBellContents } from "@/app/messages/actions";
import { createClient } from "@/lib/supabase/client";
import {
  LocationPill,
  LocationProvider,
  LocationSheet,
} from "@/components/player/player-location";
import { useLanguage } from "@/lib/i18n";
import { cn, initials as toInitials } from "@/lib/utils";
import type { Notification, Profile } from "@/types/database";

const ChromeContext = createContext<{ bell: ReactNode }>({ bell: null });

/** The bell, for a page that draws its own top row. */
export function ChromeBell() {
  return useContext(ChromeContext).bell;
}

export function PlayerShell({
  profile,
  notifCount,
  unreadMessages = 0,
  title,
  bare = false,
  children,
}: {
  profile: Profile;
  /** Still passed by every page; the bell's panel reads the amount itself. */
  duesOwed?: number;
  notifCount: number;
  /** Badges the Messages door in the rail and the phone menu. */
  unreadMessages?: number;
  /** Still passed by every page; requests reach the player through Notifications. */
  friendRequests?: number;
  /** Names the page for assistive tech only; nothing in the chrome draws it. */
  title?: string;
  /** A page that fills the screen on its own (Messages): no footer. */
  bare?: boolean;
  children: ReactNode;
}) {
  const pathname = usePathname();
  const router = useRouter();
  const { t } = useLanguage();
  const [bellOpen, setBellOpen] = useState(false);
  const [bellKey, setBellKey] = useState(0);
  const [toast, setToast] = useState<Notification | null>(null);

  // A new row for this player bumps the badge, refetches an open panel and
  // shows the newest one for a moment. The payload carries ids only, so the
  // row with its actor comes from the same read the panel uses.
  useEffect(() => {
    const supabase = createClient();
    if (!supabase) return;
    const channel = supabase
      .channel(`notifications-${profile.id}`)
      .on(
        "postgres_changes",
        {
          event: "INSERT",
          schema: "public",
          table: "notifications",
          filter: `user_id=eq.${profile.id}`,
        },
        async () => {
          router.refresh();
          setBellKey((k) => k + 1);
          const { notifications } = await getBellContents();
          if (notifications[0]) setToast(notifications[0]);
        },
      )
      .subscribe();
    return () => {
      supabase.removeChannel(channel);
    };
  }, [profile.id, router]);

  // On a phone the friends panel opens as a sheet; on a desktop the rail's drawer takes the same request.
  const [friendsOpen, setFriendsOpen] = useState(false);
  const [friendsFeed, setFriendsFeed] = useState<ActivityFeed | null>(null);
  useEffect(() => {
    const phone = () => window.matchMedia("(max-width: 1059px)").matches;
    const open = () => phone() && setFriendsOpen(true);
    window.addEventListener("km:friends", open);
    if (new URLSearchParams(window.location.search).get("panel") === "friends") open();
    return () => window.removeEventListener("km:friends", open);
  }, []);
  useEffect(() => {
    if (!friendsOpen) return;
    let live = true;
    getActivity(false)
      .then((f) => live && setFriendsFeed(f))
      .catch(() => {});
    const key = (e: KeyboardEvent) => e.key === "Escape" && setFriendsOpen(false);
    window.addEventListener("keydown", key);
    return () => {
      live = false;
      window.removeEventListener("keydown", key);
    };
  }, [friendsOpen]);

  useEffect(() => {
    if (!toast) return;
    const id = window.setTimeout(() => setToast(null), 5000);
    return () => window.clearTimeout(id);
  }, [toast]);

  const owns = (href: string) =>
    pathname === href || pathname.startsWith(`${href}/`);
  const active = owns("/dashboard/player")
    ? "home"
    : owns("/fields")
      ? "play"
      : owns("/messages")
        ? "messages"
        : owns("/profile") || owns("/settings")
          ? "profile"
          : null;

  const avatarNode = profile.avatar_url ? (
    // eslint-disable-next-line @next/next/no-img-element
    <img src={profile.avatar_url} alt="" />
  ) : (
    toInitials(profile.full_name)
  );
  const bell = (
    <NotificationPanel
      count={notifCount}
      open={bellOpen}
      onOpenChange={setBellOpen}
      refreshKey={bellKey}
    />
  );
  // The toast opens the panel where the bell is drawn; elsewhere it goes to Friends.
  const toastName = toast?.actor?.full_name ?? t("A player");
  const toastText = toast
    ? `${notificationText(toast, t)}${toast.group ? ` ${toast.group.title}` : ""}`
    : "";
  const toastHref = toast?.group
    ? `/groups/${toast.group.id}`
    : "/dashboard/player?panel=friends";

  return (
    <ChromeContext.Provider value={{ bell }}>
      <LocationProvider>
        <div className={cn("pk pk--player", bare && "pk--bare")}>
          <div className="pk-row">
            <PlayerRail
              avatar={avatarNode}
              notifCount={notifCount}
              unreadMessages={unreadMessages}
            />

            <div className="pk-body">
              <main
                className="pk-main"
                aria-label={title ? t(title) : undefined}
              >
                {children}
              </main>

              <nav className="pk-pbar" aria-label={t("Main menu")}>
                <Link
                  href="/dashboard/player"
                  aria-label={t("Home")}
                  aria-current={active === "home" ? "page" : undefined}
                  className={cn("pk-pbar__item", active === "home" && "is-on")}
                >
                  <LayoutGrid
                    className="h-[21px] w-[21px]"
                    strokeWidth={1.6}
                    aria-hidden
                  />
                </Link>
                <Link
                  href="/fields"
                  aria-label={t("Play")}
                  aria-current={active === "play" ? "page" : undefined}
                  className={cn("pk-pbar__item", active === "play" && "is-on")}
                >
                  <PitchIcon className="h-[21px] w-[21px]" />
                </Link>
                <Link
                  href="/messages"
                  aria-label={
                    unreadMessages > 0
                      ? `${t("Messages")}, ${unreadMessages} ${t("unread")}`
                      : t("Messages")
                  }
                  aria-current={active === "messages" ? "page" : undefined}
                  className={cn(
                    "pk-pbar__item",
                    active === "messages" && "is-on",
                  )}
                >
                  <span className="pk-sb__icwrap">
                    <MessageCircle
                      className="h-[21px] w-[21px]"
                      strokeWidth={1.6}
                      aria-hidden
                    />
                    {unreadMessages > 0 && (
                      <span
                        className="pk-sb__badge pk-sb__badge--quiet"
                        aria-hidden
                      >
                        {unreadMessages > 9 ? "9+" : unreadMessages}
                      </span>
                    )}
                  </span>
                </Link>
                <span className="pk-pbar__me">
                  <Link
                    href="/profile"
                    aria-label={t("My profile")}
                    aria-current={active === "profile" ? "page" : undefined}
                    className={cn(
                      "pk-pbar__avatar",
                      active === "profile" && "is-on",
                    )}
                  >
                    {avatarNode}
                  </Link>
                  <AddStoryBadge className="pk-storyplus pk-pbar__story" />
                </span>
              </nav>

              {!bare && <SiteFooter console />}
            </div>
          </div>

          <LocationSheet />

          {friendsOpen && (
            <div className="pk-fsheet" role="dialog" aria-modal="true" aria-label={t("Friends")} onClick={(e) => e.target === e.currentTarget && setFriendsOpen(false)}>
              <div className="pk-fsheet__box">
                <div className="pk-ndrawer__head">
                  <h2>{t("Friends")}</h2>
                  <button type="button" className="pk-ndrawer__close" aria-label={t("Close friends")} onClick={() => setFriendsOpen(false)}>
                    <X className="h-5 w-5" strokeWidth={1.8} aria-hidden />
                  </button>
                </div>
                <FriendsPanel feed={friendsFeed} />
              </div>
            </div>
          )}

          {toast && (
            <Link
              href={toastHref}
              role="status"
              className="pk-toast"
              onClick={(e) => {
                setToast(null);
                if (document.querySelector(".pk-notif")) {
                  e.preventDefault();
                  setBellOpen(true);
                }
              }}
            >
              <span className="pk-friend__avatar">
                {toast.actor?.avatar_url ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img src={toast.actor.avatar_url} alt="" />
                ) : (
                  toInitials(toastName)
                )}
              </span>
              <span className="pk-toast__text">
                <b>{toastName}</b> {toastText}
              </span>
            </Link>
          )}
        </div>
      </LocationProvider>
    </ChromeContext.Provider>
  );
}

/** The five sparkles scattered over the hero banner. */
export function HeroSparks() {
  const star = "M12 2l1.8 6.2L20 10l-6.2 1.8L12 18l-1.8-6.2L4 10l6.2-1.8z";
  const sparks: {
    w: number;
    o: number;
    top?: string;
    left?: string;
    right?: string;
    bottom?: string;
  }[] = [
    { w: 16, top: "2.2rem", left: "9%", o: 0.9 },
    { w: 10, top: "5.5rem", left: "20%", o: 0.6 },
    { w: 14, top: "3rem", right: "12%", o: 0.85 },
    { w: 9, top: "7rem", right: "22%", o: 0.55 },
    { w: 8, bottom: "5rem", left: "33%", o: 0.45 },
  ];
  return (
    <>
      {sparks.map((s, i) => (
        <svg
          key={i}
          viewBox="0 0 24 24"
          width={s.w}
          height={s.w}
          className="pk-spark"
          style={{
            top: s.top,
            left: s.left,
            right: s.right,
            bottom: s.bottom,
            opacity: s.o,
          }}
          aria-hidden
        >
          <path d={star} />
        </svg>
      ))}
    </>
  );
}

/**
 * The row that opens every player page: an eyebrow and the Anton title on the
 * left; the bell, the page's own action and, where the page asks for it, the
 * location pill on the right. The title is DisplayTitle: Anton set as an
 * aria-hidden lang="tr" span, so a lowercase i uppercases to İ, with a
 * screen reader twin. Below 1060px the bell shows only where the page asks for it, and the
 * pill is desktop only.
 */
export function PlayerPageHead({
  eyebrow,
  title,
  lead,
  actions,
  location = false,
  phoneAccount = false,
}: {
  eyebrow?: ReactNode;
  title: string;
  /** One short line under the title. */
  lead?: ReactNode;
  actions?: ReactNode;
  /** Draw the location pill: pages whose content depends on where the player is. */
  location?: boolean;
  /** Keep the bell on a phone, where most pages drop it. */
  phoneAccount?: boolean;
}) {
  return (
    <div className="pk-pagehead">
      <div className="min-w-0">
        {eyebrow && <p className="pk-pagehead__eyebrow">{eyebrow}</p>}
        <DisplayTitle text={title} className="pk-pagehead__title" />
        {lead && <p className="pk-pagehead__lead">{lead}</p>}
      </div>
      <div className="pk-pagehead__actions">
        {location && <LocationPill className="pk-pagehead__loc" />}
        <span className={cn("pk-pagehead__bell", phoneAccount && "is-phone")}>
          <ChromeBell />
        </span>
        {actions}
      </div>
    </div>
  );
}
