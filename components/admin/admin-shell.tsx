"use client";

import Link from "next/link";
import { Fragment, useEffect, useState } from "react";
import { usePathname } from "next/navigation";
import { History, Info, PanelLeftClose, PanelLeftOpen, Settings, Wallet } from "lucide-react";
import { LogoMark } from "@/components/logo";
import { NotificationBell } from "@/components/admin/notification-bell";
import { ConsoleFooter } from "@/components/console-footer";
import { ConsoleMenu } from "@/components/console-menu";
import { adminNav } from "@/lib/nav";
import { useT } from "@/lib/i18n";
import { useSession } from "@/lib/auth";
import { cn } from "@/lib/utils";
import type { AdminNotification } from "@/lib/data/notifications";

const PROFILE_HREF = "/dashboard/admin/profile";
const ACTIVITY_HREF = "/dashboard/admin/activity";
const PAYMENTS_HREF = "/dashboard/admin/payments";
const ABOUT_HREF = "/dashboard/admin/about";

/** Rail group titles, shown above the first link of each group. */
const GROUPS: Record<string, string> = {
  "/dashboard/admin/fields": "Operations",
  "/dashboard/admin/users": "People and money",
  "/dashboard/admin/activity": "Records",
};

export function AdminShell({
  fieldsBadge = 0,
  notifications = [],
  children,
}: {
  fieldsBadge?: number;
  notifications?: AdminNotification[];
  children: React.ReactNode;
}) {
  const pathname = usePathname();
  const t = useT();
  const { user } = useSession();
  const name = user?.full_name?.trim() || t("Admin");
  const [pinned, setPinned] = useState(false);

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
  const onAbout = owns(ABOUT_HREF);
  const activeHref = onAbout
    ? null
    : adminNav.reduce<string | null>((best, item) => {
        if (!owns(item.href)) return best;
        return best && best.length >= item.href.length ? best : item.href;
      }, null);
  const bottomNav = adminNav.filter(
    (item) => item.href !== PROFILE_HREF && item.href !== ACTIVITY_HREF && item.href !== PAYMENTS_HREF,
  );
  const menu = (
    <ConsoleMenu
      chipClassName="pk-chip--avatar"
      active={owns(PROFILE_HREF)}
      chip={<span className="pk-chip__avatar">{name.charAt(0).toUpperCase()}</span>}
      avatar={name.charAt(0).toUpperCase()}
      name={name}
      roleLine={t("Admin")}
      viewHref={PROFILE_HREF}
      theme
      items={[
        { href: PAYMENTS_HREF, icon: Wallet, label: t("Payments"), phoneOnly: true },
        { href: ACTIVITY_HREF, icon: History, label: t("Activity log"), phoneOnly: true },
        { href: ABOUT_HREF, icon: Info, label: t("About us"), phoneOnly: true },
        { href: `${PROFILE_HREF}?edit=1`, icon: Settings, label: t("Settings") },
      ]}
    />
  );

  return (
    <div className="pk ad-console">
      <div className="pk-row">
        <div className="pk-sidewrap ad-railwrap">
          <aside className="pk-rail" aria-label={t("Admin sections")}>
            <Link href="/dashboard/admin" className="pk-rail__item pk-rail__brand notranslate" translate="no" aria-label="Kuas Meda">
              <span className="pk-rail__icon">
                <LogoMark className="pk-rail__mark" idPrefix="admin-rail" />
              </span>
              <span className="pk-rail__label pk-rail__word">Kuas<span>Meda</span></span>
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
              {adminNav.map((item) => {
                const Icon = item.icon;
                const badge = item.href === "/dashboard/admin/fields" ? fieldsBadge : 0;
                return (
                  <Fragment key={item.href}>
                    {GROUPS[item.href] && (
                      <div className="pk-rail__section ov-rail__group" aria-hidden>
                        <span>{t(GROUPS[item.href])}</span>
                      </div>
                    )}
                    <Link href={item.href} title={t(item.label)} aria-current={item.href === activeHref ? "page" : undefined} className={cn("pk-rail__item", item.href === activeHref && "is-active")}>
                      <span className="pk-rail__icon">
                        <Icon className="h-5 w-5" />
                        {badge > 0 && <span aria-hidden className="pk-rail__badge ad-fields-badge">{badge}</span>}
                      </span>
                      <span className="pk-rail__label">{t(item.label)}</span>
                      {badge > 0 && <span className="sr-only">{t(`${badge} unassigned fields`)}</span>}
                    </Link>
                  </Fragment>
                );
              })}
            </nav>
            <div className="ax-pitch">
              <div className="ax-pitch__card">
                {/* The circle and the ball are HTML, not SVG, so their
                    animations run on the compositor. */}
                <div className="ax-pitch__field" aria-hidden>
                  <div className="ax-pitch__draw">
                    <svg viewBox="0 0 200 260" className="ax-pitch__lines">
                      <g fill="none" stroke="currentColor" strokeWidth="1.2">
                        <rect x="20" y="14" width="160" height="232" rx="6" />
                        <line x1="20" y1="130" x2="180" y2="130" />
                        <rect x="60" y="14" width="80" height="34" />
                        <rect x="60" y="212" width="80" height="34" />
                      </g>
                    </svg>
                    <span className="ax-pitch__centre" />
                    <span className="ax-pitch__orbit">
                      <span className="ax-pitch__ball" />
                    </span>
                  </div>
                </div>
                <div className="ax-pitch__caption">
                  <p className="text-[0.8rem] font-bold leading-[1.35] text-[var(--pk-muted)]">
                    {t("Every pitch, booked fairly.")}
                  </p>
                  <p className="mt-1 text-[0.66rem] text-[var(--pk-dim)]">
                    {t("Kuas Meda admin console")}
                  </p>
                </div>
              </div>
            </div>
            <div className="pk-rail__foot">
              <div className="pk-rail__section" aria-hidden><span>{t("Other")}</span></div>
              <Link href={ABOUT_HREF} title={t("About us")} aria-current={onAbout ? "page" : undefined} className={cn("pk-rail__item", onAbout && "is-active")}>
                <span className="pk-rail__icon"><Info className="h-5 w-5" /></span>
                <span className="pk-rail__label">{t("About us")}</span>
              </Link>
            </div>
            <div className="pk-rail__me">
              <span className="pk-rail__icon">{menu}</span>
              <span className="pk-rail__label"><b>{name}</b><small>{t("Admin")}</small></span>
            </div>
          </aside>
        </div>
        <main className="pk-body">
          <div className="ad-controls">
            <Link href="/dashboard/admin" aria-label="Kuas Meda" translate="no" className="ad-phone-brand notranslate">
              <LogoMark className="h-7 w-7 shrink-0" idPrefix="admin-appbar" />
            </Link>
            <div className="pk-header__end">
              <NotificationBell notifications={notifications} variant="ghost" dot className="h-10 w-10 text-[var(--pk-muted)] hover:bg-transparent hover:text-[var(--pk-green)]" />
              <span className="ad-phone-menu">{menu}</span>
            </div>
          </div>
          <div className="admin-canvas mx-auto w-full max-w-[1400px] flex-1 px-3 pb-10 pt-2 sm:px-6 lg:pt-6">
            {children}
          </div>
        </main>
      </div>
      <ConsoleFooter href="/dashboard/admin" />
      <nav aria-label={t("Admin sections")} className="pk-bottomnav">
        {bottomNav.map((item) => {
          const Icon = item.icon;
          const badge = item.href === "/dashboard/admin/fields" ? fieldsBadge : 0;
          return (
            <Link key={item.href} href={item.href} aria-current={item.href === activeHref ? "page" : undefined} className={cn("pk-bottomnav__link", item.href === activeHref && "is-active")}>
              <span className="relative inline-flex">
                <Icon className="h-5 w-5" />
                {badge > 0 && <span aria-hidden className="pk-rail__badge ad-fields-badge">{badge}</span>}
              </span>
              <span>{t(item.mobileLabel ?? item.label)}</span>
              {badge > 0 && <span className="sr-only">{t(`${badge} unassigned fields`)}</span>}
            </Link>
          );
        })}
      </nav>
    </div>
  );
}
