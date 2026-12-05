"use client";

import Link from "next/link";
import { Fragment } from "react";
import { usePathname } from "next/navigation";
import { History, Info, LogOut, Settings, Wallet } from "lucide-react";
import { LogoMark } from "@/components/logo";
import { NotificationBell } from "@/components/admin/notification-bell";
import { ConsoleMenu } from "@/components/console-menu";
import { LogoutButton } from "@/components/logout-button";
import { SiteFooter } from "@/components/site-footer";
import { adminNav } from "@/lib/nav";
import { useT } from "@/lib/i18n";
import { useSession } from "@/lib/auth";
import { cn } from "@/lib/utils";
import type { AdminNotification } from "@/lib/data/notifications";

const PROFILE_HREF = "/dashboard/admin/profile";
const ACTIVITY_HREF = "/dashboard/admin/activity";
const PAYMENTS_HREF = "/dashboard/admin/payments";
const ABOUT_HREF = "/dashboard/admin/about";

const SECTIONS: { title: string; hrefs: string[] }[] = [
  { title: "Workspace", hrefs: ["/dashboard/admin"] },
  { title: "Operations", hrefs: ["/dashboard/admin/fields", "/dashboard/admin/operators", "/dashboard/admin/reports"] },
  { title: "Management", hrefs: ["/dashboard/admin/users", PAYMENTS_HREF, ACTIVITY_HREF] },
  { title: "Account", hrefs: [PROFILE_HREF] },
];
const ABOUT_ITEM = { href: ABOUT_HREF, label: "About us", icon: Info };

export function AdminShell({
  fieldsBadge = 0,
  notifications = [],
  fontClassName,
  children,
}: {
  fieldsBadge?: number;
  notifications?: AdminNotification[];
  /** The Walpay face for section titles, loaded by the layout. */
  fontClassName?: string;
  children: React.ReactNode;
}) {
  const pathname = usePathname();
  const t = useT();
  const { user } = useSession();
  const name = user?.full_name?.trim() || t("Admin");
  const owns = (href: string) => pathname === href || pathname.startsWith(`${href}/`);
  const onAbout = owns(ABOUT_HREF);
  const activeHref = onAbout
    ? ABOUT_HREF
    : adminNav.reduce<string | null>((best, item) => {
        if (!owns(item.href)) return best;
        return best && best.length >= item.href.length ? best : item.href;
      }, null);
  const sections = SECTIONS.map((section) => ({
    title: section.title,
    items: [
      ...adminNav.filter((item) => section.hrefs.includes(item.href)),
      ...(section.title === "Account" ? [ABOUT_ITEM] : []),
    ],
  }));
  const bottomNav = adminNav.filter(
    (item) => item.href !== PROFILE_HREF && item.href !== ACTIVITY_HREF && item.href !== PAYMENTS_HREF,
  );
  const initial = name.charAt(0).toUpperCase();
  const menuItems = [
    { href: PAYMENTS_HREF, icon: Wallet, label: t("Payments"), phoneOnly: true },
    { href: ACTIVITY_HREF, icon: History, label: t("Activity log"), phoneOnly: true },
    { href: ABOUT_HREF, icon: Info, label: t("About us"), phoneOnly: true },
    { href: `${PROFILE_HREF}?edit=1`, icon: Settings, label: t("Settings") },
  ];

  return (
    <div className={cn("pk ad-console", fontClassName)}>
      <div className="pk-row">
        <div className="pk-sbslot ax-slot">
          <div className="ax-col">
            <Link href="/dashboard/admin" aria-label={t("Admin home")} className="ax-logo notranslate" translate="no">
              <LogoMark className="h-14 w-14" idPrefix="admin-sb" />
            </Link>
            <nav aria-label={t("Admin sections")} className="pk-sb ax-sb">
              <div className="ax-sb__items">
                {sections.map((section, i) => (
                  <Fragment key={section.title}>
                    {i > 0 && <span className="ax-sb__sep" aria-hidden />}
                    {section.items.map((item) => {
                      const Icon = item.icon;
                      const badge = item.href === "/dashboard/admin/fields" ? fieldsBadge : 0;
                      const on = item.href === activeHref;
                      return (
                        <Link key={item.href} href={item.href} aria-current={on ? "page" : undefined} className={cn("pk-sb__item", on && "is-on")}>
                          <span className="pk-sb__icwrap">
                            <Icon className="pk-sb__ic" strokeWidth={1.6} aria-hidden />
                            {badge > 0 && (
                              <span className="pk-sb__badge ax-sb__badge" aria-hidden>
                                {badge > 9 ? "9+" : badge}
                              </span>
                            )}
                          </span>
                          <span className="pk-sb__label">
                            {t(item.label)}
                            {badge > 0 && <span className="sr-only">, {t(`${badge} unassigned fields`)}</span>}
                          </span>
                        </Link>
                      );
                    })}
                  </Fragment>
                ))}
              </div>
              <div className="pk-sb__fill" />
              <div className="ax-sb__me">
                <ConsoleMenu
                  chipClassName="ax-sb__chip"
                  active={owns(PROFILE_HREF)}
                  chip={
                    <>
                      <span className="ax-sb__avatar">{initial}</span>
                      <span className="pk-sb__label ax-sb__who">
                        <b>{name}</b>
                        <small>{t("Administrator")}</small>
                      </span>
                    </>
                  }
                  avatar={initial}
                  name={name}
                  roleLine={t("Admin")}
                  viewHref={PROFILE_HREF}
                  theme
                  logout={false}
                  closeOnLeave
                  items={menuItems}
                />
                <LogoutButton variant="ghost" className="pk-sb__item ax-sb__out">
                  <span className="pk-sb__icwrap">
                    <LogOut className="pk-sb__ic" strokeWidth={1.6} aria-hidden />
                  </span>
                  <span className="pk-sb__label">{t("Log out")}</span>
                </LogoutButton>
              </div>
            </nav>
          </div>
        </div>
        <main className="pk-body">
          <div className="ad-controls">
            <Link href="/dashboard/admin" aria-label="Kuas Meda" translate="no" className="ad-phone-brand notranslate">
              <LogoMark className="h-7 w-7 shrink-0" idPrefix="admin-appbar" />
            </Link>
            <div className="pk-header__end">
              <NotificationBell notifications={notifications} variant="ghost" dot className="h-10 w-10 text-[var(--pk-muted)] hover:bg-transparent hover:text-[var(--pk-green)]" />
              <span className="ad-phone-menu">
                <ConsoleMenu
                  chipClassName="pk-chip--avatar"
                  active={owns(PROFILE_HREF)}
                  chip={<span className="pk-chip__avatar">{initial}</span>}
                  avatar={initial}
                  name={name}
                  roleLine={t("Admin")}
                  viewHref={PROFILE_HREF}
                  theme
                  items={menuItems}
                />
              </span>
            </div>
          </div>
          <div className="admin-canvas mx-auto w-full max-w-[1680px] flex-1 px-3 pb-10 pt-2 sm:px-6 lg:pt-6">
            {children}
          </div>
        </main>
      </div>
      <SiteFooter console role="admin" wordmark="ADMIN" />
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
