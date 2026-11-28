"use client";

// ---------------------------------------------------------------------------
// PlayerShell: the player console chrome, from the 2026-11-28 console export
// (Rail.dc.html and Foot.dc.html in .claude/kuas-meda-design-sources 2).
//
// Left: a 96px rail card of round icon chips: the logo over the expand
// button, the five sections and More, and the player's avatar at the foot,
// which opens the profile. The expand button opens the card to 320px with
// labels and moves the page over; layout.tsx restores that choice before
// hydration. There is no header band: every page opens with PlayerPageHead
// or its own top row, and the shell hands the bell down through a context.
// The footer runs under the rail and the page. Below 1060px the rail hides
// and a tab bar of the same seven doors docks to the foot of the screen.
// ---------------------------------------------------------------------------

import Link from "next/link";
import { createContext, useContext, useEffect, useState, type ReactNode } from "react";
import { usePathname, useRouter } from "next/navigation";
import { Menu, PanelLeftClose, PanelLeftOpen, type LucideIcon } from "lucide-react";
import { LogoMark } from "@/components/logo";
import { DisplayTitle } from "@/components/display-title";
import { NotificationPanel, notificationText } from "@/components/player/notification-panel";
import { getBellContents } from "@/app/messages/actions";
import { createClient } from "@/lib/supabase/client";
import { LocationPill, LocationProvider, LocationSheet } from "@/components/player/player-location";
import { SOCIAL_LINKS } from "@/components/social-links";
import { playerMore, playerNav } from "@/lib/nav";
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
  // More owns its own page and the doors it lists.
  const moreActive = owns("/more") || playerMore.some((m) => owns(m.href.split("?")[0]));
  const profileActive = owns("/profile");

  const bell = <NotificationPanel count={notifCount} open={bellOpen} onOpenChange={setBellOpen} refreshKey={bellKey} />;
  // The toast opens the panel where the bell is drawn; elsewhere it goes to Friends.
  const toastName = toast?.actor?.full_name ?? t("A player");
  const toastText = toast ? `${notificationText(toast, t)}${toast.group ? ` ${toast.group.title}` : ""}` : "";
  const toastHref = toast?.group ? `/groups/${toast.group.id}` : "/network";

  const doors: { href: string; label: string; icon: LucideIcon; active: boolean; badge: number }[] = [
    ...playerNav.map((item) => ({
      href: item.href,
      label: t(item.label),
      icon: item.icon,
      active: item.href === activeHref,
      badge: item.href === "/messages" ? unreadMessages : item.href === "/network" ? friendRequests : 0,
    })),
    { href: "/more", label: t("More"), icon: Menu, active: moreActive && !activeHref, badge: 0 },
  ];

  const social = (key: string) => SOCIAL_LINKS.find((l) => l.key === key)!.href;

  return (
    <ChromeContext.Provider value={{ bell }}>
      <LocationProvider>
        <div className="pk pk--player">
          <div className="pk-row">
            <div className="pk-prail-wrap">
              <aside className="pk-prail" aria-label={t("Player sections")}>
                <div className="pk-prail__head">
                  <Link href="/dashboard/player" className="pk-prail__brand notranslate" translate="no" aria-label="Kuas Meda">
                    <LogoMark className="pk-prail__mark" idPrefix="pk-prail" />
                    <span className="pk-prail__word" aria-hidden>
                      Kuas<span>Meda</span>
                    </span>
                  </Link>
                  <button
                    type="button"
                    className="pk-prail__pin"
                    aria-expanded={pinned}
                    aria-label={pinned ? t("Collapse menu") : t("Expand menu")}
                    title={pinned ? t("Collapse menu") : t("Expand menu")}
                    onClick={togglePin}
                  >
                    {pinned ? <PanelLeftClose className="h-[22px] w-[22px]" /> : <PanelLeftOpen className="h-[22px] w-[22px]" />}
                  </button>
                </div>
                <nav className="pk-prail__nav" aria-label={t("Main menu")}>
                  <p className="pk-prail__section" aria-hidden>
                    {t("Main menu")}
                  </p>
                  {doors.map(({ href, label, icon: Icon, active, badge }) => (
                    <Link
                      key={href}
                      href={href}
                      title={label}
                      aria-current={active ? "page" : undefined}
                      className={cn("pk-prail__item", active && "is-active")}
                    >
                      <span className="pk-prail__icon">
                        <Icon className="h-[22px] w-[22px]" />
                        {badge > 0 && <span className="pk-prail__badge">{badge}</span>}
                      </span>
                      <span className="pk-prail__label">{label}</span>
                    </Link>
                  ))}
                </nav>
                <span className="pk-prail__fill" />
                <Link
                  href="/profile"
                  title={t("My profile")}
                  aria-current={profileActive ? "page" : undefined}
                  className={cn("pk-prail__me", profileActive && "is-active")}
                >
                  <span className="pk-prail__avatar">{avatarNode}</span>
                  <span className="pk-prail__label">
                    <b>{profile.full_name}</b>
                    <small>{handle}</small>
                  </span>
                </Link>
              </aside>
            </div>

            <div className="pk-body">
              <main className="pk-main" aria-label={title ? t(title) : undefined}>
                {children}
              </main>
            </div>
          </div>

          <footer className="pk-foot">
            <div className="pk-foot__in">
              <span>© 2026 Kuas Meda · {t("Built for Addis Ababa.")}</span>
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
            </div>
          </footer>

          <nav aria-label={t("Player sections")} className="pk-tabbar">
            {doors.map(({ href, label, icon: Icon, active, badge }) => (
              <Link
                key={href}
                href={href}
                aria-label={label}
                aria-current={active ? "page" : undefined}
                className={cn("pk-tabbar__link", active && "is-active")}
              >
                <Icon className="h-5 w-5" />
                {badge > 0 && <span className="pk-prail__badge">{badge}</span>}
              </Link>
            ))}
            <Link
              href="/profile"
              aria-label={t("My profile")}
              aria-current={profileActive ? "page" : undefined}
              className={cn("pk-tabbar__link pk-tabbar__me", profileActive && "is-active")}
            >
              <span className="pk-prail__avatar">{avatarNode}</span>
            </Link>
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
 * location pill on the right. The title is DisplayTitle: Anton set as an
 * aria-hidden lang="tr" span, so a lowercase i uppercases to İ, with a
 * screen reader twin. Below 1060px the bell shows only where the page asks for it, and the
 * pill is desktop only.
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
  /** Keep the bell on a phone, where most pages drop it. */
  phoneAccount?: boolean;
}) {
  return (
    <div className="pk-pagehead">
      <div className="min-w-0">
        {eyebrow && <p className="pk-pagehead__eyebrow">{eyebrow}</p>}
        <DisplayTitle text={title} className="pk-pagehead__title" />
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
