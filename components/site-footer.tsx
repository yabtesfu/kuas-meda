"use client";

import Link from "next/link";
import { Facebook, Instagram, Linkedin, Twitter, Youtube } from "lucide-react";
import { Logo } from "@/components/logo";
import { useSession } from "@/lib/auth";
import { useT } from "@/lib/i18n";
import type { UserRole } from "@/types/database";

const SOCIALS = [
  { label: "Facebook", href: "https://facebook.com", Icon: Facebook },
  { label: "Instagram", href: "https://instagram.com", Icon: Instagram },
  { label: "LinkedIn", href: "https://linkedin.com", Icon: Linkedin },
  { label: "X", href: "https://x.com", Icon: Twitter },
  { label: "YouTube", href: "https://youtube.com", Icon: Youtube },
];

type Column = { title: string; titleAm: string; links: { href: string; label: string; labelAm: string }[] };

/**
 * The footer follows the same rule as the header: it only ever offers links the
 * signed-in role can actually open. A field operator has no business being
 * pointed at "Create a group", and an admin has no business being pointed at a
 * player dashboard.
 */
const GUEST_COLUMNS: Column[] = [
  {
    title: "Explore",
    titleAm: "ያስሱ",
    links: [
      { href: "/fields", label: "Browse fields", labelAm: "ሜዳዎችን ይመልከቱ" },
      { href: "/groups", label: "Open groups", labelAm: "ክፍት ቡድኖች" },
      { href: "/about", label: "About", labelAm: "ስለ እኛ" },
      { href: "/support", label: "Support", labelAm: "ድጋፍ" },
    ],
  },
  {
    title: "Account",
    titleAm: "መለያ",
    links: [
      { href: "/signup", label: "Get started", labelAm: "ይጀምሩ" },
      { href: "/login", label: "Log in", labelAm: "ይግቡ" },
      { href: "/forgot-password", label: "Forgot password", labelAm: "የይለፍ ቃል ረሱ" },
    ],
  },
  {
    title: "Play",
    titleAm: "ይጫወቱ",
    links: [
      { href: "/fields", label: "Find a time slot", labelAm: "የሰዓት ክፍተት ያግኙ" },
      { href: "/groups", label: "Join a game", labelAm: "ጨዋታ ይቀላቀሉ" },
      { href: "/support", label: "Help center", labelAm: "የእገዛ ማዕከል" },
    ],
  },
];

const PLAYER_COLUMNS: Column[] = [
  {
    title: "Play",
    titleAm: "ይጫወቱ",
    links: [
      { href: "/fields", label: "Browse fields", labelAm: "ሜዳዎችን ይመልከቱ" },
      { href: "/groups", label: "Open groups", labelAm: "ክፍት ቡድኖች" },
      { href: "/groups/create", label: "Create a group", labelAm: "ቡድን ይፍጠሩ" },
    ],
  },
  {
    title: "You",
    titleAm: "እርስዎ",
    links: [
      { href: "/dashboard/player", label: "Dashboard", labelAm: "ዳሽቦርድ" },
      { href: "/applications", label: "My applications", labelAm: "ማመልከቻዎቼ" },
      { href: "/profile", label: "Profile", labelAm: "መገለጫ" },
    ],
  },
  {
    title: "Help",
    titleAm: "እገዛ",
    links: [
      { href: "/about", label: "About", labelAm: "ስለ እኛ" },
      { href: "/support", label: "Support", labelAm: "ድጋፍ" },
    ],
  },
];

const OPERATOR_COLUMNS: Column[] = [
  {
    title: "Your fields",
    titleAm: "ሜዳዎችዎ",
    links: [
      { href: "/dashboard/operator", label: "My fields", labelAm: "የእኔ ሜዳዎች" },
      { href: "/dashboard/operator/groups", label: "Groups & dues", labelAm: "ቡድኖች እና ክፍያ" },
      { href: "/dashboard/operator/reports", label: "Escalations", labelAm: "ሪፖርቶች" },
    ],
  },
  {
    title: "You",
    titleAm: "እርስዎ",
    links: [{ href: "/profile", label: "Profile", labelAm: "መገለጫ" }],
  },
  {
    title: "Help",
    titleAm: "እገዛ",
    links: [{ href: "/support", label: "Support", labelAm: "ድጋፍ" }],
  },
];

const ADMIN_COLUMNS: Column[] = [
  {
    title: "Platform",
    titleAm: "መድረክ",
    links: [
      { href: "/dashboard/admin", label: "Overview", labelAm: "አጠቃላይ እይታ" },
      { href: "/dashboard/admin/operators", label: "Field operators", labelAm: "የሜዳ አንቀሳቃሾች" },
      { href: "/dashboard/admin/fields", label: "Fields", labelAm: "ሜዳዎች" },
    ],
  },
  {
    title: "People",
    titleAm: "ሰዎች",
    links: [
      { href: "/dashboard/admin/users", label: "Users", labelAm: "ተጠቃሚዎች" },
      { href: "/dashboard/admin/reports", label: "Disputes", labelAm: "አለመግባባቶች" },
    ],
  },
  {
    title: "You",
    titleAm: "እርስዎ",
    links: [
      { href: "/profile", label: "Profile", labelAm: "መገለጫ" },
      { href: "/support", label: "Support", labelAm: "ድጋፍ" },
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
      <div aria-hidden className="site-footer-texture" />
      <div className="relative mx-auto w-full max-w-[1760px] px-4 py-12 sm:px-8 sm:py-14 lg:px-12">
        <div className="site-footer-grid">
          <div className="max-w-sm">
            <Logo className="site-footer-logo" markClassName="h-7 w-7" wordClassName="text-base" />
            <p className="mt-4 text-sm leading-6 opacity-60">
              {t(
                "Find nearby football fields, join open groups, and book fair time slots across Addis Ababa. Built for players, organizers, and field operators.",
                "በአዲስ አበባ ውስጥ በአቅራቢያዎ ያሉ የእግር ኳስ ሜዳዎችን ያግኙ፣ ክፍት ቡድኖችን ይቀላቀሉ፣ ፍትሃዊ የሰዓት ክፍተቶችን ያስይዙ። ለተጫዋቾች፣ ለአዘጋጆች እና ለሜዳ አንቀሳቃሾች የተሰራ።",
              )}
            </p>
          </div>

          {columns.map((column) => (
            <div key={column.title}>
              <h2 className="site-footer-heading">{t(column.title, column.titleAm)}</h2>
              <ul className="mt-4 space-y-2.5 text-sm">
                {column.links.map((link) => (
                  <li key={`${column.title}-${link.label}`}>
                    <Link href={link.href} className="site-footer-link">
                      {t(link.label, link.labelAm)}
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
            <span>{t("All rights reserved.", "መብቱ በህግ የተጠበቀ ነው።")}</span>
            <span aria-hidden>·</span>
            <span>{t("Built for Addis Ababa.", "ለአዲስ አበባ የተሰራ።")}</span>
          </p>
          <div className="flex items-center gap-2">
            {SOCIALS.map((s) => (
              <a
                key={s.label}
                href={s.href}
                target="_blank"
                rel="noreferrer"
                aria-label={s.label}
                className="grid h-9 w-9 place-items-center rounded-full border border-white/10 text-white/70 transition-[color,border-color,transform] hover:-translate-y-0.5 hover:border-pitch/50 hover:text-pitch-light"
              >
                <s.Icon className="h-[16px] w-[16px]" />
              </a>
            ))}
          </div>
        </div>
      </div>
    </footer>
  );
}
