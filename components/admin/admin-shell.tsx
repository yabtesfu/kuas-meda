"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { History, Info, LogOut, Moon, Settings, Sun } from "lucide-react";
import { LogoMark } from "@/components/logo";
import { Badge } from "@/components/ui/badge";
import { LogoutButton } from "@/components/logout-button";
import { NotificationBell } from "@/components/admin/notification-bell";
import { ConsoleFooter, CONTACT_EMAIL } from "@/components/console-footer";
import { ConsoleMenu } from "@/components/console-menu";
import { adminNav } from "@/lib/nav";
import { useT, useLanguage } from "@/lib/i18n";
import { useTheme } from "@/components/theme-provider";
import { useSession } from "@/lib/auth";
import { cn } from "@/lib/utils";
import type { AdminNotification } from "@/lib/data/notifications";

const PROFILE_HREF = "/dashboard/admin/profile";
const ACTIVITY_HREF = "/dashboard/admin/activity";
// About renders inside the console, so the rail stays on the way there and
// back.
const ABOUT_HREF = "/dashboard/admin/about";

/**
 * Admin console chrome, on the same kit as the player console (the pk classes
 * in globals.css).
 *
 * Desktop (lg+): the logo sits on the canvas above a floating rounded rail,
 * as tall as the window, that stays in view while the page scrolls. The rail
 * shows icons at 78px and opens to 248px on hover or keyboard focus, over the
 * page, so nothing underneath reflows. Its contents are always laid out at the open width and opening
 * moves only transforms and opacity, so it runs on the compositor. Open, it
 * shows the labels, the pitch card, and the contact address.
 *
 * The controls sit bare at the top right of every admin screen: notifications,
 * language, theme, then the avatar chip that opens the account menu. Below lg
 * the rail hides, the logo joins that row, and a fixed bottom tab bar holds
 * the five sections. The footer band closes every screen.
 */
export function AdminShell({
  fieldsBadge = 0,
  notifications = [],
  children,
}: {
  /** Count of unassigned fields, shown as a warning pill next to "Fields". */
  fieldsBadge?: number;
  /** Open support requests, operator approvals and disputes, for the bell. */
  notifications?: AdminNotification[];
  children: React.ReactNode;
}) {
  const pathname = usePathname();
  const t = useT();
  const { lang, toggle: toggleLang } = useLanguage();
  const { toggle: toggleTheme } = useTheme();
  const { user } = useSession();
  const name = user?.full_name?.trim() || "Admin";

  const owns = (href: string) =>
    pathname === href || pathname.startsWith(`${href}/`);
  const onAbout = owns(ABOUT_HREF);

  // Exactly one link lights up: the LONGEST href that owns the current path
  // (same rule as SiteHeader, so Dashboard doesn't stay lit on subpages). On
  // About the door is lit and no section is.
  const activeHref = onAbout
    ? null
    : adminNav.reduce<string | null>((best, item) => {
        if (!owns(item.href)) return best;
        return best && best.length >= item.href.length ? best : item.href;
      }, null);

  // The bottom bar holds the five console sections; Profile and the Activity
  // log are in the avatar menu in the top row instead (more tabs don't fit a phone).
  const bottomNav = adminNav.filter(
    (item) => item.href !== PROFILE_HREF && item.href !== ACTIVITY_HREF,
  );

  return (
    <div className="pk">
      <div className="pk-row">
        <div className="ad-sidewrap hidden lg:block">
          <div className="ad-rail">
            <Link
              href="/dashboard/admin"
              aria-label="Kuas Meda"
              translate="no"
              className="ad-brand notranslate"
            >
              <LogoMark className="h-[30px] w-[30px] shrink-0" idPrefix="admin-rail" />
              <span className="ad-brand__word">
                <span className="text-[1.05rem] font-extrabold tracking-tight">
                  Kuas<span className="text-[var(--pk-green)]">Meda</span>
                </span>
                <span className="text-[0.62rem] font-bold uppercase tracking-[0.14em] text-[var(--pk-faint)]">
                  {t("Admin console", "አስተዳዳሪ ኮንሶል")}
                </span>
              </span>
            </Link>

            <aside className="ad-side">
              <span className="ad-frame ad-frame--mid" aria-hidden />
              <span className="ad-frame ad-frame--end" aria-hidden />
              <div className="ad-clip">
                <div className="ad-side__inner">
                  <nav className="pk-nav">
                    {adminNav.map((item) => {
                      const active = item.href === activeHref;
                      const Icon = item.icon;
                      const showBadge =
                        item.href === "/dashboard/admin/fields" && fieldsBadge > 0;
                      return (
                        <Link
                          key={item.href}
                          href={item.href}
                          aria-current={active ? "page" : undefined}
                          className={cn("pk-nav__link", active && "is-active")}
                        >
                          <span className="pk-nav__icon relative">
                            <Icon className="h-5 w-5" />
                            {/* Resting, the count rides the icon; open, the pill
                                takes over. Only the pill is read out. */}
                            {showBadge && (
                              <span
                                aria-hidden
                                className="ad-dot absolute -right-[7px] -top-[5px] grid h-4 min-w-4 place-items-center rounded-full bg-amber-500 px-[3px] text-[0.55rem] font-bold text-white"
                              >
                                {fieldsBadge}
                              </span>
                            )}
                          </span>
                          <span className="pk-nav__label">{t(item.label, item.labelAm)}</span>
                          {showBadge && (
                            <Badge variant="warning" className="ml-auto">
                              {fieldsBadge}
                            </Badge>
                          )}
                        </Link>
                      );
                    })}
                  </nav>

                  <div className="ad-pitch">
                    <div className="ad-pitch__card">
                      {/* The circle and the ball are HTML, not SVG, so their
                          animations run on the compositor. */}
                      <div className="ad-pitch__field" aria-hidden>
                        <div className="ad-pitch__draw">
                          <svg viewBox="0 0 200 260" className="ad-pitch__lines">
                            <g fill="none" stroke="currentColor" strokeWidth="1.2">
                              <rect x="20" y="14" width="160" height="232" rx="6" />
                              <line x1="20" y1="130" x2="180" y2="130" />
                              <rect x="60" y="14" width="80" height="34" />
                              <rect x="60" y="212" width="80" height="34" />
                            </g>
                          </svg>
                          <span className="ad-pitch__centre" />
                          <span className="ad-pitch__orbit">
                            <span className="ad-pitch__ball" />
                          </span>
                        </div>
                      </div>
                      <div className="ad-pitch__caption">
                        <p className="text-[0.8rem] font-bold leading-[1.35] text-[var(--pk-muted)]">
                          {t("Every pitch, booked fairly.", "እያንዳንዱ ሜዳ፣ በፍትሃዊነት ይያዛል።")}
                        </p>
                        <p className="mt-1 text-[0.66rem] text-[var(--pk-dim)]">
                          {t("Kuas Meda admin console", "የኳስ ሜዳ አስተዳዳሪ ኮንሶል")}
                        </p>
                      </div>
                    </div>
                  </div>

                  <div className="pk-side__foot">
                    <Link
                      href={ABOUT_HREF}
                      aria-current={onAbout ? "page" : undefined}
                      className={cn("pk-nav__link", onAbout && "is-active")}
                    >
                      <span className="pk-nav__icon">
                        <Info className="h-5 w-5" />
                      </span>
                      <span className="pk-nav__label">{t("About us", "ስለ እኛ")}</span>
                    </Link>
                    <LogoutButton variant="ghost" className="pk-nav__link pk-nav__link--out">
                      <span className="pk-nav__icon">
                        <LogOut className="h-5 w-5" />
                      </span>
                      <span className="pk-nav__label">{t("Log out", "ይውጡ")}</span>
                    </LogoutButton>
                    <p className="pk-side__mail">{CONTACT_EMAIL}</p>
                  </div>
                </div>
              </div>
            </aside>
          </div>
        </div>

        <main className="pk-body">
          {/* No bar behind these: they sit straight on the canvas. Below lg the
              logo and log out join the row, since the rail is hidden. */}
          <div className="ad-controls flex items-center gap-2 px-3 py-3 sm:px-6">
            <Link
              href="/dashboard/admin"
              aria-label="Kuas Meda"
              translate="no"
              className="notranslate flex min-w-0 items-center gap-2 lg:hidden"
            >
              <LogoMark className="h-7 w-7 shrink-0" idPrefix="admin-appbar" />
              <span className="hidden truncate text-[0.95rem] font-extrabold tracking-tight sm:inline">
                Kuas<span className="text-[var(--pk-green)]">Meda</span>
              </span>
            </Link>

            <div className="pk-header__end">
              <NotificationBell
                notifications={notifications}
                variant="ghost"
                dot
                className="h-9 w-9 text-[var(--pk-muted)] hover:bg-transparent hover:text-[var(--pk-green)] sm:h-[38px] sm:w-[38px]"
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
              <ConsoleMenu
                chipClassName="pk-chip--hello"
                active={pathname.startsWith(PROFILE_HREF)}
                chip={
                  <>
                    <span className="pk-chip__avatar">{name.charAt(0).toUpperCase()}</span>
                    <span className="pk-chip__name">{name}</span>
                  </>
                }
                avatar={name.charAt(0).toUpperCase()}
                name={name}
                roleLine={t("Admin", "አስተዳዳሪ")}
                viewHref={PROFILE_HREF}
                items={[
                  { href: ACTIVITY_HREF, icon: History, label: t("Activity log", "የእንቅስቃሴ መዝገብ"), phoneOnly: true },
                  { href: `${PROFILE_HREF}?edit=1`, icon: Settings, label: t("Settings", "ቅንብሮች") },
                ]}
              />
            </div>
          </div>

          <div className="admin-canvas mx-auto w-full max-w-[1400px] flex-1 px-3 pb-10 pt-2 sm:px-6 lg:pb-12 lg:pt-6">
            {children}
          </div>
        </main>
      </div>

      <ConsoleFooter href="/dashboard/admin" />

      {/* Mobile bottom tab bar */}
      <nav
        aria-label={t("Admin sections", "የአስተዳዳሪ ክፍሎች")}
        className="fixed inset-x-0 bottom-0 z-40 flex gap-0.5 border-t border-border bg-card px-1 pb-[calc(0.4rem+env(safe-area-inset-bottom))] pt-1.5 lg:hidden"
      >
        {bottomNav.map((item) => {
          const active = item.href === activeHref;
          const Icon = item.icon;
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
                {item.href === "/dashboard/admin/fields" && fieldsBadge > 0 && (
                  <span className="absolute -right-2 -top-1 grid h-4 min-w-4 place-items-center rounded-full bg-amber-500 px-1 text-[0.55rem] font-bold text-white">
                    {fieldsBadge}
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
