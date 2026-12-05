"use client";

import Link from "next/link";
import { useEffect, useRef, useState, type ReactNode } from "react";
import { usePathname, useRouter } from "next/navigation";
import {
  Bell,
  CircleHelp,
  Info,
  LayoutGrid,
  LogOut,
  MapPin,
  Menu,
  MessageCircle,
  Settings,
  Users,
  X,
} from "lucide-react";
import { LogoMark } from "@/components/logo";
import { ActivityList } from "@/components/player/activity-list";
import { FriendsPanel } from "@/components/player/friends-panel";
import { AddStoryBadge } from "@/components/player/player-stories";
import { getActivity, getRailSummary, type RailSummary } from "@/app/dashboard/player/console-actions";
import type { ActivityFeed } from "@/lib/data/activity";
import { logout } from "@/lib/auth";
import { useT } from "@/lib/i18n";
import { cn } from "@/lib/utils";

/** Lucide has no pitch; this is its rectangle with a halfway line, a centre circle and two goals. */
export function PitchIcon({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.6} strokeLinecap="round" strokeLinejoin="round" className={className} aria-hidden>
      <rect width="18" height="14" x="3" y="5" rx="2" />
      <path d="M12 5v14" />
      <circle cx="12" cy="12" r="2.6" />
      <path d="M3 9.5h2.5v5H3" />
      <path d="M21 9.5h-2.5v5H21" />
    </svg>
  );
}

// Every page draws its own shell, so the rail remounts on each navigation;
// the summary is kept here for a minute instead of being asked for each time.
let summaryCache: { at: number; value: RailSummary } | null = null;

function shortDate(ymd: string) {
  return new Intl.DateTimeFormat("en", { timeZone: "UTC", weekday: "short", month: "short", day: "numeric" }).format(
    new Date(`${ymd}T00:00:00Z`),
  );
}

/** One door: an icon on the page, opening into a pill with its name on hover or keyboard focus. */
function Door({ icon, label, sub, badge }: { icon: ReactNode; label: string; sub?: string; badge?: ReactNode }) {
  return (
    <>
      <span className={cn("pk-nv__pill", sub && "has-sub")}>
        <span className="pk-nv__ic">{icon}</span>
        <span className="pk-nv__label">
          {label}
          {sub && <small>{sub}</small>}
        </span>
      </span>
      {badge}
    </>
  );
}

/**
 * The desktop sidebar: a column of bare icons on the page, no panel behind
 * them. Each icon opens into a pill with its name on hover or keyboard
 * focus, over the page. Notifications slide out beside the column.
 */
export function PlayerRail({
  avatar,
  notifCount,
  unreadMessages,
}: {
  avatar: ReactNode;
  notifCount: number;
  unreadMessages: number;
}) {
  const t = useT();
  const pathname = usePathname();
  const router = useRouter();
  const [menu, setMenu] = useState(false);
  const [notif, setNotif] = useState(false);
  const [view, setView] = useState<"list" | "friends">("list");
  const [summary, setSummary] = useState<RailSummary | null>(summaryCache?.value ?? null);
  const [feed, setFeed] = useState<ActivityFeed | null>(null);
  const navRef = useRef<HTMLElement>(null);
  const bellRef = useRef<HTMLButtonElement>(null);
  const closeRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    setMenu(false);
    setNotif(false);
  }, [pathname]);

  useEffect(() => {
    if (summaryCache && Date.now() - summaryCache.at < 60_000) return;
    let live = true;
    getRailSummary()
      .then((s) => {
        summaryCache = { at: Date.now(), value: s };
        if (live) setSummary(s);
      })
      .catch(() => {});
    return () => {
      live = false;
    };
  }, []);

  useEffect(() => {
    if (!notif) return;
    let live = true;
    getActivity(true)
      .then((f) => {
        if (!live) return;
        setFeed(f);
        router.refresh();
      })
      .catch(() => live && setFeed({ items: [], sent: [], incoming: [], friends: [], needsMigration: false }));
    closeRef.current?.focus();
    return () => {
      live = false;
    };
  }, [notif, router]);

  // A click outside or Escape closes whichever layer is open.
  useEffect(() => {
    if (!menu && !notif) return;
    const onDown = (e: MouseEvent) => {
      if (navRef.current?.contains(e.target as Node)) return;
      setMenu(false);
      setNotif(false);
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== "Escape") return;
      if (notif) bellRef.current?.focus();
      setMenu(false);
      setNotif(false);
    };
    document.addEventListener("mousedown", onDown);
    window.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("mousedown", onDown);
      window.removeEventListener("keydown", onKey);
    };
  }, [menu, notif]);

  // Home's and Profile's friends links, and ?panel=friends, open the drawer on its friends view.
  useEffect(() => {
    const open = () => {
      if (!navRef.current?.offsetParent) return;
      setMenu(false);
      setView("friends");
      setNotif(true);
    };
    window.addEventListener("km:friends", open);
    if (new URLSearchParams(window.location.search).get("panel") === "friends") open();
    return () => window.removeEventListener("km:friends", open);
  }, []);

  const owns = (href: string) => pathname === href || pathname.startsWith(`${href}/`);
  const active = owns("/dashboard/player")
    ? "home"
    : owns("/fields")
      ? "play"
      : owns("/messages")
        ? "messages"
        : owns("/profile") || owns("/settings")
          ? "profile"
          : null;

  const group = summary?.group;
  const field = summary?.field;
  const groupLine = group
    ? `${group.count} ${t("of")} ${group.max}, ${group.nextDate ? `${t("next")} ${shortDate(group.nextDate)}` : t("no match yet")}`
    : t("Find one to join");

  return (
    <div className="pk-nvslot">
      <nav ref={navRef} aria-label={t("Main menu")} className={cn("pk-nv", menu && "is-menu", notif && "is-notif")}>
        <Link href="/dashboard/player" aria-label={t("Kuas Meda home")} className="pk-nv__logo notranslate" translate="no">
          <LogoMark className="h-10 w-10" idPrefix="pk-nv" />
        </Link>

        <div className="pk-nv__items">
          <Link href="/dashboard/player" aria-current={active === "home" ? "page" : undefined} className={cn("pk-nv__item", active === "home" && "is-on")}>
            <Door icon={<LayoutGrid className="h-[21px] w-[21px]" strokeWidth={1.7} aria-hidden />} label={t("Home")} />
          </Link>
          <Link href="/fields" aria-current={active === "play" ? "page" : undefined} className={cn("pk-nv__item", active === "play" && "is-on")}>
            <Door icon={<PitchIcon className="h-[22px] w-[22px]" />} label={t("Play")} />
          </Link>
          <button
            ref={bellRef}
            type="button"
            className={cn("pk-nv__item", notif && "is-on")}
            aria-expanded={notif}
            aria-controls="pk-notif-drawer"
            onClick={() => {
              setMenu(false);
              setView("list");
              setNotif((v) => !v);
            }}
          >
            <Door
              icon={<Bell className="h-[21px] w-[21px]" strokeWidth={1.7} aria-hidden />}
              label={t("Notifications")}
              badge={
                notifCount > 0 && (
                  <span className="pk-nv__badge" aria-label={`${notifCount} ${t("unread")}`}>
                    {notifCount > 9 ? "9+" : notifCount}
                  </span>
                )
              }
            />
          </button>
          <Link href="/messages" aria-current={active === "messages" ? "page" : undefined} className={cn("pk-nv__item", active === "messages" && "is-on")}>
            <Door
              icon={<MessageCircle className="h-[21px] w-[21px]" strokeWidth={1.7} aria-hidden />}
              label={t("Messages")}
              badge={
                unreadMessages > 0 && (
                  <span className="pk-nv__badge is-quiet" aria-label={`${unreadMessages} ${t("unread")}`}>
                    {unreadMessages > 9 ? "9+" : unreadMessages}
                  </span>
                )
              }
            />
          </Link>
          <span className="pk-nv__me">
            <Link href="/profile" aria-current={active === "profile" ? "page" : undefined} className={cn("pk-nv__item", active === "profile" && "is-on")}>
              <Door icon={<span className="pk-nv__avatar">{avatar}</span>} label={t("Profile")} />
            </Link>
            <AddStoryBadge className="pk-storyplus pk-nv__story" />
          </span>

          <span className="pk-nv__sep" aria-hidden />

          <Link href={group ? `/groups/${group.id}` : "/groups"} className="pk-nv__item is-tile">
            <Door
              icon={<Users className="h-[19px] w-[19px]" strokeWidth={1.8} aria-hidden />}
              label={group ? group.title : t("No group yet")}
              sub={groupLine}
              badge={group && !group.nextDate ? <span className="pk-nv__dot" aria-hidden /> : undefined}
            />
          </Link>
          <Link href={field ? `/fields/${field.id}` : "/fields"} className="pk-nv__item is-tile is-field">
            <Door
              icon={<MapPin className="h-[19px] w-[19px]" strokeWidth={1.8} aria-hidden />}
              label={field ? field.name : t("No field yet")}
              sub={field ? field.subCity : t("Book your first one")}
            />
          </Link>
        </div>

        <div className="pk-nv__fill" />

        <div className="pk-nv__more">
          {menu && (
            <div role="menu" aria-label={t("More")} className="pk-sb__menu">
              <Link role="menuitem" href="/settings" className="pk-sb__mitem">
                <Settings className="h-[22px] w-[22px]" strokeWidth={1.6} aria-hidden />
                {t("Settings")}
              </Link>
              <Link role="menuitem" href="/support" className="pk-sb__mitem">
                <CircleHelp className="h-[22px] w-[22px]" strokeWidth={1.6} aria-hidden />
                {t("Support")}
              </Link>
              <Link role="menuitem" href="/about" className="pk-sb__mitem">
                <Info className="h-[22px] w-[22px]" strokeWidth={1.6} aria-hidden />
                {t("About us")}
              </Link>
              <div className="pk-sb__mrule" />
              <button
                type="button"
                role="menuitem"
                className="pk-sb__mitem is-out"
                onClick={async () => {
                  await logout();
                  router.push("/");
                  router.refresh();
                }}
              >
                <LogOut className="h-[22px] w-[22px]" strokeWidth={1.6} aria-hidden />
                {t("Log out")}
              </button>
            </div>
          )}
          <button
            type="button"
            className={cn("pk-nv__item", menu && "is-on")}
            aria-haspopup="menu"
            aria-expanded={menu}
            onClick={() => {
              setNotif(false);
              setMenu((v) => !v);
            }}
          >
            <Door icon={<Menu className="h-[21px] w-[21px]" strokeWidth={1.7} aria-hidden />} label={t("More")} />
          </button>
        </div>

        <section id="pk-notif-drawer" role="dialog" aria-label={t("Notifications")} aria-hidden={!notif} inert={!notif} className={cn("pk-ndrawer", notif && "is-open")}>
          <div className="pk-ndrawer__head">
            <h2>{t("Notifications")}</h2>
            <button
              ref={closeRef}
              type="button"
              className="pk-ndrawer__close"
              aria-label={t("Close notifications")}
              onClick={() => {
                setNotif(false);
                bellRef.current?.focus();
              }}
            >
              <X className="h-5 w-5" strokeWidth={1.8} aria-hidden />
            </button>
          </div>
          {notif &&
            (view === "friends" ? (
              <FriendsPanel feed={feed} onBack={() => setView("list")} />
            ) : (
              <ActivityList feed={feed} onFriends={() => setView("friends")} />
            ))}
        </section>
      </nav>
    </div>
  );
}
