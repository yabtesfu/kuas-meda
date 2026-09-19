"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { usePathname } from "next/navigation";
import {
  ChevronDown,
  Globe,
  LifeBuoy,
  LogOut,
  Moon,
  ShieldAlert,
  ShieldCheck,
  Sun,
} from "lucide-react";
import { LogoMark } from "@/components/logo";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { LogoutButton } from "@/components/logout-button";
import { NotificationBell } from "@/components/admin/notification-bell";
import { ConsoleFooter, CONTACT_EMAIL } from "@/components/console-footer";
import { operatorNav } from "@/lib/nav";
import { useT, useLanguage } from "@/lib/i18n";
import { useTheme } from "@/components/theme-provider";
import { cn, initials } from "@/lib/utils";
import type { ConsoleNotification } from "@/lib/data/notifications";

/** Counts that ride the nav icons as amber pills. */
export interface OperatorBadges {
  /** Booking requests still waiting for approval, shown on "My fields". */
  pendingBookings: number;
  /** Escalations an admin has not ruled on yet, shown on "Escalations". */
  openEscalations: number;
}

const NO_BADGES: OperatorBadges = { pendingBookings: 0, openEscalations: 0 };

/** The three doors out of the console sections. They render inside the shell too. */
const ABOUT_HREF = "/dashboard/operator/about";
const PROFILE_HREF = "/dashboard/operator/profile";
const SUPPORT_HREF = "/dashboard/operator/support";
const REACH_ADMIN_HREF = "/dashboard/operator/reach-admin";

/**
 * Field operator console chrome, on the same kit as the player and admin
 * consoles (the pk classes in globals.css), per the Kuas Meda Operator
 * artboard.
 *
 * Desktop (lg+): the badge chip lockup sits on the canvas above a floating
 * rounded rail that runs the height of the page. The rail rests at 78px
 * showing icons and opens to 248px on hover or keyboard focus, moving the
 * page over. It carries the five sections (taller rows than the other
 * consoles, active marked by a 3px accent bar), the animated touchline scene,
 * then About, Support, the gradient "Reach the admin" door, and Log out.
 *
 * The controls sit bare at the top right of every screen: notifications,
 * language, theme, then the avatar chip that leads to the profile. Below lg
 * the rail hides, the logo, the reach the admin door and log out join that
 * row, and a fixed bottom tab bar holds the five sections. The footer band
 * closes every screen.
 *
 * `locked` is the holding state for an operator an admin has not approved
 * yet (or has rejected or suspended): the sections collapse to the holding
 * page, Support, and Profile.
 */
export function OperatorShell({
  name,
  subCity,
  avatarUrl,
  locked = false,
  badges = NO_BADGES,
  notifications = [],
  children,
}: {
  name?: string | null;
  subCity?: string | null;
  avatarUrl?: string | null;
  locked?: boolean;
  badges?: OperatorBadges;
  /** Booking requests, new groups and admin rulings, for the bell. */
  notifications?: ConsoleNotification[];
  children: React.ReactNode;
}) {
  const pathname = usePathname();
  const t = useT();
  const { lang, toggle: toggleLang } = useLanguage();
  const { toggle: toggleTheme } = useTheme();

  // Below lg the rail is gone, so the avatar chip opens the account menu
  // that carries the profile, About and Support (the player console's Me
  // menu). Closed on outside click and Escape like every other menu.
  const [meOpen, setMeOpen] = useState(false);
  const meRef = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!meOpen) return;
    const onDown = (e: MouseEvent) => {
      if (!meRef.current?.contains(e.target as Node)) setMeOpen(false);
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setMeOpen(false);
    };
    document.addEventListener("mousedown", onDown);
    window.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("mousedown", onDown);
      window.removeEventListener("keydown", onKey);
    };
  }, [meOpen]);

  const displayName = name?.trim() || t("Field operator", "የሜዳ አንቀሳቃሽ");
  const roleLine = subCity
    ? t(`Field operator · ${subCity}`, `የሜዳ አንቀሳቃሽ · ${subCity}`)
    : t("Field operator", "የሜዳ አንቀሳቃሽ");

  const nav = locked
    ? operatorNav.filter(
        (item) => item.href === "/dashboard/operator" || item.href === PROFILE_HREF,
      )
    : operatorNav;

  const onDoor = (href: string) =>
    pathname === href || pathname.startsWith(`${href}/`);
  const onAnyDoor =
    onDoor(ABOUT_HREF) || onDoor(SUPPORT_HREF) || onDoor(REACH_ADMIN_HREF);

  // Exactly one link lights up: the LONGEST href that owns the current path
  // (same rule as SiteHeader, so "My fields" does not stay lit on subpages).
  // On a door page nothing in the section nav is lit; the door itself is.
  const activeHref = onAnyDoor
    ? null
    : nav.reduce<string | null>((best, item) => {
        const owns = pathname === item.href || pathname.startsWith(`${item.href}/`);
        if (!owns) return best;
        return best && best.length >= item.href.length ? best : item.href;
      }, null);

  const badgeFor = (href: string) => {
    if (locked) return 0;
    if (href === "/dashboard/operator") return badges.pendingBookings;
    if (href === "/dashboard/operator/reports") return badges.openEscalations;
    return 0;
  };

  return (
    <div className="pk">
      <div className="pk-row">
        <div className="fo-sidewrap hidden lg:block">
          <div className="fo-rail">
          <Link
            href="/dashboard/operator"
            aria-label="Kuas Meda"
            translate="no"
            className="fo-brand notranslate"
          >
            <span className="fo-brand__chip">
              <LogoMark className="h-7 w-7" idPrefix="operator-rail" />
            </span>
            <span className="fo-open flex-col gap-[0.2rem] leading-[1.2]">
              <span className="text-[1.2rem] font-extrabold tracking-tight">
                Kuas<span className="text-[var(--pk-green)]">Meda</span>
              </span>
              <span className="fo-brand__tag">
                {t("Field operator", "የሜዳ አንቀሳቃሽ")}
              </span>
            </span>
          </Link>

          <aside className="pk-side fo-side">
            <nav className="pk-nav">
              {nav.map((item) => {
                const active = item.href === activeHref;
                const Icon = item.icon;
                const label = t(item.label, item.labelAm);
                const count = badgeFor(item.href);
                return (
                  <Link
                    key={item.href}
                    href={item.href}
                    title={label}
                    aria-current={active ? "page" : undefined}
                    className={cn("pk-nav__link", active && "is-active")}
                  >
                    {active && <span aria-hidden className="fo-mark" />}
                    <span className="pk-nav__icon relative w-[28px]">
                      {item.href === "/dashboard/operator" ? (
                        <PitchGlyph />
                      ) : (
                        <Icon className="h-[25px] w-[25px]" />
                      )}
                      {/* Collapsed, the count rides the icon; open, the
                          pill takes over. */}
                      {count > 0 && (
                        <span className="fo-dot absolute -right-[7px] -top-[5px] grid h-4 min-w-4 place-items-center rounded-full bg-amber-500 px-[3px] text-[0.55rem] font-bold text-white">
                          {count}
                        </span>
                      )}
                    </span>
                    <span className="pk-nav__label">{label}</span>
                    {count > 0 && (
                      <Badge variant="warning" className="fo-open ml-auto">
                        {count}
                      </Badge>
                    )}
                  </Link>
                );
              })}
            </nav>

            <div className="fo-scene" aria-hidden>
              <DeskScene />
              <PitchScene />
            </div>

            <div className="pk-side__foot">
              {!locked && (
                <Link
                  href={ABOUT_HREF}
                  title={t("About", "ስለ እኛ")}
                  aria-current={onDoor(ABOUT_HREF) ? "page" : undefined}
                  className={cn("pk-nav__link", onDoor(ABOUT_HREF) && "is-active")}
                >
                  <span className="pk-nav__icon">
                    <Globe className="h-[18px] w-[18px]" />
                  </span>
                  <span className="pk-nav__label">{t("About", "ስለ እኛ")}</span>
                </Link>
              )}
              <Link
                href={SUPPORT_HREF}
                title={t("Support", "ድጋፍ")}
                aria-current={onDoor(SUPPORT_HREF) ? "page" : undefined}
                className={cn("pk-nav__link", onDoor(SUPPORT_HREF) && "is-active")}
              >
                <span className="pk-nav__icon">
                  <LifeBuoy className="h-[18px] w-[18px]" />
                </span>
                <span className="pk-nav__label">{t("Support", "ድጋፍ")}</span>
              </Link>
              {!locked && (
                <Link
                  href={REACH_ADMIN_HREF}
                  title={t("Reach the admin", "አስተዳዳሪ ያግኙ")}
                  aria-current={onDoor(REACH_ADMIN_HREF) ? "page" : undefined}
                  className="pk-nav__link fo-reach"
                >
                  <span className="pk-nav__icon">
                    <ShieldCheck className="h-[18px] w-[18px]" />
                  </span>
                  <span className="pk-nav__label">
                    {t("Reach the admin", "አስተዳዳሪ ያግኙ")}
                  </span>
                </Link>
              )}
              <LogoutButton
                variant="ghost"
                title={t("Log out", "ይውጡ")}
                className="pk-nav__link pk-nav__link--out"
              >
                <span className="pk-nav__icon">
                  <LogOut className="h-[18px] w-[18px]" />
                </span>
                <span className="pk-nav__label">{t("Log out", "ይውጡ")}</span>
              </LogoutButton>
              <p className="pk-side__mail">{CONTACT_EMAIL}</p>
            </div>
          </aside>
          </div>
        </div>

        <main className="pk-body">
          {/* No bar behind these: they sit straight on the canvas. Below lg
              the logo, the reach the admin door and log out join the row,
              since the rail is hidden. */}
          <div className="fo-controls flex items-center gap-2 px-3 py-3 sm:px-6">
            <Link
              href="/dashboard/operator"
              aria-label="Kuas Meda"
              translate="no"
              className="notranslate flex min-w-0 items-center gap-2 lg:hidden"
            >
              <LogoMark className="h-7 w-7 shrink-0" idPrefix="operator-appbar" />
              <span className="hidden truncate text-[0.95rem] font-extrabold tracking-tight sm:inline">
                Kuas<span className="text-[var(--pk-green)]">Meda</span>
              </span>
            </Link>

            <div className="pk-header__end">
              <NotificationBell
                notifications={locked ? [] : notifications}
                variant="ghost"
                dot
                className="h-9 w-9 text-[var(--pk-muted)] hover:bg-transparent hover:text-[var(--pk-green)] sm:h-[38px] sm:w-[38px]"
                storageKey="km-operator-notifications-seen"
                emptyHint="Booking requests, new groups and the admin's rulings land here."
                emptyHintAm="የማስያዝ ጥያቄዎች፣ አዲስ ቡድኖች እና የአስተዳዳሪ ውሳኔዎች እዚህ ይደርሳሉ።"
              />
              <button
                type="button"
                onClick={toggleLang}
                translate="no"
                className="pk-pill-btn notranslate"
                aria-label={lang === "am" ? "Switch to English" : "ወደ አማርኛ ቀይር"}
              >
                <span className={cn(lang === "en" && "text-[var(--pk-green)]")}>EN</span>
                {" / "}
                <span
                  className={cn("font-ethiopic", lang === "am" && "text-[var(--pk-green)]")}
                >
                  አማ
                </span>
              </button>
              <button
                type="button"
                onClick={toggleTheme}
                className="pk-themeswitch"
                aria-label={t("Toggle light or dark theme", "ብርሃን ወይም ጨለማ ገጽታ ቀይር")}
              >
                <span className="pk-themeswitch__half">
                  <Sun className="h-[13px] w-[13px]" />
                </span>
                <span className="pk-themeswitch__half">
                  <Moon className="h-[13px] w-[13px]" />
                </span>
              </button>
              {/* Desktop: the chip is the door to the profile; the rail
                  holds About, Support and Reach the admin. */}
              <Link
                href={PROFILE_HREF}
                aria-label={t("My profile", "የእኔ መገለጫ")}
                className="pk-chip fo-chip-desktop"
              >
                <span className="fo-chip__wrap">
                  <span className="pk-chip__avatar">
                    {avatarUrl ? (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img src={avatarUrl} alt="" />
                    ) : (
                      initials(displayName) || "?"
                    )}
                  </span>
                  <span aria-hidden className="fo-chip__presence" />
                </span>
                <span className="fo-hello">
                  <span className="pk-chip__name">{displayName}</span>
                  <span className="fo-hello__role">{roleLine}</span>
                </span>
              </Link>

              <div ref={meRef} className="pk-me lg:hidden">
                <button
                  type="button"
                  onClick={() => setMeOpen((v) => !v)}
                  aria-haspopup="menu"
                  aria-expanded={meOpen}
                  aria-label={t("Account menu", "የመለያ ምናሌ")}
                  className={cn("pk-chip", meOpen && "pk-chip--on")}
                >
                  <span className="fo-chip__wrap">
                    <span className="pk-chip__avatar">
                      {avatarUrl ? (
                        // eslint-disable-next-line @next/next/no-img-element
                        <img src={avatarUrl} alt="" />
                      ) : (
                        initials(displayName) || "?"
                      )}
                    </span>
                    <span aria-hidden className="fo-chip__presence" />
                  </span>
                  <ChevronDown
                    className={cn(
                      "h-[13px] w-[13px] text-[var(--pk-faint)] transition-transform duration-200",
                      meOpen && "rotate-180",
                    )}
                  />
                </button>

                {meOpen && (
                  <div
                    className="pk-me__menu"
                    role="menu"
                    aria-label={t("Account menu", "የመለያ ምናሌ")}
                  >
                    <div className="pk-me__head">
                      <span className="pk-me__avatar">
                        {avatarUrl ? (
                          // eslint-disable-next-line @next/next/no-img-element
                          <img src={avatarUrl} alt="" />
                        ) : (
                          initials(displayName) || "?"
                        )}
                      </span>
                      <div className="min-w-0">
                        <p className="pk-me__name">{displayName}</p>
                        <p className="pk-me__sub">{roleLine}</p>
                      </div>
                    </div>
                    <Link
                      href={PROFILE_HREF}
                      role="menuitem"
                      className="pk-me__view"
                      onClick={() => setMeOpen(false)}
                    >
                      {t("View profile", "መገለጫ ይመልከቱ")}
                    </Link>

                    <p className="pk-me__sect">{t("Kuas Meda", "ኳስ ሜዳ")}</p>
                    {!locked && (
                      <Link
                        href={ABOUT_HREF}
                        role="menuitem"
                        className="pk-me__item"
                        onClick={() => setMeOpen(false)}
                      >
                        <Globe />
                        {t("About", "ስለ እኛ")}
                      </Link>
                    )}
                    <Link
                      href={SUPPORT_HREF}
                      role="menuitem"
                      className="pk-me__item"
                      onClick={() => setMeOpen(false)}
                    >
                      <LifeBuoy />
                      {t("Support", "ድጋፍ")}
                    </Link>
                  </div>
                )}
              </div>
              {!locked && (
                <Button
                  asChild
                  variant="ghost"
                  size="icon"
                  className="h-9 w-9 text-[var(--pk-muted)] lg:hidden"
                  aria-label={t("Reach the admin", "አስተዳዳሪ ያግኙ")}
                >
                  <Link href={REACH_ADMIN_HREF}>
                    <ShieldAlert />
                  </Link>
                </Button>
              )}
              <LogoutButton
                variant="ghost"
                size="icon"
                className="h-9 w-9 text-[var(--pk-muted)] lg:hidden"
                aria-label={t("Log out", "ይውጡ")}
              >
                <LogOut />
              </LogoutButton>
            </div>
          </div>

          <div className="admin-canvas mx-auto w-full max-w-[1400px] flex-1 px-3 pb-10 pt-2 sm:px-6 lg:pb-12 lg:pt-6">
            {children}
          </div>
        </main>
      </div>

      <ConsoleFooter href="/dashboard/operator" />

      {/* Mobile bottom tab bar */}
      <nav
        aria-label={t("Operator sections", "የአንቀሳቃሽ ክፍሎች")}
        className="fixed inset-x-0 bottom-0 z-40 flex gap-0.5 border-t border-border bg-card px-1 pb-[calc(0.4rem+env(safe-area-inset-bottom))] pt-1.5 lg:hidden"
      >
        {nav.map((item) => {
          const active = item.href === activeHref;
          const Icon = item.icon;
          const count = badgeFor(item.href);
          return (
            <Link
              key={item.href}
              href={item.href}
              aria-current={active ? "page" : undefined}
              className={cn(
                "flex min-h-12 min-w-0 flex-1 flex-col items-center justify-center gap-0.5 rounded-xl px-0.5 py-1 text-[0.58rem] font-semibold transition-colors",
                active
                  ? "bg-[rgba(34,197,94,0.12)] text-pitch-dark dark:bg-[rgba(34,197,94,0.16)] dark:text-[#4ade80]"
                  : "text-muted-foreground hover:text-foreground",
              )}
            >
              <span className="relative inline-flex">
                <Icon className="h-5 w-5" />
                {count > 0 && (
                  <span className="absolute -right-2 -top-1 grid h-4 min-w-4 place-items-center rounded-full bg-amber-500 px-1 text-[0.55rem] font-bold text-white">
                    {count}
                  </span>
                )}
              </span>
              <span className="max-w-full truncate">
                {t(item.mobileLabel ?? item.label, item.mobileLabelAm ?? item.labelAm)}
              </span>
            </Link>
          );
        })}
      </nav>
    </div>
  );
}

/** The artboard's own glyph for "My fields": a pitch seen from above. */
function PitchGlyph() {
  return (
    <svg
      viewBox="0 0 24 24"
      width="25"
      height="25"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <rect x="2" y="5" width="20" height="14" rx="2" />
      <line x1="12" y1="5" x2="12" y2="19" />
      <circle cx="12" cy="12" r="2.6" />
    </svg>
  );
}

/* ---------------------------------------------------------------------------
 * The touchline scene, lifted from the Kuas Meda Operator artboard: plain
 * inline SVG driven by the fo-* CSS keyframes in globals.css. Transform and
 * opacity only, and everything stops under prefers-reduced-motion.
 * ------------------------------------------------------------------------ */

const bob = (dur: number) => ({
  animation: `fo-bob ${dur}s ease-in-out infinite alternate`,
});
const swing = (name: "fo-legA" | "fo-legB", origin: string, dur: number) => ({
  transformOrigin: origin,
  animation: `${name} ${dur}s ease-in-out infinite alternate`,
});

/** One tiny player, legs pumping. The far pitch runners are too small for arms. */
function Runner({
  skin,
  shirt,
  shorts,
  dur,
  arms = true,
}: {
  skin: string;
  shirt: string;
  shorts: string;
  dur: number;
  arms?: boolean;
}) {
  return (
    <g style={bob(dur)}>
      <circle cx="0" cy="-26.5" r="3.4" fill={skin} />
      <path d="M-4 -22.5 L4 -22.5 L3.2 -12.5 L-3.2 -12.5 Z" fill={shirt} />
      <rect x="-3.4" y="-12.5" width="6.8" height="4.5" rx="1" fill={shorts} />
      {arms && (
        <>
          <rect x="-4.6" y="-21.5" width="2" height="7.5" rx="1" fill={skin} style={swing("fo-legB", "-3.6px -21px", dur)} />
          <rect x="2.6" y="-21.5" width="2" height="7.5" rx="1" fill={skin} style={swing("fo-legA", "3.6px -21px", dur)} />
        </>
      )}
      <rect x="-2.6" y="-8.5" width="2.3" height="9" rx="1.1" fill={skin} style={swing("fo-legA", "-1.4px -8.5px", dur)} />
      <rect x="0.4" y="-8.5" width="2.3" height="9" rx="1.1" fill={skin} style={swing("fo-legB", "1.4px -8.5px", dur)} />
    </g>
  );
}

/** The coach at the desk: headphones on, typing, screens glowing. */
function DeskScene() {
  return (
    <svg viewBox="2 6 60 38" preserveAspectRatio="xMidYMin meet" className="fo-scene__desk">
      <ellipse cx="32" cy="42.2" rx="24" ry="1.8" fill="rgba(var(--fo-ink-rgb),.12)" />
      <g>
        <path d="M10 41.5 L20 41.5 M15 41.5 L15 36" stroke="#26364e" strokeWidth="1.4" strokeLinecap="round" />
        <circle cx="10.5" cy="41.6" r="1" fill="#26364e" />
        <circle cx="19.5" cy="41.6" r="1" fill="#26364e" />
        <path d="M9.5 34.6 Q9 36 10.5 36.1 L19.5 36.1 Q21 36 20.5 34.6 L20 33.2 L10 33.2 Z" fill="#1b2739" />
        <rect x="7.6" y="18" width="3" height="16.5" rx="1.5" fill="#1b2739" />
      </g>
      <g style={{ transformOrigin: "15px 34px", animation: "fo-chairRock 6s ease-in-out infinite" }}>
        <path d="M17 32.8 L25.5 33.5 Q27 33.7 26.8 35 L26.2 37 L25.6 40.5 Q25.4 41.6 24.3 41.4 Q23.3 41.2 23.4 40.1 L23.9 36.4 L17.5 35.6 Z" fill="#26364e" />
        <path d="M24.6 40.8 L27.4 40.8 Q28.4 40.8 28.2 42 L24.4 42 Z" fill="#0f1725" />
        <path d="M12.8 20.5 C 12.8 18.3 14.5 16.8 17 16.8 C 19.5 16.8 20.6 18.5 20.8 20.5 L 21.6 32.5 L 12.4 34 Z" fill="#526b52" />
        <path d="M15.5 17.4 L17.6 20 L19.6 17.6 L17.3 16.6 Z" fill="#4ade80" opacity=".85" />
        <g style={{ transformOrigin: "19px 21px", animation: "fo-typeA .17s ease-in-out infinite alternate" }}>
          <path d="M19.5 20.2 L26 24.8 Q27.2 25.6 28.2 25.8 L31.5 26.3 L31.2 27.9 L27 27.4 Q25.6 27.2 24.4 26.3 L18.2 22 Z" fill="#455e45" />
          <circle cx="31.8" cy="27" r="1.5" fill="#d6a77a" />
        </g>
        <g style={{ transformOrigin: "17.5px 22px", animation: "fo-typeB .21s ease-in-out infinite alternate" }}>
          <path d="M16.8 21.4 L23.5 26.6 Q24.6 27.4 25.6 27.6 L28 28 L27.7 29.5 L24.2 29 Q22.8 28.8 21.7 27.9 L15.6 23 Z" fill="#5d785d" />
          <circle cx="28.3" cy="28.8" r="1.5" fill="#d6a77a" />
        </g>
        <g style={{ transformOrigin: "17px 14px", animation: "fo-head 5s ease-in-out infinite" }}>
          <circle cx="17.5" cy="12.5" r="4.4" fill="#d6a77a" />
          <path d="M13.2 11.8 A 4.4 4.4 0 0 1 21.8 11.8 L 21.4 9.4 A 4.6 4.6 0 0 0 13.6 9.4 Z" fill="#1f2937" />
          <path d="M12.9 12 A 4.7 4.7 0 0 1 22.1 12" fill="none" stroke="#0b1017" strokeWidth="1.3" strokeLinecap="round" />
          <rect x="12.1" y="11" width="2.4" height="3.6" rx="1.1" fill="#0b1017" />
        </g>
      </g>
      <g>
        <rect x="27" y="29.5" width="33" height="2" rx=".8" fill="#26364e" />
        <rect x="29" y="31.5" width="2.2" height="10.5" fill="#1b2739" />
        <rect x="55.5" y="31.5" width="2.2" height="10.5" fill="#1b2739" />
        <rect x="30.5" y="28.3" width="9" height="1.2" rx=".6" fill="#1b2739" />
        <path d="M42.5 28.2 L44 24.5 L44.9 24.5 L46.4 28.2 Z" fill="#1b2739" />
        <rect x="40" y="14.5" width="9" height="11.5" rx="1" fill="#0f1725" stroke="#26364e" strokeWidth=".6" />
        <rect
          x="41.2"
          y="15.7"
          width="6.6"
          height="9.1"
          rx=".5"
          fill="rgba(74,222,128,.35)"
          style={{ animation: "fo-flicker 3.5s ease-in-out infinite" }}
        />
        <path d="M42 18 L46.5 18 M42 20 L45.5 20 M42 22 L46 22" stroke="rgba(11,16,23,.55)" strokeWidth=".7" strokeLinecap="round" />
        <rect x="51.5" y="17" width="7.5" height="9.5" rx="1" fill="#0f1725" stroke="#26364e" strokeWidth=".6" transform="rotate(4 55 21)" />
        <path d="M34 26.2 L36.6 26.2 L36.3 28.3 L34.3 28.3 Z" fill="#e8ede9" />
        <path d="M36.7 26.7 Q38 26.9 37.6 27.9 L36.5 27.9" fill="none" stroke="#e8ede9" strokeWidth=".5" />
      </g>
    </svg>
  );
}

/** Five perspective pitches with runners crossing, and the big coach in front. */
function PitchScene() {
  return (
    <svg viewBox="0 0 100 400" preserveAspectRatio="xMidYMax meet" className="fo-scene__pitches">
      <defs>
        <clipPath id="fo-pitch-1"><path d="M14 152 L86 152 L98 258 L2 258 Z" /></clipPath>
        <clipPath id="fo-pitch-2"><path d="M10 92 L44 92 L48 124 L4 124 Z" /></clipPath>
        <clipPath id="fo-pitch-3"><path d="M58 96 L90 96 L96 124 L52 124 Z" /></clipPath>
        <clipPath id="fo-pitch-4"><path d="M14 52 L40 52 L43 70 L11 70 Z" /></clipPath>
        <clipPath id="fo-pitch-5"><path d="M62 56 L86 56 L89 72 L59 72 Z" /></clipPath>
      </defs>

      <g>
        <path d="M14 52 L40 52 L43 70 L11 70 Z" fill="rgba(34,197,94,.08)" stroke="rgba(var(--fo-ink-rgb),.5)" strokeWidth=".6" />
        <line x1="27" y1="52" x2="27" y2="70" stroke="rgba(var(--fo-ink-rgb),.35)" strokeWidth=".6" />
        <ellipse cx="27" cy="61" rx="5" ry="2.5" fill="none" stroke="rgba(var(--fo-ink-rgb),.35)" strokeWidth=".6" />
      </g>
      <g>
        <path d="M62 56 L86 56 L89 72 L59 72 Z" fill="rgba(34,197,94,.08)" stroke="rgba(var(--fo-ink-rgb),.5)" strokeWidth=".6" />
        <line x1="74" y1="56" x2="74" y2="72" stroke="rgba(var(--fo-ink-rgb),.35)" strokeWidth=".6" />
        <ellipse cx="74" cy="64" rx="4.5" ry="2.2" fill="none" stroke="rgba(var(--fo-ink-rgb),.35)" strokeWidth=".6" />
      </g>
      <g>
        <path d="M10 92 L44 92 L48 124 L4 124 Z" fill="rgba(34,197,94,.12)" stroke="rgba(var(--fo-ink-rgb),.5)" strokeWidth=".7" />
        <line x1="26" y1="92" x2="26" y2="124" stroke="rgba(var(--fo-ink-rgb),.35)" strokeWidth=".7" />
        <ellipse cx="26" cy="108" rx="7" ry="3.5" fill="none" stroke="rgba(var(--fo-ink-rgb),.35)" strokeWidth=".7" />
      </g>
      <g>
        <path d="M58 96 L90 96 L96 124 L52 124 Z" fill="rgba(34,197,94,.12)" stroke="rgba(var(--fo-ink-rgb),.5)" strokeWidth=".7" />
        <line x1="74" y1="96" x2="74" y2="124" stroke="rgba(var(--fo-ink-rgb),.35)" strokeWidth=".7" />
        <ellipse cx="74" cy="110" rx="6.5" ry="3.2" fill="none" stroke="rgba(var(--fo-ink-rgb),.35)" strokeWidth=".7" />
      </g>
      <g>
        <path d="M14 152 L86 152 L98 258 L2 258 Z" fill="rgba(34,197,94,.16)" stroke="rgba(var(--fo-ink-rgb),.5)" strokeWidth="1" />
        <line x1="50" y1="152" x2="50" y2="258" stroke="rgba(var(--fo-ink-rgb),.35)" strokeWidth="1" />
        <ellipse cx="50" cy="204" rx="15" ry="9" fill="none" stroke="rgba(var(--fo-ink-rgb),.35)" strokeWidth="1" />
      </g>

      <g clipPath="url(#fo-pitch-4)">
        <g style={{ animation: "fo-runA 5.5s linear -1s infinite" }}>
          <g transform="translate(0,68) scale(0.17)">
            <Runner skin="#d6a77a" shirt="#38bdf8" shorts="#fff" dur={0.3} arms={false} />
          </g>
        </g>
      </g>
      <g clipPath="url(#fo-pitch-5)">
        <g style={{ animation: "fo-runC 6s linear -3s infinite" }}>
          <g transform="translate(0,70) scale(0.17)">
            <Runner skin="#8a5a3b" shirt="#ef4444" shorts="#fff" dur={0.3} arms={false} />
          </g>
        </g>
      </g>
      <g clipPath="url(#fo-pitch-2)">
        <g style={{ animation: "fo-runD 7s linear -6s infinite" }}>
          <g transform="translate(0,121) scale(0.3)">
            <Runner skin="#d6a77a" shirt="#ef4444" shorts="#fff" dur={0.36} />
          </g>
        </g>
      </g>
      <g clipPath="url(#fo-pitch-3)">
        <g style={{ animation: "fo-runC 6.5s linear -4s infinite" }}>
          <g transform="translate(0,121) scale(0.3)">
            <Runner skin="#c98d5f" shirt="#f59e0b" shorts="#1f2937" dur={0.34} />
          </g>
        </g>
      </g>
      <g clipPath="url(#fo-pitch-1)">
        <g style={{ animation: "fo-runB 7s linear 0s infinite" }}>
          <g transform="translate(0,252) scale(0.55)">
            <Runner skin="#8a5a3b" shirt="#16a34a" shorts="#fff" dur={0.34} />
          </g>
        </g>
        <g style={{ animation: "fo-runB 7s linear 0s infinite" }}>
          <g transform="translate(0,252) scale(0.55)">
            <g
              style={{
                transformBox: "fill-box",
                transformOrigin: "center",
                animation: "fo-ballSpin .55s linear infinite",
              }}
            >
              <circle cx="7" cy="-2.4" r="2.6" fill="none" stroke="rgba(var(--fo-ink-rgb),.6)" strokeWidth="1.1" />
              <line x1="4.4" y1="-2.4" x2="9.6" y2="-2.4" stroke="rgba(var(--fo-ink-rgb),.45)" strokeWidth=".9" />
              <line x1="7" y1="-5" x2="7" y2=".2" stroke="rgba(var(--fo-ink-rgb),.45)" strokeWidth=".9" />
            </g>
          </g>
        </g>
        <g style={{ animation: "fo-runA 5.5s linear -5s infinite" }}>
          <g transform="translate(0,236) scale(0.45)">
            <Runner skin="#d6a77a" shirt="#38bdf8" shorts="#1f2937" dur={0.32} />
          </g>
        </g>
        <g style={{ animation: "fo-runD 7s linear -9s infinite" }}>
          <g transform="translate(0,200) scale(0.36)">
            <Runner skin="#c98d5f" shirt="#fff" shorts="#0b1017" dur={0.36} />
          </g>
        </g>
      </g>

      <g transform="translate(-188,36.5) scale(2.3)">
        <ellipse cx="100" cy="154" rx="13" ry="2.5" fill="rgba(var(--fo-ink-rgb),.15)" />
        <g>
          <g style={{ transformOrigin: "93.5px 118px", animation: "fo-armL 5s cubic-bezier(.45,.05,.35,1) infinite" }}>
            <rect x="91" y="116" width="4.2" height="17" rx="2.1" fill="#334155" />
            <circle cx="93.1" cy="134" r="2" fill="#d6a77a" />
          </g>
          <g style={{ transformOrigin: "106.5px 118px", animation: "fo-armR 5s cubic-bezier(.45,.05,.35,1) infinite" }}>
            <rect x="104.8" y="116" width="4.2" height="17" rx="2.1" fill="#334155" />
            <circle cx="106.9" cy="134" r="2" fill="#d6a77a" />
          </g>
          <path d="M100 112 C 94.5 112 92.5 116 92.2 120 L 91 143 C 91 144.5 92 145.5 93.5 145.5 L 106.5 145.5 C 108 145.5 109 144.5 109 143 L 107.8 120 C 107.5 116 105.5 112 100 112 Z" fill="#334155" />
          <path d="M96.5 113.5 L100 118 L103.5 113.5 L100 112 Z" fill="#4ade80" />
          <rect x="93.8" y="145" width="4.6" height="9" rx="1.8" fill="#1f2937" />
          <rect x="101.6" y="145" width="4.6" height="9" rx="1.8" fill="#1f2937" />
          <rect x="92.8" y="153" width="6" height="2.6" rx="1.3" fill="#0b1017" />
          <rect x="101.2" y="153" width="6" height="2.6" rx="1.3" fill="#0b1017" />
          <g style={{ transformOrigin: "100px 108px", animation: "fo-head 5s ease-in-out infinite" }}>
            <circle cx="100" cy="105" r="6" fill="#d6a77a" />
            <path d="M94.2 103.5 A 6 6 0 0 1 105.8 103.5 L 105 100.5 A 6 6 0 0 0 95 100.5 Z" fill="#1f2937" />
          </g>
        </g>
      </g>
    </svg>
  );
}
