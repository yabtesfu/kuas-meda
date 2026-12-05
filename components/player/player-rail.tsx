"use client";

import Link from "next/link";
import { useEffect, useRef, useState, type ReactNode } from "react";
import { usePathname, useRouter } from "next/navigation";
import {
  Bell,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  CircleHelp,
  Info,
  LayoutGrid,
  LogOut,
  MapPin,
  Menu,
  MessageCircle,
  Plus,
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

const PIN_KEY = "km-rail-pinned";

// Every page draws its own shell, so the rail remounts on each navigation;
// the summary is kept here for a minute instead of being asked for each time.
let summaryCache: { at: number; value: RailSummary } | null = null;

const PLAY_KIDS = [
  { hash: "fields", label: "Fields", href: "/fields#fields" },
  { hash: "matches", label: "Matches", href: "/fields?view=matches#matches" },
  { hash: "schedule", label: "Schedule", href: "/fields#schedule" },
];

function shortDate(ymd: string) {
  return new Intl.DateTimeFormat("en", { timeZone: "UTC", weekday: "short", month: "short", day: "numeric" }).format(
    new Date(`${ymd}T00:00:00Z`),
  );
}

/**
 * The desktop sidebar: a pitch seen from above, icons only until the pointer
 * or keyboard focus arrives, when it stretches over the page. The edge button
 * pins it open, which pushes the page instead. Notifications slide out beside
 * it and fold it back to icons while they are open.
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
  const [pinned, setPinned] = useState(false);
  const [menu, setMenu] = useState(false);
  const [notif, setNotif] = useState(false);
  const [view, setView] = useState<"list" | "friends">("list");
  const [playOpen, setPlayOpen] = useState(pathname.startsWith("/fields"));
  const [summary, setSummary] = useState<RailSummary | null>(summaryCache?.value ?? null);
  const [feed, setFeed] = useState<ActivityFeed | null>(null);
  const navRef = useRef<HTMLElement>(null);
  const bellRef = useRef<HTMLButtonElement>(null);
  const closeRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    try {
      setPinned(localStorage.getItem(PIN_KEY) === "1");
    } catch {}
  }, []);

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

  const togglePin = () => {
    const next = !pinned;
    setPinned(next);
    setNotif(false);
    setMenu(false);
    try {
      localStorage.setItem(PIN_KEY, next ? "1" : "0");
    } catch {}
  };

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
    : "";

  return (
    <div className={cn("pk-sbslot", pinned && !notif && "is-pinned")}>
      <nav
        ref={navRef}
        aria-label={t("Main menu")}
        className={cn("pk-sb", pinned && "is-pinned", menu && "is-menu", notif && "is-notif")}
      >
        <svg aria-hidden viewBox="0 0 300 1000" preserveAspectRatio="xMidYMin slice" className="pk-sb__art">
          <g fill="currentColor" className="pk-sb__stripes">
            {[0, 168, 336, 504, 672, 840].map((y) => (
              <rect key={y} x="0" y={y} width="300" height="84" />
            ))}
          </g>
          <g fill="none" stroke="currentColor" strokeWidth="1.6" className="pk-sb__lines">
            <rect x="14" y="-4" width="272" height="1100" />
            <rect x="62" y="-4" width="176" height="116" />
            <rect x="108" y="-4" width="84" height="66" />
            <path d="M118 112 A 40 40 0 0 0 182 112" />
            <path d="M14 18 A 18 18 0 0 0 32 -4" />
            <path d="M268 -4 A 18 18 0 0 0 286 18" />
            <line x1="14" y1="1000" x2="286" y2="1000" />
            <circle cx="150" cy="1000" r="92" />
          </g>
          <g fill="currentColor" className="pk-sb__lines">
            <circle cx="150" cy="88" r="3" />
            <circle cx="150" cy="1000" r="4" />
          </g>
        </svg>

        <div className="pk-sb__brand">
          <Link href="/dashboard/player" aria-label={t("Kuas Meda home")} className="pk-sb__logo notranslate" translate="no">
            <LogoMark className="h-10 w-10" idPrefix="pk-sb" />
          </Link>
        </div>
        <button
          type="button"
          className="pk-sb__pin"
          onClick={togglePin}
          aria-label={pinned ? t("Unpin menu") : t("Keep menu open")}
          aria-pressed={pinned}
        >
          {pinned ? <ChevronLeft className="h-3.5 w-3.5" /> : <ChevronRight className="h-3.5 w-3.5" />}
        </button>

        <div className="pk-sb__items">
          <Link href="/dashboard/player" aria-current={active === "home" ? "page" : undefined} className={cn("pk-sb__item", active === "home" && "is-on")}>
            <LayoutGrid className="pk-sb__ic" strokeWidth={1.6} aria-hidden />
            <span className="pk-sb__label">{t("Home")}</span>
          </Link>

          <div className={cn("pk-sb__play", active === "play" && "is-on")}>
            <Link href="/fields" aria-current={active === "play" ? "page" : undefined} className="pk-sb__item">
              <PitchIcon className="pk-sb__ic" />
              <span className="pk-sb__label">{t("Play")}</span>
            </Link>
            <button
              type="button"
              className="pk-sb__caret"
              onClick={() => setPlayOpen((v) => !v)}
              aria-expanded={playOpen}
              aria-label={playOpen ? t("Hide Play sections") : t("Show Play sections")}
            >
              <ChevronDown className={cn("h-4 w-4 transition-transform", playOpen && "rotate-180")} aria-hidden />
            </button>
          </div>
          {playOpen && (
            <div className="pk-sb__tree">
              {PLAY_KIDS.map((k) => (
                <div key={k.hash} className="pk-sb__twig">
                  <Link href={k.href} className="pk-sb__kid">
                    {t(k.label)}
                  </Link>
                </div>
              ))}
            </div>
          )}

          <button
            ref={bellRef}
            type="button"
            className={cn("pk-sb__item", notif && "is-on")}
            aria-expanded={notif}
            aria-controls="pk-notif-drawer"
            aria-label={notifCount > 0 ? `${t("Notifications")}, ${notifCount} ${t("unread")}` : t("Notifications")}
            onClick={() => {
              setMenu(false);
              setView("list");
              setNotif((v) => !v);
            }}
          >
            <span className="pk-sb__icwrap">
              <Bell className="pk-sb__ic" strokeWidth={1.6} aria-hidden />
              {notifCount > 0 && (
                <span className="pk-sb__badge" aria-hidden>
                  {notifCount > 9 ? "9+" : notifCount}
                </span>
              )}
            </span>
            <span className="pk-sb__label">{t("Notifications")}</span>
          </button>

          <Link href="/messages" aria-current={active === "messages" ? "page" : undefined} className={cn("pk-sb__item", active === "messages" && "is-on")}>
            <span className="pk-sb__icwrap">
              <MessageCircle className="pk-sb__ic" strokeWidth={1.6} aria-hidden />
              {unreadMessages > 0 && (
                <span className="pk-sb__badge pk-sb__badge--quiet" aria-hidden>
                  {unreadMessages > 9 ? "9+" : unreadMessages}
                </span>
              )}
            </span>
            <span className="pk-sb__label">
              {t("Messages")}
              {unreadMessages > 0 && <span className="sr-only">, {unreadMessages} {t("unread")}</span>}
            </span>
          </Link>

          <div className="pk-sb__me">
            <Link href="/profile" aria-current={active === "profile" ? "page" : undefined} className={cn("pk-sb__item", active === "profile" && "is-on")}>
              <span className={cn("pk-sb__avatar", active === "profile" && "is-on")}>{avatar}</span>
              <span className="pk-sb__label">{t("Profile")}</span>
            </Link>
            <AddStoryBadge className="pk-storyplus pk-sb__story" />
          </div>
        </div>

        <div className="pk-sb__rule" />

        <div className="pk-sb__head">
          <span>{t("Groups")}</span>
          <Link href="/groups" className="pk-sb__add" aria-label={group ? t("Find another group") : t("Find a group")}>
            <Plus className="h-4 w-4" strokeWidth={1.8} aria-hidden />
          </Link>
        </div>
        {group ? (
          <Link href={`/groups/${group.id}`} className="pk-sb__row" aria-label={`${group.title}, ${groupLine}`}>
            <span className="pk-sb__tile">
              <Users className="h-4 w-4" strokeWidth={1.8} aria-hidden />
              {!group.nextDate && <span className="pk-sb__tiledot" aria-hidden />}
            </span>
            <span className="pk-sb__rowtext">
              <span>{group.title}</span>
              <small>{groupLine}</small>
            </span>
          </Link>
        ) : (
          <Link href="/groups" className="pk-sb__row is-empty" aria-label={t("No group yet, find one to join")}>
            <span className="pk-sb__tile is-dashed">
              <Users className="h-4 w-4" strokeWidth={1.8} aria-hidden />
            </span>
            <span className="pk-sb__rowtext">
              <span>{t("No group yet")}</span>
              <small>{t("Find one to join")}</small>
            </span>
          </Link>
        )}

        <div className="pk-sb__head pk-sb__head--gap">
          <span>{t("Fields")}</span>
          <Link href="/fields" className="pk-sb__add" aria-label={t("Find a field")}>
            <Plus className="h-4 w-4" strokeWidth={1.8} aria-hidden />
          </Link>
        </div>
        {field ? (
          <Link href={`/fields/${field.id}`} className="pk-sb__row" aria-label={`${field.name}, ${field.subCity}`}>
            <span className="pk-sb__tile is-field">
              <MapPin className="h-4 w-4" strokeWidth={1.8} aria-hidden />
            </span>
            <span className="pk-sb__rowtext">
              <span>{field.name}</span>
              <small>{field.subCity}</small>
            </span>
          </Link>
        ) : (
          <Link href="/fields" className="pk-sb__row is-empty" aria-label={t("No field booked yet, book your first field")}>
            <span className="pk-sb__tile is-dashed">
              <MapPin className="h-4 w-4" strokeWidth={1.8} aria-hidden />
            </span>
            <span className="pk-sb__rowtext">
              <span>{t("No field yet")}</span>
              <small>{t("Book your first one")}</small>
            </span>
          </Link>
        )}

        <div className="pk-sb__fill" />

        <div className="pk-sb__more">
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
            className={cn("pk-sb__item", menu && "is-on")}
            aria-haspopup="menu"
            aria-expanded={menu}
            onClick={() => {
              setNotif(false);
              setMenu((v) => !v);
            }}
          >
            <Menu className="pk-sb__ic" strokeWidth={1.6} aria-hidden />
            <span className="pk-sb__label">{t("More")}</span>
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
