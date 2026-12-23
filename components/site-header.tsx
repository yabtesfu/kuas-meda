"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useRef, useState, type PointerEvent as ReactPointerEvent } from "react";
import {
  ArrowRight,
  Home,
  Info,
  LifeBuoy,
  MapPin,
  Menu,
  Moon,
  X,
  type LucideIcon,
} from "lucide-react";
import { Logo } from "@/components/logo";
import { revealTheme, ThemeToggle } from "@/components/site-controls";
import { useTheme } from "@/components/theme-provider";
import { Button } from "@/components/ui/button";
import { LogoutButton } from "@/components/logout-button";
import { cn } from "@/lib/utils";
import { useT } from "@/lib/i18n";
import { useSession } from "@/lib/auth";
import { navForRole, isConsolePath } from "@/lib/nav";
import type { UserRole } from "@/types/database";

type NavItem = { href: string; en: string; icon?: LucideIcon };

/**
 * Full-width top bar: logo pinned to the left edge, a centered links-only pill,
 * and the language + auth controls pinned to the right edge. The links pill is
 * the single, role-scoped navigation (from lib/nav).
 */
export const GUEST_NAV: NavItem[] = [
  { href: "/", en: "Home", icon: Home },
  { href: "/fields", en: "Fields", icon: MapPin },
  { href: "/about", en: "About", icon: Info },
  { href: "/support", en: "Support", icon: LifeBuoy },
];

/**
 * Guest link: an icon in a pill that breathes its name out on hover, focus,
 * or while its page is open, the way a bottom tab bar names its active tab.
 */
function GuestNavLink({
  item,
  active,
  label,
  onNavigate,
}: {
  item: NavItem;
  active: boolean;
  label: string;
  onNavigate?: () => void;
}) {
  const Icon = item.icon ?? Home;
  return (
    <Link
      href={item.href}
      aria-current={active ? "page" : undefined}
      data-active={active ? "true" : undefined}
      aria-label={label}
      className="gnav-link"
      onClick={onNavigate}
    >
      <Icon aria-hidden />
      <span className="gnav-link__label">{label}</span>
    </Link>
  );
}

function navFor(role: UserRole | undefined): NavItem[] {
  if (!role) return GUEST_NAV;
  return navForRole(role).map((item) => ({
    href: item.href,
    en: item.label,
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
  const { user, loading } = useSession();
  const [open, setOpen] = useState(false);
  const { theme, toggle } = useTheme();
  const nav = navFor(user?.role);

  // Exactly one link lights up: the LONGEST href that owns the current path.
  // A plain startsWith() left "/dashboard/admin" (Overview) lit on every
  // admin subpage, since it prefixes all of them.
  const activeHref = nav.reduce<string | null>((best, item) => {
    const owns = pathname === item.href || pathname.startsWith(`${item.href}/`);
    if (!owns) return best;
    return best && best.length >= item.href.length ? best : item.href;
  }, null);

  // All three consoles ship their own chrome at every size (a sidebar on
  // desktop, an app bar and bottom tab bar on mobile), so this header stands
  // down there. The route list lives in lib/nav so the footer cannot disagree
  // with it and leave a page wearing both sets of chrome.
  const isConsole = isConsolePath(pathname, user?.role);

  // The auth screens are guest surfaces, but the moment a password login
  // succeeds the new session flips this header to its member links while
  // /login is still showing the passkey offer. That navigation belongs to
  // nobody: every signed-in role gets its own console chrome, never this
  // bar. Middleware already bounces signed-in GETs off these paths, so all
  // this covers is the client-side beat in between, and the offer screen
  // stands alone the way an interstitial should.
  const isAuthPage =
    pathname === "/login" || pathname === "/signup" || pathname === "/forgot-password";

  return (
    <header
      className={cn(
        "site-header sticky top-0 z-40 w-full",
        (isConsole || (isAuthPage && !!user)) && "hidden",
      )}
      // Keeps the guest zoom (globals.css) on while a route's loading screen
      // replaces the page and its data-site-page root.
      data-guest={!loading && !user ? "" : undefined}
    >
      {/* One cohesive floating pill: brand · links · actions */}
      <div className={cn("site-nav-shell", !user && "site-nav-shell--bare")}>
        <div className="site-nav-logo">
          <Logo markClassName="h-10 w-10 lg:h-14 lg:w-14" wordClassName="text-lg lg:text-2xl site-nav-word" />
        </div>

        {/* Center: primary links (desktop) */}
        <nav
          aria-label={t("Primary navigation")}
          className={cn(user ? "site-nav-links" : "gnav", "hidden lg:flex")}
        >
          {nav.map((item) =>
            user ? (
              <MagneticNavLink
                key={item.href}
                href={item.href}
                active={item.href === activeHref}
              >
                {t(item.en)}
              </MagneticNavLink>
            ) : (
              <GuestNavLink
                key={item.href}
                item={item}
                active={item.href === activeHref}
                label={t(item.en)}
              />
            ),
          )}
        </nav>

        {/* Right: language + auth (desktop) */}
        <div className="site-nav-end hidden lg:flex">
          {/* A page can portal a control into these slots, one per layout; the fields page puts its search. */}
          <div id="site-nav-slot-wide" className="site-nav-slot" />
          <ThemeToggle className="site-nav-control" />
          <span aria-hidden className="site-nav-divider" />
          {user ? (
            <LogoutButton size="sm" className="site-nav-cta" />
          ) : (
            <Button asChild size="sm" className="site-nav-cta site-nav-gothic site-nav-gothic--plain">
              <Link href="/login">
                {t("Join now")}
                <ArrowRight className="h-4 w-4" />
              </Link>
            </Button>
          )}
        </div>

        {/* Right (mobile): a signed in role keeps its menu here; a guest's
            pages, sign in and theme live in the bottom tab bar
            (guest-tab-bar.tsx). */}
        <div className="site-nav-end flex lg:hidden">
          <div id="site-nav-slot" className="site-nav-slot" />
          {user && (
            <button
              type="button"
              className="site-nav-menu-button"
              onClick={() => setOpen((value) => !value)}
              aria-label={open ? t("Close menu") : t("Open menu")}
              aria-expanded={open}
              aria-controls="mobile-navigation"
            >
              {open ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
            </button>
          )}
        </div>
      </div>

      {user && (
        <div
          id="mobile-navigation"
          className={cn("site-nav-mobile lg:hidden", open && "site-nav-mobile--open")}
          aria-hidden={!open}
        >
          <nav aria-label={t("Mobile navigation")} className="grid gap-1.5">
            {nav.map((item, i) => {
              const active = item.href === activeHref;
              const Icon = item.icon;
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  aria-current={active ? "page" : undefined}
                  data-active={active ? "true" : undefined}
                  tabIndex={open ? 0 : -1}
                  onClick={() => setOpen(false)}
                  className="site-nav-mobile-link"
                  style={{ animationDelay: `${0.04 * i}s` }}
                >
                  {Icon && <Icon aria-hidden className="h-[18px] w-[18px]" />}
                  <span>{t(item.en)}</span>
                  <span aria-hidden className="site-nav-mobile-link__dot" />
                </Link>
              );
            })}
          </nav>

          <div className="mt-3 grid gap-2 border-t border-current/10 pt-3">
            <button
              type="button"
              role="switch"
              aria-checked={theme === "dark"}
              tabIndex={open ? 0 : -1}
              onClick={(e) => revealTheme(e.currentTarget, toggle)}
              className="site-nav-mobile-link"
            >
              <Moon aria-hidden className="h-[18px] w-[18px]" />
              <span>{t("Dark mode")}</span>
              <span aria-hidden className="site-nav-switch" />
            </button>
            <LogoutButton
              tabIndex={open ? 0 : -1}
              className="rounded-full"
              onLoggedOut={() => setOpen(false)}
            />
          </div>
        </div>
      )}
    </header>
  );
}
