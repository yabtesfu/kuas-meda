"use client";

// ---------------------------------------------------------------------------
// PlayerShell - the player console chrome from the player desktop template.
//
// Left: a 96px rail of round icon chips, floating on the canvas, that widens
// over the page on hover or keyboard focus to show its labels: the logo, the
// sections, Support, About us, Log out, and the account chip with its menu at
// the foot. From 1280px the pin under the logo keeps it open and moves the
// page over; layout.tsx restores the pin before hydration. There is no
// header band: every page opens with PlayerPageHead, an eyebrow and an Anton
// title on the left, the location pill, the bell and the page's own action
// on the right, and a slim footer line closes the page. The shell provides
// the player's location and hands the bell and the chip down through a
// context, so a page can draw its own top row (the home's greeting) and still
// carry them. Below 1060px the rail hides and a bottom tab bar takes over;
// the bell and the chip then show only where a page asks for them.
// ---------------------------------------------------------------------------

import Link from "next/link";
import { createContext, useContext, useEffect, useState, type ReactNode } from "react";
import { usePathname, useRouter } from "next/navigation";
import {
  Archive,
  Info,
  Menu,
  MessageCircle,
  PanelLeftClose,
  PanelLeftOpen,
  Settings,
} from "lucide-react";
import { LogoMark } from "@/components/logo";
import { ConsoleMenu } from "@/components/console-menu";
import { NotificationPanel, notificationText } from "@/components/player/notification-panel";
import { getBellContents } from "@/app/messages/actions";
import { createClient } from "@/lib/supabase/client";
import { LocationPill, LocationProvider, LocationSheet } from "@/components/player/player-location";
import { SOCIAL_LINKS } from "@/components/social-links";
import { playerMore, playerNav } from "@/lib/nav";
import { useLanguage } from "@/lib/i18n";
import { cn, initials as toInitials } from "@/lib/utils";
import type { Notification, Profile } from "@/types/database";

const ChromeContext = createContext<{ bell: ReactNode; menu: ReactNode }>({
  bell: null,
  menu: null,
});

/** The bell and the account chip, for a page that draws its own top row. */
export function ChromeBell() {
  return useContext(ChromeContext).bell;
}
export function ChromeMenu() {
  return useContext(ChromeContext).menu;
}

export function PlayerShell({
  profile,
  notifCount,
  unreadMessages = 0,
  friendRequests = 0,
  title,
  children,
}: {
  profile: Profile;
  /** Still passed by every page; the bell's panel reads the amount itself. */
  duesOwed?: number;
  notifCount: number;
  /** Badges the Messages door in the rail and the phone menu. */
  unreadMessages?: number;
  /** Badges the Friends door in the rail and the phone menu. */
  friendRequests?: number;
  /** Names the page for assistive tech only; nothing in the chrome draws it. */
  title?: string;
  children: ReactNode;
}) {
  const pathname = usePathname();
  const router = useRouter();
  const { t } = useLanguage();
  const [pinned, setPinned] = useState(false);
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
        { event: "INSERT", schema: "public", table: "notifications", filter: `user_id=eq.${profile.id}` },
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

  useEffect(() => {
    if (!toast) return;
    const id = window.setTimeout(() => setToast(null), 5000);
    return () => window.clearTimeout(id);
  }, [toast]);

  // The class also comes back here, since a root hydration error re-renders <html> without it.
  useEffect(() => {
    let open = false;
    try {
      open = localStorage.getItem("km-rail") === "open";
    } catch {}
    document.documentElement.classList.toggle("km-rail-open", open);
    setPinned(open);
  }, []);

  const togglePin = () => {
    const next = !pinned;
    document.documentElement.classList.toggle("km-rail-open", next);
    try {
      localStorage.setItem("km-rail", next ? "open" : "closed");
    } catch {}
    setPinned(next);
  };

  const owns = (href: string) => pathname === href || pathname.startsWith(`${href}/`);
  // Longest matching href wins, so Home doesn't glow on every subpage.
  const activeHref = playerNav.reduce<string | null>((best, item) => {
    if (!owns(item.href)) return best;
    return best && best.length >= item.href.length ? best : item.href;
  }, null);

  const handle = profile.username ? `@${profile.username}` : profile.full_name;
  const avatarNode = profile.avatar_url ? (
    // eslint-disable-next-line @next/next/no-img-element
    <img src={profile.avatar_url} alt="" />
  ) : (
    toInitials(profile.full_name)
  );
  // The phone keeps five tabs: Messages moves into More there.
  const bottomNav = playerNav.filter((n) => n.href !== "/messages");
  const moreActive = playerMore.some((m) => owns(m.href.split("?")[0]));

  const bell = <NotificationPanel count={notifCount} open={bellOpen} onOpenChange={setBellOpen} refreshKey={bellKey} />;
  // The toast opens the panel where the bell is drawn; elsewhere it goes to Friends.
  const toastName = toast?.actor?.full_name ?? t("A player");
  const toastText = toast ? `${notificationText(toast, t)}${toast.group ? ` ${toast.group.title}` : ""}` : "";
  const toastHref = toast?.group ? `/groups/${toast.group.id}` : "/network";
  const menu = (
    <ConsoleMenu
      chipClassName="pk-chip--avatar"
      active={pathname.startsWith("/profile")}
      chip={<span className="pk-chip__avatar">{avatarNode}</span>}
      avatar={avatarNode}
      name={profile.full_name}
      roleLine={`${t("Player")} · ${handle}`}
      viewHref="/profile"
      theme
      items={[
        { href: "/profile?edit=1", icon: Settings, label: t("Settings") },
        { href: "/profile/archive", icon: Archive, label: t("Archive") },
      ]}
    />
  );

  const rail = (href: string, label: string, Icon: typeof Info, active = false, badge = 0) => (
    <Link
      key={href}
      href={href}
      title={label}
      aria-current={active ? "page" : undefined}
      className={cn("pk-rail__item", active && "is-active")}
    >
      <span className="pk-rail__icon">
        <Icon className="h-5 w-5" />
        {badge > 0 && <span className="pk-rail__badge">{badge}</span>}
      </span>
      <span className="pk-rail__label">{label}</span>
    </Link>
  );
  const social = (key: string) => SOCIAL_LINKS.find((l) => l.key === key)!.href;

  return (
    <ChromeContext.Provider value={{ bell, menu }}>
      <LocationProvider>
        <div className="pk">
          <div className="pk-row">
            <div className="pk-sidewrap">
              <aside className="pk-rail" aria-label={t("Player sections")}>
                <Link href="/dashboard/player" className="pk-rail__item pk-rail__brand notranslate" translate="no" aria-label="Kuas Meda">
                  <span className="pk-rail__icon">
                    <LogoMark className="pk-rail__mark" idPrefix="pk-rail" />
                  </span>
                  <span className="pk-rail__label pk-rail__word">
                    Kuas<span>Meda</span>
                  </span>
                </Link>
                <nav className="pk-rail__nav">
                  <div className="pk-rail__section">
                    <span aria-hidden>{t("Main menu")}</span>
                    <button
                      type="button"
                      className="pk-rail__pin"
                      aria-pressed={pinned}
                      aria-label={t("Keep the menu open")}
                      title={pinned ? t("Collapse the menu") : t("Keep the menu open")}
                      onClick={togglePin}
                    >
                      {pinned ? <PanelLeftClose className="h-[18px] w-[18px]" /> : <PanelLeftOpen className="h-[18px] w-[18px]" />}
                    </button>
                  </div>
                  {playerNav.map((item) =>
                    rail(
                      item.href,
                      t(item.label),
                      item.icon,
                      item.href === activeHref,
                      item.href === "/messages" ? unreadMessages : item.href === "/network" ? friendRequests : 0,
                    ),
                  )}
                  <MoreMenu place="rail" active={moreActive} />
                </nav>
                <span className="pk-rail__fill" />
                <div className="pk-rail__me">
                  <span className="pk-rail__icon">{menu}</span>
                  <span className="pk-rail__label">
                    <b>{profile.full_name}</b>
                    <small>{handle}</small>
                  </span>
                </div>
              </aside>
            </div>

            <div className="pk-body">
              <main className="pk-main" aria-label={title ? t(title) : undefined}>
                {children}
              </main>
              <footer className="pk-foot">
                <span>
                  © 2026 Kuas Meda · {t("Built for Addis Ababa.")}
                </span>
                <span className="pk-foot__links">
                  <Link href="/support">{t("Support")}</Link>
                  <Link href="/about">{t("About")}</Link>
                  <a href={social("instagram")} target="_blank" rel="noopener">
                    Instagram
                  </a>
                  <a href={social("telegram")} target="_blank" rel="noopener">
                    Telegram
                  </a>
                </span>
              </footer>
            </div>
          </div>

          <nav aria-label={t("Player sections")} className="pk-bottomnav">
            {bottomNav.map((item) => {
              const Icon = item.icon;
              const active = item.href === activeHref;
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  aria-current={active ? "page" : undefined}
                  className={cn("pk-bottomnav__link", active && "is-active")}
                >
                  <span className="pk-bottomnav__icon">
                    <Icon className="h-5 w-5" />
                    {item.href === "/network" && friendRequests > 0 && <span className="pk-rail__badge">{friendRequests}</span>}
                  </span>
                  <span>{t(item.mobileLabel ?? item.label)}</span>
                </Link>
              );
            })}
            <MoreMenu place="tab" active={moreActive} unreadMessages={unreadMessages} />
          </nav>
          <LocationSheet />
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
  const sparks: { w: number; o: number; top?: string; left?: string; right?: string; bottom?: string }[] = [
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
          style={{ top: s.top, left: s.left, right: s.right, bottom: s.bottom, opacity: s.o }}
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
 * location pill on the right. Uppercase editorial is the brand's only Anton
 * tier, and lang="tr" is what gives Turkish shaping rules the dotted capital
 * I. The account chip lives in the rail, so the head draws it only on a
 * phone, and only where the page asks for the bell and the chip; the pill is
 * desktop only.
 */
export function PlayerPageHead({
  eyebrow,
  title,
  actions,
  location = false,
  phoneAccount = false,
}: {
  eyebrow?: ReactNode;
  title: string;
  actions?: ReactNode;
  /** Draw the location pill: pages whose content depends on where the player is. */
  location?: boolean;
  /** Keep the bell and the chip on a phone, where most pages drop them. */
  phoneAccount?: boolean;
}) {
  return (
    <div className="pk-pagehead">
      <div className="min-w-0">
        {eyebrow && <p className="pk-pagehead__eyebrow">{eyebrow}</p>}
        <h2 lang="tr" className="pk-pagehead__title">
          {title}
        </h2>
      </div>
      <div className="pk-pagehead__actions">
        {location && <LocationPill className="pk-pagehead__loc" />}
        <span className={cn("pk-pagehead__bell", phoneAccount && "is-phone")}>
          <ChromeBell />
        </span>
        {actions}
        {phoneAccount && (
          <span className="pk-pagehead__menu">
            <ChromeMenu />
          </span>
        )}
      </div>
    </div>
  );
}

/**
 * More: the three line button at the end of the rail and the tab bar. It
 * holds Payments, Events, Support and About us, and Messages on a phone,
 * where the tab bar keeps five tabs.
 */
function MoreMenu({
  place,
  active,
  unreadMessages = 0,
}: {
  place: "rail" | "tab";
  active: boolean;
  unreadMessages?: number;
}) {
  const { t } = useLanguage();
  const pathname = usePathname();
  const [open, setOpen] = useState(false);

  useEffect(() => setOpen(false), [pathname]);
  useEffect(() => {
    if (!open) return;
    const close = (e: MouseEvent | KeyboardEvent) => {
      if (e instanceof KeyboardEvent ? e.key === "Escape" : !(e.target as Element).closest(".pk-more")) setOpen(false);
    };
    document.addEventListener("mousedown", close);
    document.addEventListener("keydown", close);
    return () => {
      document.removeEventListener("mousedown", close);
      document.removeEventListener("keydown", close);
    };
  }, [open]);

  const items = place === "tab"
    ? [{ href: "/messages", label: "Messages", icon: MessageCircle, badge: unreadMessages }, ...playerMore]
    : playerMore;

  return (
    <div className={cn("pk-more", `pk-more--${place}`)}>
      <button
        type="button"
        aria-expanded={open}
        aria-haspopup="menu"
        title={t("More")}
        onClick={() => setOpen((v) => !v)}
        className={cn(place === "rail" ? "pk-rail__item" : "pk-bottomnav__link", (active || open) && "is-active")}
      >
        <span className={place === "rail" ? "pk-rail__icon" : "pk-bottomnav__icon"}>
          <Menu className="h-5 w-5" />
          {place === "tab" && unreadMessages > 0 && <span className="pk-rail__badge">{unreadMessages}</span>}
        </span>
        <span className={place === "rail" ? "pk-rail__label" : undefined}>{t("More")}</span>
      </button>
      {open && (
        <div className="pk-more__menu" role="menu">
          {items.map((item) => {
            const Icon = item.icon;
            const badge = "badge" in item ? (item.badge as number) : 0;
            return (
              <Link key={item.href} href={item.href} role="menuitem" className="pk-more__item" onClick={() => setOpen(false)}>
                <Icon className="h-[18px] w-[18px]" />
                <span>{t(item.label)}</span>
                {badge > 0 && <b className="pk-more__badge">{badge}</b>}
              </Link>
            );
          })}
        </div>
      )}
    </div>
  );
}
