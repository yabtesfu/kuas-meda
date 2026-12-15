"use client";

import Link from "next/link";
import { Mail } from "lucide-react";
import { LogoMark } from "@/components/logo";
import { SOCIAL_LINKS, SocialIcon } from "@/components/social-links";
import { useT } from "@/lib/i18n";

// public/player-home in black and white (baked in bw/), side by side and dissolved into each other.
const ART = ["picks", "payments", "upcoming", "bookings", "applications"];

const LINKS = [
  { href: "/fields", label: "Browse fields" },
  { href: "/groups", label: "Open groups" },
  { href: "/profile", label: "My profile" },
  { href: "/settings", label: "Settings" },
  { href: "/about", label: "About" },
];

// The player's footer: faint photos fading in from the page, the links listed under
// the logo, KUAS MEDA as fog over a blurred haze, then the actions and the legal line.
export function PlayerFooter() {
  const t = useT();
  return (
    <footer className="pk-foot2">
      <span aria-hidden className="pk-foot2__art">
        {ART.map((name) => (
          <span key={name} className={`is-${name}`} style={{ backgroundImage: `url(/player-home/bw/${name}.webp)` }} />
        ))}
      </span>
      <div className="pk-foot2__grid">
        <div className="pk-foot2__nav">
          <Link href="/dashboard/player" className="pk-foot2__brand notranslate" translate="no" aria-label={t("Kuas Meda home")}>
            <LogoMark className="h-9 w-9" idPrefix="pk-foot" />
            <span>
              Kuas<b>Meda</b>
            </span>
          </Link>
          <nav aria-label={t("Footer")}>
            <ul className="pk-foot2__links">
              {LINKS.map((l) => (
                <li key={l.href}>
                  <Link href={l.href}>{t(l.label)}</Link>
                </li>
              ))}
            </ul>
          </nav>
        </div>
        <span aria-hidden className="pk-foot2__word" data-text="KUAS MEDA">
          KUAS MEDA
        </span>
        <div className="pk-foot2__right">
          <div className="pk-foot2__acts">
            <Link href="/support" className="pk-glass">
              {t("Help center")}
              <span aria-hidden>↗</span>
            </Link>
            <a href="mailto:ethiookuasmeda@gmail.com" className="pk-glass is-solid">
              {t("Get in touch")}
              <span aria-hidden>↗</span>
            </a>
          </div>
          <p className="pk-foot2__tag">{t("Fair slots for every pitch in Addis Ababa")}</p>
          <a href="mailto:ethiookuasmeda@gmail.com" className="pk-foot2__mail">
            ethiookuasmeda@gmail.com
          </a>
          <ul aria-label={t("Kuas Meda on social media")} className="pk-foot2__social">
            {SOCIAL_LINKS.map((s) => (
              <li key={s.key}>
                <a href={s.href} aria-label={s.label} title={s.label} {...(s.key === "email" ? {} : { target: "_blank", rel: "noopener noreferrer" })}>
                  {s.key === "email" ? <Mail aria-hidden /> : <SocialIcon name={s.key} />}
                </a>
              </li>
            ))}
          </ul>
        </div>
      </div>
      <p className="pk-foot2__legal">
        <span>© 2026 Kuas Meda</span>
        <Link href="/privacy">{t("Privacy")}</Link>
        <Link href="/terms">{t("Terms")}</Link>
      </p>
    </footer>
  );
}
