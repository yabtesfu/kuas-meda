"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { LogOut } from "lucide-react";
import { Logo, LogoMark } from "@/components/logo";
import { Badge } from "@/components/ui/badge";
import { LogoutButton } from "@/components/logout-button";
import { adminNav } from "@/lib/nav";
import { useT } from "@/lib/i18n";
import { useSession } from "@/lib/auth";
import { cn } from "@/lib/utils";

/**
 * Admin console chrome: a sticky full-height sidebar (logo, identity, nav,
 * brand card, log out) beside the mist-canvas work area. Replaces the floating
 * pill header on desktop for every /dashboard/admin screen; below `lg` the
 * sidebar hides and the regular SiteHeader (with its mobile menu) takes over.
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
  const { user } = useSession();
  const name = user?.full_name?.trim() || "Admin";

  // Exactly one link lights up: the LONGEST href that owns the current path
  // (same rule as SiteHeader, so Overview doesn't stay lit on subpages).
  const activeHref = adminNav.reduce<string | null>((best, item) => {
    const owns = pathname === item.href || pathname.startsWith(`${item.href}/`);
    if (!owns) return best;
    return best && best.length >= item.href.length ? best : item.href;
  }, null);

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

        {/* Brand card */}
        <div
          className="relative shrink-0 overflow-hidden rounded-[1rem] bg-navy p-[1.1rem] text-[#e6ebf2]"
          style={{
            backgroundImage:
              "radial-gradient(120% 90% at 85% -10%, rgba(74,222,128,0.3), transparent 60%)",
          }}
        >
          <LogoMark className="h-[34px] w-[34px]" idPrefix="admin-brandcard" />
          <p className="mt-2.5 text-[0.9rem] font-bold leading-[1.35] text-white">
            {t("Every pitch, booked fairly.", "እያንዳንዱ ሜዳ፣ በፍትሃዊነት ይያዛል።")}
          </p>
          <p className="mt-1 text-xs text-[#e6ebf2]/60">
            {t("Kuas Meda admin console", "የኳስ ሜዳ አስተዳዳሪ ኮንሶል")}
          </p>
        </div>

        <LogoutButton variant="outline" className="w-full shrink-0">
          <LogOut />
          {t("Log out", "ይውጡ")}
        </LogoutButton>
      </aside>

      <main className="kx-canvas-light min-w-0 flex-1">
        <div className="mx-auto max-w-[1240px] px-4 pb-12 pt-6 sm:px-8">
          {children}
        </div>
      </main>
    </div>
  );
}
