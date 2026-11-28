"use client";

import Link from "next/link";
import { useState, type CSSProperties, type ReactNode } from "react";
import {
  Archive,
  ChevronRight,
  FileText,
  Info,
  LifeBuoy,
  LogOut,
  MapPin,
  ShieldCheck,
  SunMoon,
  Trophy,
  UserRound,
  Users,
  type LucideIcon,
} from "lucide-react";
import { PlayerPageHead, PlayerShell } from "@/components/player/player-shell";
import { usePlayerLocation } from "@/components/player/player-location";
import { DisplayTitle } from "@/components/display-title";
import { LogoutButton } from "@/components/logout-button";
import { useTheme } from "@/components/theme-provider";
import { SocialIcon, SOCIAL_LINKS } from "@/components/social-links";
import { CONTACT_EMAIL } from "@/components/console-footer";
import { useT } from "@/lib/i18n";
import { cn } from "@/lib/utils";
import type { PlayerPreferences, Profile } from "@/types/database";
import { FootballPreferences } from "./football-preferences";

/** Row kinds by hue, as RGB triples for --row-hue. */
const HUE = { green: "34, 197, 94", sky: "56, 189, 248", violet: "167, 139, 250", amber: "245, 158, 11" } as const;
type Hue = keyof typeof HUE | "plain";

function RowIcon({ hue, children }: { hue: Hue; children: ReactNode }) {
  return (
    <span
      className={cn("pk-mo__ico", hue === "plain" && "is-plain")}
      style={hue === "plain" ? undefined : ({ "--row-hue": HUE[hue] } as CSSProperties)}
    >
      {children}
    </span>
  );
}

function Row({
  href,
  icon: Icon,
  glyph,
  hue,
  label,
  sub,
  external = false,
}: {
  href: string;
  icon?: LucideIcon;
  glyph?: ReactNode;
  hue: Hue;
  label: string;
  sub?: string;
  external?: boolean;
}) {
  const body = (
    <>
      <RowIcon hue={hue}>{Icon ? <Icon className="h-5 w-5" /> : glyph}</RowIcon>
      <span className="pk-mo__text">
        <b>{label}</b>
        {sub && <small>{sub}</small>}
      </span>
      <ChevronRight className="pk-mo__chev h-4 w-4" aria-hidden />
    </>
  );
  return external ? (
    <a href={href} target="_blank" rel="noopener" className="pk-mo__item">
      {body}
    </a>
  ) : (
    <Link href={href} className="pk-mo__item">
      {body}
    </Link>
  );
}

export type SettingsTab = "account" | "football";

export function SettingsClient({
  profile,
  prefs,
  needsMigration,
  initialTab,
  duesOwed,
  notifCount,
  unreadMessages,
  friendRequests,
}: {
  profile: Profile;
  prefs: PlayerPreferences;
  needsMigration: boolean;
  initialTab: SettingsTab;
  duesOwed: number;
  notifCount: number;
  unreadMessages: number;
  friendRequests: number;
}) {
  const t = useT();
  const loc = usePlayerLocation();
  const { theme, setTheme } = useTheme();
  const handle = profile.username ? `@${profile.username}` : profile.full_name;
  const social = (key: string) => SOCIAL_LINKS.find((l) => l.key === key)!.href;
  const [tab, setTab] = useState<SettingsTab>(initialTab);
  const pick = (next: SettingsTab) => {
    setTab(next);
    const url = new URL(window.location.href);
    if (next === "account") url.searchParams.delete("tab");
    else url.searchParams.set("tab", next);
    window.history.replaceState(null, "", url);
  };

  return (
    <PlayerShell
      profile={profile}
      duesOwed={duesOwed}
      notifCount={notifCount}
      unreadMessages={unreadMessages}
      friendRequests={friendRequests}
      title="Settings"
    >
      <PlayerPageHead eyebrow={t("Account, preferences and help")} title={t("Settings")} phoneAccount />

      <div className="pk-set__tabs" role="tablist" aria-label={t("Settings sections")}>
        {(
          [
            ["account", t("Account")],
            ["football", t("Football preferences")],
          ] as [SettingsTab, string][]
        ).map(([key, label]) => (
          <button key={key} type="button" role="tab" aria-selected={tab === key} className={cn(tab === key && "is-on")} onClick={() => pick(key)}>
            {label}
          </button>
        ))}
      </div>

      {tab === "football" && <FootballPreferences profile={profile} prefs={prefs} needsMigration={needsMigration} />}

      {tab === "account" && (
      <>

      <div className="pk-mo__cols">
        <section className="pk-mo__card" aria-labelledby="mo-account">
          <DisplayTitle as="h2" id="mo-account" text={t("Your account")} className="pk-mo__title" />
          <Row href="/profile?edit=1" icon={UserRound} hue="green" label={t("Edit profile")} sub={t("Photo, name, privacy and password")} />
          <button type="button" className="pk-mo__item" onClick={loc?.open}>
            <RowIcon hue="sky">
              <MapPin className="h-5 w-5" />
            </RowIcon>
            <span className="pk-mo__text">
              <b>{t("Change location")}</b>
              {loc?.label && <small>{loc.label}</small>}
            </span>
            <ChevronRight className="pk-mo__chev h-4 w-4" aria-hidden />
          </button>
          <Row href="/profile/archive" icon={Archive} hue="plain" label={t("Archive")} sub={t("Your past stories")} />
          <div className="pk-mo__item is-static">
            <RowIcon hue="violet">
              <SunMoon className="h-5 w-5" />
            </RowIcon>
            <span className="pk-mo__text" id="mo-appearance">
              <b>{t("Appearance")}</b>
            </span>
            <span className="pk-mo__seg" role="group" aria-labelledby="mo-appearance">
              <button type="button" aria-pressed={theme === "light"} onClick={() => setTheme("light")}>
                {t("Light")}
              </button>
              <button type="button" aria-pressed={theme === "dark"} onClick={() => setTheme("dark")}>
                {t("Dark")}
              </button>
            </span>
          </div>
        </section>

        <section className="pk-mo__card" aria-labelledby="mo-community">
          <DisplayTitle as="h2" id="mo-community" text={t("Community")} className="pk-mo__title" />
          <Row href="/groups" icon={Users} hue="green" label={t("Find an open group")} sub={t("Join a weekly game near you")} />
          <Row href="/network?view=events" icon={Trophy} hue="amber" label={t("Events")} sub={t("Open matches that need players")} />
          <Row href={social("instagram")} glyph={<SocialIcon name="instagram" className="h-5 w-5" />} hue="violet" label="Instagram" external />
          <Row href={social("telegram")} glyph={<SocialIcon name="telegram" className="h-5 w-5" />} hue="sky" label="Telegram" external />
        </section>

        <section className="pk-mo__card" aria-labelledby="mo-help">
          <DisplayTitle as="h2" id="mo-help" text={t("Help and legal")} className="pk-mo__title" />
          <Row href="/support" icon={LifeBuoy} hue="green" label={t("Support")} sub={t("Mon to Sat, 8:00 to 20:00 EAT")} />
          <Row href="/about" icon={Info} hue="sky" label={t("About Kuas Meda")} />
          <Row href="/privacy" icon={ShieldCheck} hue="plain" label={t("Privacy")} />
          <Row href="/terms" icon={FileText} hue="plain" label={t("Terms")} />
        </section>
      </div>

      <div className="pk-mo__out">
        <span className="pk-mo__text">
          <b>{t(`Signed in as ${handle}`)}</b>
          <small>
            {t("Contact us at")} <a href={`mailto:${CONTACT_EMAIL}`}>{CONTACT_EMAIL}</a>
          </small>
        </span>
        <LogoutButton variant="ghost" className="pk-btn pk-btn--danger pk-mo__logout">
          <LogOut className="h-4 w-4" aria-hidden />
          {t("Log out")}
        </LogoutButton>
      </div>
      </>
      )}
    </PlayerShell>
  );
}
