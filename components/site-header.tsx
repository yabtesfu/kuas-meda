"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useRef, useState, type PointerEvent as ReactPointerEvent } from "react";
import { Menu, X } from "lucide-react";
import { Logo } from "@/components/logo";
import { ThemeToggle, LangToggle } from "@/components/site-controls";
import { Button } from "@/components/ui/button";
import { LogoutButton } from "@/components/logout-button";
import { cn } from "@/lib/utils";
import { useT } from "@/lib/i18n";
import { useSession } from "@/lib/auth";
import { dashboardPathForRole } from "@/lib/auth/roles";
import type { UserRole } from "@/types/database";

type NavItem = { href: string; en: string; am: string };

/**
 * The top nav is role-scoped. A guest gets the marketing links; a player gets
 * the browsing links; an admin and a field operator get NEITHER — their whole
 * product lives inside their dashboard, so putting "Fields / Groups" up here
 * would just be a player's menu bolted onto someone else's account.
 */
const GUEST_NAV: NavItem[] = [
  { href: "/fields", en: "Fields", am: "ሜዳዎች" },
  { href: "/groups", en: "Groups", am: "ቡድኖች" },
  { href: "/about", en: "About", am: "ስለ እኛ" },
  { href: "/support", en: "Support", am: "ድጋፍ" },
];

const PLAYER_NAV: NavItem[] = [
  { href: "/fields", en: "Fields", am: "ሜዳዎች" },
  { href: "/groups", en: "Groups", am: "ቡድኖች" },
  { href: "/applications", en: "My applications", am: "ማመልከቻዎቼ" },
  { href: "/support", en: "Support", am: "ድጋፍ" },
];

const OPERATOR_NAV: NavItem[] = [
  { href: "/dashboard/operator", en: "My fields", am: "የእኔ ሜዳዎች" },
  { href: "/dashboard/operator/groups", en: "Groups & dues", am: "ቡድኖች እና ክፍያ" },
  { href: "/support", en: "Support", am: "ድጋፍ" },
];

const ADMIN_NAV: NavItem[] = [
  { href: "/dashboard/admin/operators", en: "Operators", am: "አንቀሳቃሾች" },
  { href: "/dashboard/admin/fields", en: "Fields", am: "ሜዳዎች" },
  { href: "/dashboard/admin/users", en: "Users", am: "ተጠቃሚዎች" },
  { href: "/dashboard/admin/reports", en: "Disputes", am: "አለመግባባቶች" },
];

function navFor(role: UserRole | undefined): NavItem[] {
  switch (role) {
    case "admin":
      return ADMIN_NAV;
    case "field_operator":
      return OPERATOR_NAV;
    case "player":
      return PLAYER_NAV;
    default:
      return GUEST_NAV;
  }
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

  return (
    <header className="site-header sticky top-0 z-40 w-full">
      <div className="container max-w-[1240px]">
        <div className="site-nav-shell">
          <div className="site-nav-brand">
            <Logo
              className="site-nav-brand__lockup"
              markClassName="h-9 w-9"
              wordClassName="text-[1.05rem]"
            />
          </div>

          <nav
            aria-label={t("Primary navigation", "ዋና አሰሳ")}
            className="site-nav-links hidden lg:flex"
          >
            {nav.map((item) => (
              <MagneticNavLink
                key={item.href}
                href={item.href}
                active={pathname.startsWith(item.href)}
              >
                {t(item.en, item.am)}
              </MagneticNavLink>
            ))}
          </nav>

          <div className="site-nav-end hidden lg:flex">
            <LangToggle className="site-nav-control" />
            <ThemeToggle className="site-nav-control site-nav-control--square" />
            <span aria-hidden className="site-nav-divider" />
            {user ? (
              <>
                <Button asChild variant="ghost" size="sm" className="site-nav-auth-link">
                  <Link href={dashboardPathForRole(user.role)}>
                    {t("Dashboard", "ዳሽቦርድ")}
                  </Link>
                </Button>
                <LogoutButton size="sm" className="site-nav-cta" />
              </>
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

          <div className="site-nav-mobile-controls flex lg:hidden">
            <LangToggle className="site-nav-control" />
            <ThemeToggle className="site-nav-control site-nav-control--square" />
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
              const active = pathname.startsWith(item.href);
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
              <>
                <Button asChild variant="outline" tabIndex={open ? 0 : -1} className="rounded-full">
                  <Link href={dashboardPathForRole(user.role)} onClick={() => setOpen(false)}>
                    {t("Dashboard", "ዳሽቦርድ")}
                  </Link>
                </Button>
                <LogoutButton
                  tabIndex={open ? 0 : -1}
                  className="rounded-full"
                  onLoggedOut={() => setOpen(false)}
                />
              </>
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
      </div>
    </header>
  );
}
