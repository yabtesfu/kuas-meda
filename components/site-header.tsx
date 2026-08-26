"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useRef, useState, type PointerEvent as ReactPointerEvent } from "react";
import { Menu, X } from "lucide-react";
import { Logo } from "@/components/logo";
import { LangToggle, ThemeToggle } from "@/components/site-controls";
import { Button } from "@/components/ui/button";
import { LogoutButton } from "@/components/logout-button";
import { cn } from "@/lib/utils";
import { useT } from "@/lib/i18n";
import { useSession } from "@/lib/auth";
import { navForRole } from "@/lib/nav";
import type { UserRole } from "@/types/database";

type NavItem = { href: string; en: string; am: string };

/**
 * Full-width top bar: logo pinned to the left edge, a centered links-only pill,
 * and the language + auth controls pinned to the right edge. The links pill is
 * the single, role-scoped navigation (from lib/nav).
 */
const GUEST_NAV: NavItem[] = [
  { href: "/fields", en: "Fields", am: "ሜዳዎች" },
  { href: "/about", en: "About", am: "ስለ እኛ" },
  { href: "/support", en: "Support", am: "ድጋፍ" },
];

function navFor(role: UserRole | undefined): NavItem[] {
  if (!role) return GUEST_NAV;
  return navForRole(role).map((item) => ({
    href: item.href,
    en: item.label,
    am: item.labelAm,
  }));
}

function MagneticNavLink({
  href,
  active,
  children,
  onNavigate,
}: {
  href: string;
  active: boolean;
  children: React.ReactNode;
  onNavigate?: () => void;
}) {
  const ref = useRef<HTMLAnchorElement>(null);

  function handlePointerMove(event: ReactPointerEvent<HTMLAnchorElement>) {
    if (event.pointerType === "touch") return;
    const element = ref.current;
    if (!element) return;
    const bounds = element.getBoundingClientRect();
    const x = (event.clientX - bounds.left) / bounds.width - 0.5;
    const y = (event.clientY - bounds.top) / bounds.height - 0.5;
    element.style.setProperty("--nav-x", `${x * 8}px`);
    element.style.setProperty("--nav-y", `${Math.max(0, y * 9 + 2)}px`);
    element.style.setProperty("--nav-r", `${x * 3.2}deg`);
  }

  function resetMotion() {
    const element = ref.current;
    if (!element) return;
    element.style.setProperty("--nav-x", "0px");
    element.style.setProperty("--nav-y", "0px");
    element.style.setProperty("--nav-r", "0deg");
  }

  return (
    <Link
      ref={ref}
      href={href}
      aria-current={active ? "page" : undefined}
      data-active={active ? "true" : undefined}
      className="site-nav-link"
      onPointerMove={handlePointerMove}
      onPointerLeave={resetMotion}
      onBlur={resetMotion}
      onClick={onNavigate}
    >
      <span className="site-nav-link__label">{children}</span>
    </Link>
  );
}

export function SiteHeader() {
  const pathname = usePathname();
  const t = useT();
  const { user } = useSession();
  const [open, setOpen] = useState(false);
  const nav = navFor(user?.role);

  // Exactly one link lights up: the LONGEST href that owns the current path.
  // A plain startsWith() left "/dashboard/admin" (Overview) lit on every
  // admin subpage, since it prefixes all of them.
  const activeHref = nav.reduce<string | null>((best, item) => {
    const owns = pathname === item.href || pathname.startsWith(`${item.href}/`);
    if (!owns) return best;
    return best && best.length >= item.href.length ? best : item.href;
  }, null);

  // The admin and field operator consoles ship their own chrome at every
  // size (a sidebar on desktop, an app bar + bottom tab bar on mobile), so
  // this header hides there entirely.
  // The player console (overview, matches, payments, and a player's own
  // profile) ships its own rail + header the same way.
  const isConsole =
    pathname.startsWith("/dashboard/admin") ||
    pathname.startsWith("/dashboard/operator") ||
    pathname.startsWith("/dashboard/player") ||
    (pathname.startsWith("/profile") && user?.role === "player");

  return (
    <header
      className={cn(
        "site-header sticky top-0 z-40 w-full",
        isConsole && "hidden",
      )}
    >
      {/* One cohesive floating pill: brand · links · actions */}
      <div className="site-nav-shell">
        <div className="site-nav-logo">
          <Logo markClassName="h-7 w-7" wordClassName="text-[0.95rem]" />
        </div>

        {/* Center: primary links (desktop) */}
        <nav
          aria-label={t("Primary navigation", "ዋና አሰሳ")}
          className="site-nav-links hidden lg:flex"
        >
          {nav.map((item) => (
            <MagneticNavLink
              key={item.href}
              href={item.href}
              active={item.href === activeHref}
            >
              {t(item.en, item.am)}
            </MagneticNavLink>
          ))}
        </nav>

        {/* Right: language + auth (desktop) */}
        <div className="site-nav-end hidden lg:flex">
          <LangToggle className="site-nav-control" />
          <ThemeToggle className="site-nav-control" />
          <span aria-hidden className="site-nav-divider" />
          {user ? (
            <LogoutButton size="sm" className="site-nav-cta" />
          ) : (
            <>
              <Button asChild variant="ghost" size="sm" className="site-nav-auth-link">
                <Link href="/login">{t("Log in", "ይግቡ")}</Link>
              </Button>
              <Button asChild size="sm" className="site-nav-cta">
                <Link href="/signup">{t("Get started", "ይጀምሩ")}</Link>
              </Button>
            </>
          )}
        </div>

        {/* Right: language + menu (mobile) */}
        <div className="site-nav-end flex lg:hidden">
          <LangToggle className="site-nav-control" />
          <ThemeToggle className="site-nav-control" />
          <button
            type="button"
            className="site-nav-menu-button"
            onClick={() => setOpen((value) => !value)}
            aria-label={open ? t("Close menu", "ምናሌውን ዝጋ") : t("Open menu", "ምናሌውን ክፈት")}
            aria-expanded={open}
            aria-controls="mobile-navigation"
          >
            {open ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
          </button>
        </div>
      </div>

      <div
        id="mobile-navigation"
        className={cn("site-nav-mobile lg:hidden", open && "site-nav-mobile--open")}
        aria-hidden={!open}
      >
        <nav aria-label={t("Mobile navigation", "የሞባይል አሰሳ")} className="grid gap-1.5">
          {nav.map((item) => {
            const active = item.href === activeHref;
            return (
              <Link
                key={item.href}
                href={item.href}
                aria-current={active ? "page" : undefined}
                data-active={active ? "true" : undefined}
                tabIndex={open ? 0 : -1}
                onClick={() => setOpen(false)}
                className="site-nav-mobile-link"
              >
                <span>{t(item.en, item.am)}</span>
                <span aria-hidden className="site-nav-mobile-link__dot" />
              </Link>
            );
          })}
        </nav>

        <div className="mt-3 grid gap-2 border-t border-current/10 pt-3 sm:grid-cols-2">
          {user ? (
            <LogoutButton
              tabIndex={open ? 0 : -1}
              className="rounded-full"
              onLoggedOut={() => setOpen(false)}
            />
          ) : (
            <>
              <Button asChild variant="outline" tabIndex={open ? 0 : -1} className="rounded-full">
                <Link href="/login" onClick={() => setOpen(false)}>{t("Log in", "ይግቡ")}</Link>
              </Button>
              <Button asChild tabIndex={open ? 0 : -1} className="rounded-full">
                <Link href="/signup" onClick={() => setOpen(false)}>{t("Get started", "ይጀምሩ")}</Link>
              </Button>
            </>
          )}
        </div>
      </div>
    </header>
  );
}
