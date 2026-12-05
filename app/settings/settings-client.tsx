"use client";

import Link from "next/link";
import { useEffect, useState, type ReactNode } from "react";
import { useRouter } from "next/navigation";
import {
  ArrowUpRight,
  Archive,
  Bell,
  ChevronLeft,
  ChevronRight,
  CircleHelp,
  CreditCard,
  FileText,
  Info,
  Lock,
  LogOut,
  Mail,
  MapPin,
  MessageCircle,
  Search,
  Ban,
  Sun,
  Target,
  UserRound,
  type LucideIcon,
} from "lucide-react";
import { PlayerShell } from "@/components/player/player-shell";
import { usePlayerLocation } from "@/components/player/player-location";
import { EditProfileModal } from "@/components/player/edit-profile-modal";
import { useTheme } from "@/components/theme-provider";
import { CONTACT_EMAIL } from "@/components/console-footer";
import { logout } from "@/lib/auth";
import { useT } from "@/lib/i18n";
import { cn, formatBirr } from "@/lib/utils";
import type { PlayerPreferences, Profile } from "@/types/database";
import { FootballPreferences } from "./football-preferences";

export type SettingsSection = "profile" | "notifications" | "football" | "privacy" | "blocked" | "payments" | "appearance";

const GROUPS: { title: string; items: { key: SettingsSection; label: string; icon: LucideIcon }[] }[] = [
  {
    title: "Your account",
    items: [
      { key: "profile", label: "Edit profile", icon: UserRound },
      { key: "notifications", label: "Notifications", icon: Bell },
    ],
  },
  { title: "How you play", items: [{ key: "football", label: "Position, level and area", icon: Target }] },
  {
    title: "Who can see you",
    items: [
      { key: "privacy", label: "Profile privacy", icon: Lock },
      { key: "blocked", label: "Blocked", icon: Ban },
    ],
  },
  { title: "Payments", items: [{ key: "payments", label: "Dues and payments", icon: CreditCard }] },
  { title: "App", items: [{ key: "appearance", label: "Appearance and language", icon: Sun }] },
];

const LINKS: { href: string; label: string; icon: LucideIcon }[] = [
  { href: "/support", label: "Support", icon: CircleHelp },
  { href: "/about", label: "About Kuas Meda", icon: Info },
  { href: `mailto:${CONTACT_EMAIL}?subject=Feedback%20on%20Kuas%20Meda`, label: "Give feedback", icon: MessageCircle },
  { href: `mailto:${CONTACT_EMAIL}`, label: "Contact us", icon: Mail },
  { href: "/privacy", label: "Privacy", icon: FileText },
  { href: "/terms", label: "Terms", icon: FileText },
];

const TITLES: Record<SettingsSection, string> = {
  profile: "Edit profile",
  notifications: "Notifications",
  football: "Position, level and area",
  privacy: "Profile privacy",
  blocked: "Blocked",
  payments: "Dues and payments",
  appearance: "Appearance and language",
};

export function SettingsClient({
  profile,
  prefs,
  needsMigration,
  initialSection,
  duesOwed,
  notifCount,
  unreadMessages,
  friendRequests,
}: {
  profile: Profile;
  prefs: PlayerPreferences;
  needsMigration: boolean;
  /** Null on a phone's first visit: the list shows alone until a section is picked. */
  initialSection: SettingsSection | null;
  duesOwed: number;
  notifCount: number;
  unreadMessages: number;
  friendRequests: number;
}) {
  const t = useT();
  const router = useRouter();
  const [section, setSection] = useState<SettingsSection | null>(initialSection);
  const [query, setQuery] = useState("");
  useEffect(() => setSection(initialSection), [initialSection]);

  const open = (next: SettingsSection | null) => {
    setSection(next);
    const url = new URL(window.location.href);
    url.searchParams.delete("tab");
    if (next) url.searchParams.set("section", next);
    else url.searchParams.delete("section");
    window.history.replaceState(null, "", url);
  };
  const q = query.trim().toLowerCase();
  const match = (label: string) => !q || t(label).toLowerCase().includes(q);
  // A desktop always shows a section; the profile one when none was picked.
  const shown = section ?? "profile";

  return (
    <PlayerShell profile={profile} duesOwed={duesOwed} notifCount={notifCount} unreadMessages={unreadMessages} friendRequests={friendRequests} title="Settings" bare>
      <div className={cn("pk-st", section ? "is-open" : "is-list")}>
        <nav className="pk-st__list" aria-label={t("Settings")}>
          <div className="pk-st__top">
            <button type="button" className="pk-st__back" aria-label={t("Back")} onClick={() => router.back()}>
              <ChevronLeft className="h-5 w-5" aria-hidden />
            </button>
            <h1>{t("Settings")}</h1>
          </div>
          <label className="pk-st__search">
            <Search className="h-4 w-4" aria-hidden />
            <span className="sr-only">{t("Search settings")}</span>
            <input type="search" value={query} onChange={(e) => setQuery(e.target.value)} placeholder={t("Search")} autoComplete="off" />
          </label>
          {GROUPS.map((g) => {
            const items = g.items.filter((i) => match(i.label));
            if (!items.length) return null;
            return (
              <div key={g.title} className="pk-st__group">
                <p>{t(g.title)}</p>
                {items.map(({ key, label, icon: Icon }) => (
                  <button key={key} type="button" aria-current={shown === key && section !== null ? "page" : undefined} className={cn("pk-st__item", shown === key && "is-on")} onClick={() => open(key)}>
                    <Icon className="h-[21px] w-[21px]" strokeWidth={1.7} aria-hidden />
                    <span>{t(label)}</span>
                    <ChevronRight className="pk-st__chev h-4 w-4" aria-hidden />
                  </button>
                ))}
              </div>
            );
          })}
          {match("Story archive") && (
            <div className="pk-st__group">
              <p>{t("Stories")}</p>
              <Link href="/profile/archive" className="pk-st__item">
                <Archive className="h-[21px] w-[21px]" strokeWidth={1.7} aria-hidden />
                <span>{t("Story archive")}</span>
                <ChevronRight className="pk-st__chev h-4 w-4" aria-hidden />
              </Link>
            </div>
          )}
          {LINKS.some((l) => match(l.label)) && (
            <div className="pk-st__group">
              <p>{t("Help and about")}</p>
              {LINKS.filter((l) => match(l.label)).map(({ href, label, icon: Icon }) => {
                const mail = href.startsWith("mailto:");
                return mail ? (
                  <a key={label} href={href} className="pk-st__item">
                    <Icon className="h-[21px] w-[21px]" strokeWidth={1.7} aria-hidden />
                    <span>{t(label)}</span>
                    <ArrowUpRight className="pk-st__chev h-4 w-4" aria-hidden />
                  </a>
                ) : (
                  <Link key={label} href={href} className="pk-st__item">
                    <Icon className="h-[21px] w-[21px]" strokeWidth={1.7} aria-hidden />
                    <span>{t(label)}</span>
                    <ArrowUpRight className="pk-st__chev h-4 w-4" aria-hidden />
                  </Link>
                );
              })}
            </div>
          )}
          <div className="pk-st__out">
            <button
              type="button"
              className="pk-st__item is-out"
              onClick={async () => {
                await logout();
                router.push("/");
                router.refresh();
              }}
            >
              <LogOut className="h-[21px] w-[21px]" strokeWidth={1.7} aria-hidden />
              <span>{t("Log out")}</span>
            </button>
          </div>
        </nav>

        <section className="pk-st__pane" aria-labelledby="st-title">
          <div className="pk-st__panehead">
            <button type="button" className="pk-st__back pk-st__paneback" aria-label={t("All settings")} onClick={() => open(null)}>
              <ChevronLeft className="h-5 w-5" aria-hidden />
            </button>
            <h2 id="st-title">{t(TITLES[shown])}</h2>
          </div>
          <div className="pk-st__body">
            <Section section={shown} profile={profile} prefs={prefs} needsMigration={needsMigration} duesOwed={duesOwed} />
          </div>
        </section>
      </div>
    </PlayerShell>
  );
}

function Card({ title, children, foot }: { title?: string; children: ReactNode; foot?: ReactNode }) {
  return (
    <div className="pk-st__card">
      {title && <h3>{title}</h3>}
      {children}
      {foot}
    </div>
  );
}

function Section({
  section,
  profile,
  prefs,
  needsMigration,
  duesOwed,
}: {
  section: SettingsSection;
  profile: Profile;
  prefs: PlayerPreferences;
  needsMigration: boolean;
  duesOwed: number;
}) {
  const t = useT();
  const loc = usePlayerLocation();
  const { theme, setTheme } = useTheme();

  switch (section) {
    case "profile":
      return <EditProfileModal key="profile" profile={profile} section="profile" />;
    case "privacy":
      return <EditProfileModal key="privacy" profile={profile} section="privacy" />;
    case "football":
      return (
        <>
          <Card title={t("Your area")}>
            <button type="button" className="pk-st__row" onClick={loc?.open}>
              <MapPin className="h-5 w-5" aria-hidden />
              <span>
                <b>{t("Location")}</b>
                <small>{loc?.label ?? t("Not set")}</small>
              </span>
              <ChevronRight className="h-4 w-4" aria-hidden />
            </button>
          </Card>
          <FootballPreferences profile={profile} prefs={prefs} needsMigration={needsMigration} />
        </>
      );
    case "notifications":
      return (
        <Card title={t("What reaches you")}>
          <p>
            {t(
              "Friend requests, answers from groups, invites, booked matches and call ups land in Notifications as they happen, and dues waiting on you are counted there.",
            )}
          </p>
          <p className="pk-st__note">{t("Choosing which of these reach you is not built yet.")}</p>
        </Card>
      );
    case "blocked":
      return (
        <Card title={t("Nobody is blocked")}>
          <p>{t("Blocking a player is not built yet. If someone bothers you, tell support and we step in.")}</p>
          <Link href="/support" className="pk-kb pk-kb--soft pk-kb--sm pk-kb--noic pk-kb--nogo">
            <span className="pk-kb__t">{t("Contact support")}</span>
          </Link>
        </Card>
      );
    case "payments":
      return (
        <Card title={duesOwed > 0 ? t(`You owe ${formatBirr(duesOwed)}`) : t("Nothing owed")}>
          <p>{t("Your monthly dues, field bookings and receipts are kept in one place.")}</p>
          <Link href="/dashboard/player/payments" className="pk-kb pk-kb--primary pk-kb--sm pk-kb--noic pk-kb--nogo">
            <span className="pk-kb__t">{t("Open dues and payments")}</span>
          </Link>
        </Card>
      );
    case "appearance":
      return (
        <>
          <Card title={t("Appearance")}>
            <div className="pk-st__seg" role="group" aria-label={t("Theme")}>
              <button type="button" aria-pressed={theme === "light"} className={cn(theme === "light" && "is-on")} onClick={() => setTheme("light")}>
                {t("Light")}
              </button>
              <button type="button" aria-pressed={theme === "dark"} className={cn(theme === "dark" && "is-on")} onClick={() => setTheme("dark")}>
                {t("Dark")}
              </button>
            </div>
          </Card>
          <Card title={t("Language")}>
            <p>{t("Kuas Meda is in English for now.")}</p>
          </Card>
        </>
      );
  }
}
