"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { LogOut, Moon, Sun, UserRound } from "lucide-react";
import { Logo } from "@/components/logo";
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
 * Desktop (lg+): a sticky full-height sidebar (logo, identity, nav, brand
 * card, log out) beside the mist-canvas work area.
 *
 * Mobile (<lg): the sidebar hides and the console gets its own app chrome — a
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
      <aside className="sticky top-0 hidden h-screen w-[264px] shrink-0 flex-col gap-4 overflow-y-auto border-r border-border bg-card px-4 py-5 lg:flex">
        {/* Brand lockup */}
        <div className="shrink-0 px-2 py-1">
          <Logo
            href="/dashboard/admin"
            markClassName="h-8 w-8"
            wordClassName="text-[1.05rem]"
            showAmharic
          />
        </div>

        {/* Who's signed in */}
        <div className="flex shrink-0 flex-col items-center gap-0.5 px-2 pb-1 pt-3 text-center">
          <span className="mb-2 grid h-[60px] w-[60px] place-items-center rounded-full bg-gradient-to-br from-[#3BBE74] to-[#149049] text-[1.4rem] font-bold text-white shadow-[0_10px_22px_-12px_rgba(22,163,74,0.7)]">
            {name.charAt(0).toUpperCase()}
          </span>
          <p className="w-full truncate text-[0.92rem] font-bold tracking-tight">
            {name}
          </p>
          <p className="text-xs text-muted-foreground">
            {t("Admin · Addis Ababa", "አስተዳዳሪ · አዲስ አበባ")}
          </p>
        </div>

        {/* Console navigation */}
        <nav className="mt-1 flex shrink-0 flex-col gap-1">
          {adminNav.map((item) => {
            const active = item.href === activeHref;
            const Icon = item.icon;
            return (
              <Link
                key={item.href}
                href={item.href}
                aria-current={active ? "page" : undefined}
                className={cn(
                  "flex items-center gap-[0.65rem] rounded-full px-3.5 py-2.5 text-[0.88rem] font-semibold transition-colors",
                  active
                    ? "bg-[rgba(34,197,94,0.12)] text-pitch-dark shadow-[inset_0_0_0_1px_rgba(34,197,94,0.16)] dark:bg-[rgba(34,197,94,0.16)] dark:text-[#4ade80] dark:shadow-[inset_0_0_0_1px_rgba(34,197,94,0.22)]"
                    : "text-muted-foreground hover:bg-muted hover:text-foreground",
                )}
              >
                <Icon className="h-[17px] w-[17px] shrink-0" />
                <span className="truncate">{t(item.label, item.labelAm)}</span>
                {item.href === "/dashboard/admin/fields" && fieldsBadge > 0 && (
                  <Badge variant="warning" className="ml-auto">
                    {fieldsBadge}
                  </Badge>
                )}
              </Link>
            );
          })}
        </nav>

        <div className="flex-1" />

        {/* Brand card: vintage light-green gradient in light theme, the navy
            panel with its green glow in dark. No logo — just the words. */}
        <div className="admin-brand-card shrink-0 p-4">
          <p className="admin-brand-card__title relative z-[1] text-[0.9rem] font-bold leading-[1.35]">
            {t("Every pitch, booked fairly.", "እያንዳንዱ ሜዳ፣ በፍትሃዊነት ይያዛል።")}
          </p>
          <p className="admin-brand-card__sub relative z-[1] mt-1 text-xs">
            {t("Kuas Meda admin console", "የኳስ ሜዳ አስተዳዳሪ ኮንሶል")}
          </p>
        </div>

        <LogoutButton variant="outline" className="w-full shrink-0">
          <LogOut />
          {t("Log out", "ይውጡ")}
        </LogoutButton>
      </aside>

      <main className="kx-canvas-light min-w-0 flex-1">
        {/* Mobile app bar */}
        <div className="sticky top-0 z-40 flex items-center gap-2 border-b border-border bg-card px-4 py-2 lg:hidden">
          <Logo
            href="/dashboard/admin"
            markClassName="h-[26px] w-[26px]"
            wordClassName="text-[0.95rem]"
          />
          <div className="ml-auto flex items-center gap-1.5">
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={toggleLang}
              translate="no"
              className="notranslate h-10"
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
              className="h-10 w-10"
              aria-label={t("Toggle light or dark theme", "ብርሃን ወይም ጨለማ ገጽታ ቀይር")}
            >
              <Sun className="hidden dark:block" />
              <Moon className="dark:hidden" />
            </Button>
            <Button
              asChild
              variant="outline"
              size="icon"
              className="h-10 w-10"
              aria-label={t("Profile", "መገለጫ")}
            >
              <Link href="/profile">
                <UserRound />
              </Link>
            </Button>
            <LogoutButton
              variant="outline"
              size="icon"
              className="h-10 w-10"
              aria-label={t("Log out", "ይውጡ")}
            >
              <LogOut />
            </LogoutButton>
          </div>
        </div>

        <div className="mx-auto max-w-[1240px] px-4 pb-28 pt-6 sm:px-8 lg:pb-12">
          {children}
        </div>
      </main>

      {/* Mobile bottom tab bar */}
      <nav
        aria-label={t("Admin sections", "የአስተዳዳሪ ክፍሎች")}
        className="fixed inset-x-0 bottom-0 z-40 flex gap-0.5 border-t border-border bg-card px-2 pb-[calc(0.4rem+env(safe-area-inset-bottom))] pt-1.5 lg:hidden"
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
                "flex min-h-12 min-w-0 flex-1 flex-col items-center justify-center gap-0.5 rounded-xl px-1 py-1 text-[0.6rem] font-semibold transition-colors",
                active
                  ? "bg-[rgba(34,197,94,0.12)] text-pitch-dark dark:bg-[rgba(34,197,94,0.16)] dark:text-[#4ade80]"
                  : "text-muted-foreground hover:text-foreground",
              )}
            >
              <span className="relative inline-flex">
                <Icon className="h-5 w-5" />
                {item.href === "/dashboard/admin/fields" && fieldsBadge > 0 && (
                  <Badge
                    variant="warning"
                    className="absolute -right-3 -top-1.5 px-1.5 text-[0.55rem]"
                  >
                    {fieldsBadge}
                  </Badge>
                )}
              </span>
              <span className="max-w-full truncate whitespace-nowrap">
                {t(item.mobileLabel ?? item.label, item.mobileLabelAm ?? item.labelAm)}
              </span>
            </Link>
          );
        })}
      </nav>
    </div>
  );
}
