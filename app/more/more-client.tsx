"use client";

import Link from "next/link";
import type { CSSProperties, ReactNode } from "react";
import {
  Archive,
  ArrowRight,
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
  Wallet,
  type LucideIcon,
} from "lucide-react";
import { PlayerPageHead, PlayerShell } from "@/components/player/player-shell";
import { usePlayerLocation } from "@/components/player/player-location";
import { DisplayTitle } from "@/components/display-title";
import { LogoutButton } from "@/components/logout-button";
import { useTheme } from "@/components/theme-provider";
import { SocialIcon, SOCIAL_LINKS } from "@/components/social-links";
import { SKILL_LABEL } from "@/components/group-card";
import { CONTACT_EMAIL } from "@/components/console-footer";
import { useT } from "@/lib/i18n";
import { cn, initials } from "@/lib/utils";
import type { Profile } from "@/types/database";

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

export function MoreClient({
  profile,
  attendancePct,
  matchesPlayed,
  duesOwed,
  notifCount,
  unreadMessages,
  friendRequests,
}: {
  profile: Profile;
  attendancePct: number;
  matchesPlayed: number;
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

  return (
    <PlayerShell
      profile={profile}
      duesOwed={duesOwed}
      notifCount={notifCount}
      unreadMessages={unreadMessages}
      friendRequests={friendRequests}
      title="More"
    >
      <PlayerPageHead eyebrow={t("Account, community and help")} title={t("More")} phoneAccount />

      <Link href="/profile" className="pk-mo__me">
        <span className="pk-mo__avatar">
          {profile.avatar_url ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={profile.avatar_url} alt="" />
          ) : (
            initials(profile.full_name)
          )}
        </span>
        <span className="pk-mo__who">
          <DisplayTitle as="span" text={profile.full_name} className="pk-mo__name" />
          <span className="pk-mo__line">
            {handle}
            {profile.skill_level && <span className="pk-mo__level">{t(SKILL_LABEL[profile.skill_level] ?? profile.skill_level)}</span>}
            {matchesPlayed > 0 ? t(`${attendancePct}% on time`) : t("No matches yet")}
          </span>
        </span>
        <span className="pk-mo__view">
          {t("View profile")}
          <ArrowRight className="h-4 w-4" aria-hidden />
        </span>
      </Link>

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
          <Row href="/dashboard/player/payments" icon={Wallet} hue="amber" label={t("Payments")} sub={t("Dues and bookings")} />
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
    </PlayerShell>
  );
}
