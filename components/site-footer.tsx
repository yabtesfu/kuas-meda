"use client";

import Link from "next/link";
import { Logo } from "@/components/logo";
import { useSession } from "@/lib/auth";
import { useT } from "@/lib/i18n";
import type { UserRole } from "@/types/database";

type Column = { title: string; links: { href: string; label: string; }[] };

/**
 * The footer follows the same rule as the header: it only ever offers links the
 * signed-in role can actually open. A field operator has no business being
 * pointed at "Create a group", and an admin has no business being pointed at a
 * player dashboard.
 */
const GUEST_COLUMNS: Column[] = [
  {
    title: "Explore",
    links: [
      { href: "/fields", label: "Browse fields", },
      { href: "/groups", label: "Open groups", },
      { href: "/about", label: "About", },
      { href: "/support", label: "Support", },
    ],
  },
  {
    title: "Account",
    links: [
      { href: "/signup", label: "Get started", },
      { href: "/login", label: "Log in", },
      { href: "/forgot-password", label: "Forgot password", },
    ],
  },
  {
    title: "Play",
    links: [
      { href: "/fields", label: "Find a time slot", },
      { href: "/groups", label: "Join a game", },
      { href: "/support", label: "Help center", },
    ],
  },
];

const PLAYER_COLUMNS: Column[] = [
  {
    title: "Play",
    links: [
      { href: "/fields", label: "Browse fields", },
      { href: "/groups", label: "Open groups", },
      { href: "/groups/create", label: "Create a group", },
    ],
  },
  {
    title: "You",
    links: [
      { href: "/dashboard/player", label: "Dashboard", },
      { href: "/dashboard/player/matches?tab=applications", label: "My applications", },
      { href: "/profile", label: "Profile", },
    ],
  },
  {
    title: "Help",
    links: [
      { href: "/about", label: "About", },
      { href: "/support", label: "Support", },
    ],
  },
];

const OPERATOR_COLUMNS: Column[] = [
  {
    title: "Your fields",
    links: [
      { href: "/dashboard/operator", label: "My fields", },
      { href: "/dashboard/operator/groups", label: "Groups & dues", },
      { href: "/dashboard/operator/reports", label: "Escalations", },
    ],
  },
  {
    title: "You",
    links: [{ href: "/profile", label: "Profile", }],
  },
  {
    title: "Help",
    links: [{ href: "/support", label: "Support", }],
  },
];

const ADMIN_COLUMNS: Column[] = [
  {
    title: "Platform",
    links: [
      { href: "/dashboard/admin", label: "Overview", },
      { href: "/dashboard/admin/operators", label: "Field operators", },
      { href: "/dashboard/admin/fields", label: "Fields", },
    ],
  },
  {
    title: "People",
    links: [
      { href: "/dashboard/admin/users", label: "Users", },
      { href: "/dashboard/admin/reports", label: "Disputes", },
    ],
  },
  {
    title: "You",
    links: [
      { href: "/profile", label: "Profile", },
      { href: "/support", label: "Support", },
    ],
  },
];

function columnsFor(role: UserRole | undefined): Column[] {
  switch (role) {
    case "admin":
      return ADMIN_COLUMNS;
    case "field_operator":
      return OPERATOR_COLUMNS;
    case "player":
      return PLAYER_COLUMNS;
    default:
      return GUEST_COLUMNS;
  }
}

export function SiteFooter() {
  const { user } = useSession();
  const t = useT();
  const columns = columnsFor(user?.role);

  return (
    <footer className="site-footer-surface">
      <div className="relative mx-auto w-full max-w-[1760px] px-4 py-12 sm:px-8 sm:py-14 lg:px-12">
        <div className="site-footer-grid">
          <div className="max-w-sm">
            <Logo className="site-footer-logo" markClassName="h-7 w-7" wordClassName="text-base" />
            <p className="mt-4 text-sm leading-6 opacity-60">
              {t(
                "Find nearby football fields, join open groups, and book fair time slots across Addis Ababa. Built for players, organizers, and field operators.",
              )}
            </p>
          </div>

          {columns.map((column) => (
            <div key={column.title}>
              <h2 className="site-footer-heading">{t(column.title)}</h2>
              <ul className="mt-4 space-y-2.5 text-sm">
                {column.links.map((link) => (
                  <li key={`${column.title}-${link.label}`}>
                    <Link href={link.href} className="site-footer-link">
                      {t(link.label)}
                    </Link>
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </div>

        <div className="site-footer-bottom">
          <p className="flex flex-wrap items-center gap-x-2 gap-y-1">
            <span>© 2026 Kuas Meda.</span>
            <span aria-hidden>·</span>
            <span>{t("All rights reserved.")}</span>
            <span aria-hidden>·</span>
            <span>{t("Built for Addis Ababa.")}</span>
            <span aria-hidden>·</span>
            <Link href="/privacy" className="site-footer-link">
              {t("Privacy")}
            </Link>
            <span aria-hidden>·</span>
            <Link href="/terms" className="site-footer-link">
              {t("Terms")}
            </Link>
          </p>
          <div className="site-footer-social">
            <a href="mailto:ethiookuasmeda@gmail.com">
              {t("Contact us @")} ethiookuasmeda@gmail.com
            </a>
          </div>
        </div>
      </div>
    </footer>
  );
}
