"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { ClipboardList, LogIn, Menu, UserPlus, X } from "lucide-react";
import { GUEST_NAV } from "@/components/site-header";
import { revealTheme } from "@/components/site-controls";
import { useTheme } from "@/components/theme-provider";
import { useSession } from "@/lib/auth";
import { useT } from "@/lib/i18n";
import { isConsolePath } from "@/lib/nav";

const AUTH_PAGES = ["/login", "/signup", "/forgot-password"];

/**
 * Below 1024px a guest gets the four public pages as a tab bar docked to the
 * foot of the screen, with a menu at its end for signing in, creating an
 * account, listing a field and the theme. It stands in for the header's
 * menu button.
 */
export function GuestTabBar() {
  const pathname = usePathname();
  const t = useT();
  const { user } = useSession();
  const { theme, toggle } = useTheme();
  const [open, setOpen] = useState(false);
  const rootRef = useRef<HTMLDivElement>(null);

  useEffect(() => setOpen(false), [pathname]);

  // A tap or click anywhere else, or Escape, closes the menu.
  useEffect(() => {
    if (!open) return;
    const close = (e: PointerEvent) => {
      if (!rootRef.current?.contains(e.target as Node)) setOpen(false);
    };
    const escape = (e: KeyboardEvent) => {
      if (e.key === "Escape") setOpen(false);
    };
    document.addEventListener("pointerdown", close);
    document.addEventListener("keydown", escape);
    return () => {
      document.removeEventListener("pointerdown", close);
      document.removeEventListener("keydown", escape);
    };
  }, [open]);

  if (user || AUTH_PAGES.includes(pathname) || isConsolePath(pathname, null)) return null;

  const activeHref = GUEST_NAV.reduce<string | null>((best, item) => {
    const owns = pathname === item.href || (item.href !== "/" && pathname.startsWith(`${item.href}/`));
    if (!owns) return best;
    return best && best.length >= item.href.length ? best : item.href;
  }, null);

  const menu = [
    { href: "/login", label: "Log in", icon: LogIn },
    { href: "/signup", label: "Create account", icon: UserPlus },
    { href: "/support", label: "List your field", icon: ClipboardList },
  ];

  return (
    <>
      {/* Room under the last footer so the bar never covers it, in that
          footer's own colour. */}
      <div aria-hidden className="gtab-room" data-tone={pathname === "/support" ? "support" : undefined} />
      <div ref={rootRef} className="gtab">
        <div id="guest-menu" className="gtab-menu" data-open={open ? "" : undefined} inert={!open}>
          {menu.map((item) => (
            <Link key={item.href + item.label} href={item.href} className="site-nav-mobile-link" onClick={() => setOpen(false)}>
              <item.icon aria-hidden className="h-[18px] w-[18px]" />
              <span>{t(item.label)}</span>
            </Link>
          ))}
          {/* Day and night: a sun on a cloudy sky slides over to a moon in
              the stars. */}
          <div className="gtab-theme">
            <button
              type="button"
              role="switch"
              aria-checked={theme === "dark"}
              aria-label={t("Dark mode")}
              onClick={(e) => revealTheme(e.currentTarget, toggle)}
              className="daynight"
            >
              <span aria-hidden className="daynight__sky daynight__sky--day">
                <svg viewBox="0 0 96 40" preserveAspectRatio="none">
                  <g fill="#bfe6f5">
                    <circle cx="52" cy="40" r="11" />
                    <circle cx="66" cy="33" r="11" />
                    <circle cx="80" cy="26" r="11" />
                    <circle cx="92" cy="14" r="11" />
                  </g>
                  <g fill="#f8fafc">
                    <circle cx="44" cy="46" r="11" />
                    <circle cx="60" cy="41" r="11" />
                    <circle cx="75" cy="36" r="11" />
                    <circle cx="88" cy="28" r="11" />
                    <circle cx="98" cy="18" r="11" />
                  </g>
                </svg>
              </span>
              <span aria-hidden className="daynight__sky daynight__sky--night">
                <svg viewBox="0 0 96 40">
                  <g fill="#ffffff">
                    <path d="M18 18l1.2 3.3 3.3 1.2-3.3 1.2L18 27l-1.2-3.3-3.3-1.2 3.3-1.2z" />
                    <path d="M33 9l.8 2.2 2.2.8-2.2.8L33 15l-.8-2.2-2.2-.8 2.2-.8z" />
                    <path d="M9 28l.7 1.8 1.8.7-1.8.7L9 33l-.7-1.8-1.8-.7 1.8-.7z" />
                    <path d="M44 25l.9 2.4 2.4.9-2.4.9L44 32l-.9-2.4-2.4-.9 2.4-.9z" />
                    <circle cx="12" cy="10" r="0.9" />
                    <circle cx="27" cy="31" r="0.8" />
                    <circle cx="40" cy="15" r="0.7" />
                    <circle cx="52" cy="9" r="0.8" />
                  </g>
                </svg>
              </span>
              <span aria-hidden className="daynight__knob">
                <span />
                <span />
                <span />
              </span>
            </button>
          </div>
        </div>

        <nav aria-label={t("Primary navigation")} className="gtab-bar">
          {GUEST_NAV.map((item) => {
            const active = item.href === activeHref;
            const Icon = item.icon;
            return (
              <Link
                key={item.href}
                href={item.href}
                aria-label={t(item.en)}
                aria-current={active ? "page" : undefined}
                data-active={active ? "" : undefined}
                className="gtab-link"
              >
                {Icon && <Icon aria-hidden />}
                <span aria-hidden>{t(item.en)}</span>
              </Link>
            );
          })}
          <button
            type="button"
            className="gtab-link gtab-menu-btn"
            onClick={() => setOpen((value) => !value)}
            aria-label={open ? t("Close menu") : t("Open menu")}
            aria-expanded={open}
            aria-controls="guest-menu"
          >
            {open ? <X aria-hidden /> : <Menu aria-hidden />}
            <span aria-hidden>{t("Menu")}</span>
          </button>
        </nav>
      </div>
    </>
  );
}
