"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { LogOut, Moon, Sun, UserRound } from "lucide-react";
import { LogoMark } from "@/components/logo";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { LogoutButton } from "@/components/logout-button";
import { adminNav } from "@/lib/nav";
import { useT, useLanguage } from "@/lib/i18n";
import { useTheme } from "@/components/theme-provider";
import { useSession } from "@/lib/auth";
import { cn } from "@/lib/utils";

/**
 * Admin console chrome.
 *
 * Desktop (lg+): a 76px icon rail pinned to the left edge. Hovering it (or
 * tabbing into it) slides it open to 264px over the canvas — the content
 * underneath never reflows, because the rail's contents are always laid out
 * at full width and the rail simply clips them.
 *
 * Mobile (<lg): the rail hides and the console gets its own app chrome — a
 * sticky top bar (logo · language · theme · profile · log out) and a fixed
 * bottom tab bar with the five console sections. The public SiteHeader is
 * hidden on admin routes entirely.
 */
export function AdminShell({
  fieldsBadge = 0,
  children,
}: {
  /** Unassigned-field count shown as a warning pill next to "Fields". */
  fieldsBadge?: number;
  children: React.ReactNode;
}) {
  const pathname = usePathname();
  const t = useT();
  const { lang, toggle: toggleLang } = useLanguage();
  const { toggle: toggleTheme } = useTheme();
  const { user } = useSession();
  const name = user?.full_name?.trim() || "Admin";

  // Exactly one link lights up: the LONGEST href that owns the current path
  // (same rule as SiteHeader, so Overview doesn't stay lit on subpages).
  const activeHref = adminNav.reduce<string | null>((best, item) => {
    const owns = pathname === item.href || pathname.startsWith(`${item.href}/`);
    if (!owns) return best;
    return best && best.length >= item.href.length ? best : item.href;
  }, null);

  // The bottom bar holds the five console sections; Profile lives in the
  // top app bar instead (six tabs don't fit a phone).
  const bottomNav = adminNav.filter((item) => item.href !== "/profile");

  return (
    <div className="flex min-h-screen items-stretch">
      {/* Spacer keeps the canvas clear of the fixed rail without reflowing
          when it expands. */}
      <aside className="hidden w-[76px] shrink-0 lg:block">
        <div className="admin-rail__panel">
          <div className="admin-rail__inner">
            {/* Brand */}
            <Link
              href="/dashboard/admin"
              aria-label="Kuas Meda"
              translate="no"
              className="notranslate flex shrink-0 items-center gap-3 px-3 py-1"
            >
              <LogoMark className="h-7 w-7 shrink-0" idPrefix="admin-rail" />
              <span className="admin-rail__label flex flex-col leading-none">
                <span className="text-[1.05rem] font-extrabold tracking-tight">
                  Kuas<span className="text-pitch">Meda</span>
                </span>
                <span className="font-ethiopic text-[0.72rem] font-medium tracking-wide text-muted-foreground">
                  ኳስ ሜዳ
                </span>
              </span>
            </Link>

            {/* Who's signed in */}
            <div className="flex shrink-0 items-center gap-3 px-1.5 py-1">
              <span className="grid h-10 w-10 shrink-0 place-items-center rounded-full bg-gradient-to-br from-[#3BBE74] to-[#149049] text-base font-bold text-white shadow-[0_10px_22px_-12px_rgba(22,163,74,0.7)]">
                {name.charAt(0).toUpperCase()}
              </span>
              <span className="admin-rail__label flex min-w-0 flex-col leading-tight">
                <span className="truncate text-[0.88rem] font-bold tracking-tight">
                  {name}
                </span>
                <span className="text-[0.72rem] text-muted-foreground">
                  {t("Admin · Addis Ababa", "አስተዳዳሪ · አዲስ አበባ")}
                </span>
              </span>
            </div>

            {/* Console navigation */}
            <nav className="flex shrink-0 flex-col gap-1">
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
                      {showBadge && (
                        <span className="admin-rail__dot absolute -right-1.5 -top-1 grid h-4 min-w-4 place-items-center rounded-full bg-amber-500 px-1 text-[0.55rem] font-bold text-white">
                          {fieldsBadge}
                        </span>
                      )}
                    </span>
                    <span className="admin-rail__label truncate">
                      {t(item.label, item.labelAm)}
                    </span>
                    {showBadge && (
                      <Badge
                        variant="warning"
                        className="admin-rail__label ml-auto shrink-0"
                      >
                        {fieldsBadge}
                      </Badge>
                    )}
                  </Link>
                );
              })}
            </nav>

            <div className="flex-1" />

            {/* Brand card: only meaningful once the rail is open. */}
            <div className="admin-brand-card admin-rail__wide shrink-0 p-4">
              <p className="admin-brand-card__title relative z-[1] text-[0.9rem] font-bold leading-[1.35]">
                {t("Every pitch, booked fairly.", "እያንዳንዱ ሜዳ፣ በፍትሃዊነት ይያዛል።")}
              </p>
              <p className="admin-brand-card__sub relative z-[1] mt-1 text-xs">
                {t("Kuas Meda admin console", "የኳስ ሜዳ አስተዳዳሪ ኮንሶል")}
              </p>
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
        {/* Mobile app bar */}
        <div className="sticky top-0 z-40 flex items-center gap-1.5 border-b border-border bg-card px-3 py-2 sm:gap-2 sm:px-4 lg:hidden">
          <Link
            href="/dashboard/admin"
            aria-label="Kuas Meda"
            translate="no"
            className="notranslate flex min-w-0 items-center gap-2"
          >
            <LogoMark className="h-7 w-7 shrink-0" idPrefix="admin-appbar" />
            <span className="hidden truncate text-[0.95rem] font-extrabold tracking-tight min-[400px]:inline">
              Kuas<span className="text-pitch">Meda</span>
            </span>
          </Link>
          <div className="ml-auto flex shrink-0 items-center gap-1.5">
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={toggleLang}
              translate="no"
              className="notranslate h-9 gap-1 px-2 text-[0.72rem]"
              aria-label={lang === "am" ? "Switch to English" : "ወደ አማርኛ ቀይር"}
            >
              <span
                className={cn(
                  "font-bold",
                  lang === "en" ? "text-pitch" : "text-muted-foreground",
                )}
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
            <Button
              asChild
              variant="outline"
              size="icon"
              className="h-9 w-9"
              aria-label={t("Profile", "መገለጫ")}
            >
              <Link href="/profile">
                <UserRound />
              </Link>
            </Button>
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
          {children}
        </div>
      </main>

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
