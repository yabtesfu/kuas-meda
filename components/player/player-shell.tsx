"use client";

// ---------------------------------------------------------------------------
// PlayerShell - the player console chrome from the player desktop template.
//
// Left: the logo lockup, then one rounded card holding the seven sections, a
// rule, Support, About us, Log out and the account email. There is no
// header band: every page opens with PlayerPageHead, an eyebrow and an Anton
// title on the left and the page's own actions, the bell and the account
// chip on the right. The shell hands the bell and the chip down through a
// context so a page can draw its own top row (the home's greeting) and still
// carry them. Below 1060px the rail hides and a bottom tab bar takes over;
// the bell and the chip then show only where a page asks for them.
// ---------------------------------------------------------------------------

import Link from "next/link";
import { createContext, useContext, type ReactNode } from "react";
import { usePathname } from "next/navigation";
import { Archive, Bell, Info, LifeBuoy, LogOut, MessageCircle, Settings } from "lucide-react";
import { LogoMark } from "@/components/logo";
import { LogoutButton } from "@/components/logout-button";
import { ConsoleFooter, CONTACT_EMAIL } from "@/components/console-footer";
import { ConsoleMenu } from "@/components/console-menu";
import { playerNav } from "@/lib/nav";
import { useLanguage } from "@/lib/i18n";
import { cn, initials as toInitials } from "@/lib/utils";
import type { Profile } from "@/types/database";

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
  duesOwed,
  notifCount,
  unreadMessages = 0,
  title,
  titleAm,
  children,
}: {
  profile: Profile;
  duesOwed: number;
  notifCount: number;
  /** Badges the Messages door in the rail and the phone menu. */
  unreadMessages?: number;
  /** Names the page for assistive tech only; nothing in the chrome draws it. */
  title?: string;
  titleAm?: string;
  children: ReactNode;
}) {
  const pathname = usePathname();
  const { t } = useLanguage();

  // Longest matching href wins, so Home doesn't glow on every subpage.
  const activeHref = playerNav.reduce<string | null>((best, item) => {
    const owns = pathname === item.href || pathname.startsWith(`${item.href}/`);
    if (!owns) return best;
    return best && best.length >= item.href.length ? best : item.href;
  }, null);

  const handle = profile.username ? `@${profile.username}` : profile.full_name;
  const avatarNode = profile.avatar_url ? (
    // eslint-disable-next-line @next/next/no-img-element
    <img src={profile.avatar_url} alt="" />
  ) : (
    toInitials(profile.full_name)
  );
  const bottomNav = playerNav.filter(
    (n) => !["/applications", "/messages", "/dashboard/player/payments"].includes(n.href),
  );

  const bell = (
    <Link
      href={duesOwed > 0 ? "/dashboard/player/payments" : "/applications"}
      className="pk-bell"
      aria-label={
        notifCount > 0
          ? t(`Notifications, ${notifCount} waiting`, `ማሳወቂያዎች፣ ${notifCount} በመጠበቅ ላይ`)
          : t("Notifications", "ማሳወቂያዎች")
      }
    >
      <Bell className="h-[18px] w-[18px]" />
      {notifCount > 0 && <span aria-hidden className="pk-bell__dot" />}
    </Link>
  );
  const menu = (
    <ConsoleMenu
      chipClassName="pk-chip--avatar"
      active={pathname.startsWith("/profile")}
      chip={<span className="pk-chip__avatar">{avatarNode}</span>}
      avatar={avatarNode}
      name={profile.full_name}
      roleLine={`${t("Player", "ተጫዋች")} · ${handle}`}
      viewHref="/profile"
      theme
      items={[
        { href: "/messages", icon: MessageCircle, label: t("Messages", "መልዕክቶች"), phoneOnly: true, badge: unreadMessages },
        { href: "/profile?edit=1", icon: Settings, label: t("Settings", "ቅንብሮች") },
        { href: "/profile/archive", icon: Archive, label: t("Archive", "ማህደር") },
        { href: "/support", icon: LifeBuoy, label: t("Support", "ድጋፍ") },
      ]}
    />
  );

  return (
    <ChromeContext.Provider value={{ bell, menu }}>
      <div className="pk">
        <div className="pk-row">
          <div className="pk-sidewrap">
            <Link href="/dashboard/player" className="pk-brand notranslate" translate="no">
              <LogoMark className="pk-brand__mark" idPrefix="pk-rail" />
              <span className="pk-brand__word">
                Kuas<span className="text-[var(--kx-pitch-glow)]">Meda</span>
              </span>
            </Link>

            <aside className="pk-side">
              <nav className="pk-nav">
                {playerNav.map((item) => {
                  const Icon = item.icon;
                  const active = item.href === activeHref;
                  const label = t(item.label, item.labelAm);
                  return (
                    <Link
                      key={item.href}
                      href={item.href}
                      title={label}
                      aria-current={active ? "page" : undefined}
                      className={cn("pk-nav__link", active && "is-active")}
                    >
                      <span className="pk-nav__icon">
                        <Icon className="h-[18px] w-[18px]" />
                      </span>
                      <span className="pk-nav__label">{label}</span>
                      {item.href === "/messages" && unreadMessages > 0 && (
                        <span className="pk-nav__badge">{unreadMessages}</span>
                      )}
                    </Link>
                  );
                })}
              </nav>

              <div className="pk-side__foot">
                <Link href="/support" title={t("Support", "ድጋፍ")} className="pk-nav__link">
                  <span className="pk-nav__icon">
                    <LifeBuoy className="h-[18px] w-[18px]" />
                  </span>
                  <span className="pk-nav__label">{t("Support", "ድጋፍ")}</span>
                </Link>
                <Link href="/about" title={t("About us", "ስለ እኛ")} className="pk-nav__link">
                  <span className="pk-nav__icon">
                    <Info className="h-[18px] w-[18px]" />
                  </span>
                  <span className="pk-nav__label">{t("About us", "ስለ እኛ")}</span>
                </Link>
                <LogoutButton variant="ghost" className="pk-nav__link pk-nav__link--out">
                  <span className="pk-nav__icon">
                    <LogOut className="h-[18px] w-[18px]" />
                  </span>
                  <span className="pk-nav__label">{t("Log out", "ይውጡ")}</span>
                </LogoutButton>
                <p className="pk-side__mail">{CONTACT_EMAIL}</p>
              </div>
            </aside>
          </div>

          <div className="pk-body">
            <main className="pk-main" aria-label={title ? t(title, titleAm ?? title) : undefined}>
              {children}
            </main>
          </div>
        </div>

        <ConsoleFooter href="/dashboard/player" />

        <nav aria-label={t("Player sections", "የተጫዋች ክፍሎች")} className="pk-bottomnav">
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
                <Icon className="h-5 w-5" />
                <span>{t(item.mobileLabel ?? item.label, item.mobileLabelAm ?? item.labelAm)}</span>
              </Link>
            );
          })}
        </nav>
      </div>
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
 * left, the page's own actions, the bell and the account chip on the right.
 * Uppercase editorial is the brand's only Anton tier, and lang="tr" is what
 * gives Turkish shaping rules the dotted capital I. On a phone the bell and
 * the chip stand down unless the page asks for them.
 */
export function PlayerPageHead({
  eyebrow,
  title,
  actions,
  phoneAccount = false,
}: {
  eyebrow?: ReactNode;
  title: string;
  actions?: ReactNode;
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
        {actions}
        <span className={cn("pk-pagehead__account", phoneAccount && "is-phone")}>
          <ChromeBell />
          <ChromeMenu />
        </span>
      </div>
    </div>
  );
}
