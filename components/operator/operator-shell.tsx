"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Globe, LifeBuoy, LogOut, Moon, ShieldAlert, Sun } from "lucide-react";
import { LogoMark } from "@/components/logo";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { LogoutButton } from "@/components/logout-button";
import { NotificationBell } from "@/components/admin/notification-bell";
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
const SUPPORT_HREF = "/dashboard/operator/support";
const REACH_ADMIN_HREF = "/dashboard/operator/reach-admin";

/**
 * Field operator console chrome. The same shell language as the admin
 * console (components/admin/admin-shell.tsx), so the two role surfaces read
 * as one product:
 *
 * Desktop (lg+): a 76px icon rail pinned to the left edge that slides open
 * to 264px on hover or focus. Its contents are always laid out at the open
 * width and simply clipped, so nothing underneath reflows and no icon moves.
 * The rail carries the console sections, then About, Support, and the
 * "Reach the admin" door, then Log out.
 *
 * The three console wide controls, language, theme, and notifications, are
 * reachable from any operator screen. On desktop they sit loose at the top
 * right of the canvas with nothing behind them. Below lg, where the rail is
 * gone, a compact app bar holds them together with the logo, the reach the
 * admin door, and log out, and a fixed bottom tab bar holds the five console
 * sections. The public SiteHeader and SiteFooter are hidden on operator
 * routes entirely.
 *
 * About, Support, and Reach the admin all render INSIDE this shell (they
 * live under /dashboard/operator), so the chrome never changes on the way
 * there and back.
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

  const displayName = name?.trim() || t("Field operator", "የሜዳ አንቀሳቃሽ");
  const roleLine = subCity
    ? t(`Field operator · ${subCity}`, `የሜዳ አንቀሳቃሽ · ${subCity}`)
    : t("Field operator", "የሜዳ አንቀሳቃሽ");

  const nav = locked
    ? operatorNav.filter(
        (item) => item.href === "/dashboard/operator" || item.href === "/profile",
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

  const avatar = (size: string, text: string) =>
    avatarUrl ? (
      // eslint-disable-next-line @next/next/no-img-element
      <img
        src={avatarUrl}
        alt=""
        className={cn(size, "shrink-0 rounded-full object-cover")}
      />
    ) : (
      <span
        className={cn(
          size,
          "grid shrink-0 place-items-center rounded-full bg-gradient-to-br from-[#3BBE74] to-[#149049] font-bold text-white shadow-[0_10px_22px_-12px_rgba(22,163,74,0.7)]",
          text,
        )}
      >
        {initials(displayName) || "?"}
      </span>
    );

  // The three console wide controls. Rendered once in the mobile app bar and
  // once loose on the desktop canvas; only one of the two is visible.
  const controls = (
    <>
      <Button
        type="button"
        variant="outline"
        size="sm"
        onClick={toggleLang}
        translate="no"
        className="notranslate h-9 gap-1 px-2 text-[0.72rem] sm:px-3 sm:text-xs"
        aria-label={lang === "am" ? "Switch to English" : "ወደ አማርኛ ቀይር"}
      >
        <span
          className={cn("font-bold", lang === "en" ? "text-pitch" : "text-muted-foreground")}
        >
          EN
        </span>
        <span className="text-muted-foreground/40">/</span>
        <span
          className={cn(
            "font-ethiopic font-bold",
            lang === "am" ? "text-pitch" : "text-muted-foreground",
          )}
        >
          አማ
        </span>
      </Button>
      <Button
        type="button"
        variant="outline"
        size="icon"
        onClick={toggleTheme}
        className="h-9 w-9"
        aria-label={t("Toggle light or dark theme", "ብርሃን ወይም ጨለማ ገጽታ ቀይር")}
      >
        <Sun className="hidden dark:block" />
        <Moon className="dark:hidden" />
      </Button>
      <NotificationBell
        notifications={locked ? [] : notifications}
        className="h-9 w-9"
        storageKey="km-operator-notifications-seen"
        emptyHint="Booking requests, new groups and the admin's rulings land here."
        emptyHintAm="የማስያዝ ጥያቄዎች፣ አዲስ ቡድኖች እና የአስተዳዳሪ ውሳኔዎች እዚህ ይደርሳሉ።"
      />
    </>
  );

  const doorClass = (active: boolean) =>
    cn(
      "admin-rail__pill flex h-10 items-center gap-3 overflow-hidden whitespace-nowrap rounded-full border px-4 text-[0.82rem] font-semibold transition-colors",
      active
        ? "border-pitch/40 bg-[rgba(34,197,94,0.12)] text-pitch-dark dark:bg-[rgba(34,197,94,0.16)] dark:text-[#4ade80]"
        : "border-border bg-card text-foreground hover:bg-muted",
    );

  return (
    <div className="flex min-h-screen items-stretch">
      {/* Spacer keeps the canvas clear of the fixed rail without reflowing
          when it expands. */}
      <aside className="hidden w-[76px] shrink-0 lg:block">
        <div className="admin-rail__panel">
          <div className="admin-rail__inner">
            {/* Brand */}
            <Link
              href="/dashboard/operator"
              aria-label="Kuas Meda"
              translate="no"
              className="notranslate flex shrink-0 items-center gap-3 px-3 py-1"
            >
              <LogoMark className="h-7 w-7 shrink-0" idPrefix="operator-rail" />
              <span className="admin-rail__label flex flex-col leading-none">
                <span className="text-[1.05rem] font-extrabold tracking-tight">
                  Kuas<span className="text-pitch">Meda</span>
                </span>
                <span className="font-ethiopic text-[0.72rem] font-medium tracking-wide text-muted-foreground">
                  ኳስ ሜዳ
                </span>
              </span>
            </Link>

            {/* Who is signed in: the whole row is the door to the profile. */}
            <Link
              href="/profile"
              aria-label={t("My profile", "የእኔ መገለጫ")}
              className="flex shrink-0 items-center gap-3 rounded-full px-1.5 py-1 transition-colors hover:bg-muted"
            >
              {avatar("h-10 w-10", "text-base")}
              <span className="admin-rail__label flex min-w-0 flex-col leading-tight">
                <span className="truncate text-[0.88rem] font-bold tracking-tight">
                  {displayName}
                </span>
                <span className="truncate text-[0.72rem] text-muted-foreground">
                  {roleLine}
                </span>
              </span>
            </Link>

            {/* Console navigation */}
            <nav className="flex shrink-0 flex-col gap-1">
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
                      "admin-rail__link relative flex h-11 items-center gap-3 rounded-full px-4 text-[0.88rem] font-semibold transition-colors",
                      active
                        ? "bg-[rgba(34,197,94,0.12)] text-pitch-dark shadow-[inset_0_0_0_1px_rgba(34,197,94,0.16)] dark:bg-[rgba(34,197,94,0.16)] dark:text-[#4ade80] dark:shadow-[inset_0_0_0_1px_rgba(34,197,94,0.22)]"
                        : "text-muted-foreground hover:bg-muted hover:text-foreground",
                    )}
                  >
                    <span className="relative inline-flex shrink-0">
                      <Icon className="admin-rail__icon h-5 w-5" />
                      {/* Collapsed, the count rides the icon; expanded, the
                          pill below takes over. */}
                      {count > 0 && (
                        <span className="admin-rail__dot absolute -right-1.5 -top-1 grid h-4 min-w-4 place-items-center rounded-full bg-amber-500 px-1 text-[0.55rem] font-bold text-white">
                          {count}
                        </span>
                      )}
                    </span>
                    <span className="admin-rail__label truncate">
                      {t(item.label, item.labelAm)}
                    </span>
                    {count > 0 && (
                      <Badge
                        variant="warning"
                        className="admin-rail__label ml-auto shrink-0"
                      >
                        {count}
                      </Badge>
                    )}
                  </Link>
                );
              })}
            </nav>

            <div className="flex-1" />

            {/* Doors out of the sections. Pills are 52px wide while the rail
                is collapsed (icon centred under the nav icons) and grow to
                the full width once it opens. */}
            <div className="flex shrink-0 flex-col gap-1.5">
              {!locked && (
                <Link
                  href={ABOUT_HREF}
                  aria-current={onDoor(ABOUT_HREF) ? "page" : undefined}
                  className={doorClass(onDoor(ABOUT_HREF))}
                >
                  <Globe className="h-5 w-5 shrink-0" />
                  <span className="admin-rail__label truncate">
                    {t("About", "ስለ እኛ")}
                  </span>
                </Link>
              )}
              <Link
                href={SUPPORT_HREF}
                aria-current={onDoor(SUPPORT_HREF) ? "page" : undefined}
                className={doorClass(onDoor(SUPPORT_HREF))}
              >
                <LifeBuoy className="h-5 w-5 shrink-0" />
                <span className="admin-rail__label truncate">
                  {t("Support", "ድጋፍ")}
                </span>
              </Link>
              {!locked && (
                <Link
                  href={REACH_ADMIN_HREF}
                  aria-current={onDoor(REACH_ADMIN_HREF) ? "page" : undefined}
                  className={cn(
                    "admin-rail__pill flex h-10 items-center gap-3 overflow-hidden whitespace-nowrap rounded-full bg-navy px-4 text-[0.82rem] font-semibold text-white transition-colors hover:bg-navy-800 hover:text-white",
                    onDoor(REACH_ADMIN_HREF)
                      ? "shadow-[inset_0_0_0_2px_rgba(34,197,94,0.75)]"
                      : "shadow-[inset_0_0_0_1px_rgba(34,197,94,0.35)]",
                  )}
                >
                  <ShieldAlert className="h-5 w-5 shrink-0" />
                  <span className="admin-rail__label truncate">
                    {t("Reach the admin", "አስተዳዳሪ ያግኙ")}
                  </span>
                </Link>
              )}
            </div>

            <LogoutButton
              variant="ghost"
              className="h-11 shrink-0 justify-start gap-3 rounded-full px-4 text-[0.88rem] text-muted-foreground hover:text-foreground [&_svg]:size-5"
            >
              <LogOut />
              <span className="admin-rail__label">{t("Log out", "ይውጡ")}</span>
            </LogoutButton>
          </div>
        </div>
      </aside>

      <main className="kx-canvas-light min-w-0 flex-1">
        {/* Below lg the rail is gone, so a compact app bar holds the logo,
            the three controls, reach the admin and log out. */}
        <div className="sticky top-0 z-40 flex items-center gap-1 border-b border-border bg-card px-3 py-2 sm:gap-2 sm:px-4 lg:hidden">
          <Link
            href="/dashboard/operator"
            aria-label="Kuas Meda"
            translate="no"
            className="notranslate flex min-w-0 items-center gap-2"
          >
            <LogoMark className="h-7 w-7 shrink-0" idPrefix="operator-appbar" />
            <span className="hidden truncate text-[0.95rem] font-extrabold tracking-tight min-[400px]:inline">
              Kuas<span className="text-pitch">Meda</span>
            </span>
          </Link>
          <div className="ml-auto flex shrink-0 items-center gap-1 sm:gap-1.5">
            {controls}
            {!locked && (
              <Button
                asChild
                variant="outline"
                size="icon"
                className="h-9 w-9"
                aria-label={t("Reach the admin", "አስተዳዳሪ ያግኙ")}
              >
                <Link href={REACH_ADMIN_HREF}>
                  <ShieldAlert />
                </Link>
              </Button>
            )}
            <LogoutButton
              variant="outline"
              size="icon"
              className="h-9 w-9"
              aria-label={t("Log out", "ይውጡ")}
            >
              <LogOut />
            </LogoutButton>
          </div>
        </div>

        <div className="admin-canvas mx-auto max-w-[1240px] px-3 pb-28 pt-5 sm:px-6 lg:px-8 lg:pb-12 lg:pt-6">
          {/* Desktop: language, theme and the bell sit loose on the canvas,
              top right, no bar, box or card behind them. Same spot on every
              operator screen, doors included. */}
          <div className="mb-6 hidden items-center justify-end gap-2 lg:flex">
            {controls}
          </div>
          {children}
        </div>
      </main>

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
