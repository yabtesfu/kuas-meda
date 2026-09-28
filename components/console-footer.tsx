"use client";

import Link from "next/link";
import { Instagram, Mail, MapPin } from "lucide-react";
import { LogoMark } from "@/components/logo";
import { useLanguage } from "@/lib/i18n";

export const CONTACT_EMAIL = "ethiookuasmeda@gmail.com";

/**
 * The band that closes every console page, edge to edge under the rail and
 * the body. Navy in both themes, the one surface the brand keeps constant.
 * `href` is the console's own home, where the wordmark leads.
 */
export function ConsoleFooter({ href }: { href: string }) {
  const { t } = useLanguage();
  return (
    <footer className="pk-footbar">
      <div>
        <Link href={href} className="pk-footbar__brand notranslate" translate="no">
          <span>
            <LogoMark className="h-[34px] w-[34px]" idPrefix="console-foot" />
          </span>
          <span className="pk-footbar__word">
            Kuas<span className="text-[var(--kx-pitch-light)]">Meda</span>
          </span>
        </Link>
        <p className="pk-footbar__line">
          © 2026 Kuas Meda. · {t("All rights reserved.", "መብቱ በህግ የተጠበቀ ነው።")}
        </p>
      </div>
      <div className="pk-footbar__end">
        <div className="pk-footbar__social">
          <a
            href="https://maps.google.com/?q=Addis+Ababa"
            target="_blank"
            rel="noopener"
            aria-label="Google Maps"
            title="Google Maps"
          >
            <MapPin className="h-[18px] w-[18px]" />
          </a>
          <a
            href="https://www.google.com/search?q=Kuas+Meda+site%3Akuas-meda.yabtesfu.workers.dev"
            target="_blank"
            rel="noopener"
            aria-label={t("Kuas Meda on Google", "Kuas Meda በጉግል ላይ")}
            title={t("Kuas Meda on Google", "Kuas Meda በጉግል ላይ")}
          >
            <GoogleGlyph />
          </a>
          <a
            href="https://www.instagram.com/kuas.meda/"
            target="_blank"
            rel="noopener"
            aria-label="Instagram"
            title="@kuas.meda"
          >
            <Instagram className="h-[18px] w-[18px]" />
          </a>
          <a href={`mailto:${CONTACT_EMAIL}`} aria-label="Email" title={CONTACT_EMAIL}>
            <Mail className="h-[18px] w-[18px]" />
          </a>
        </div>
        <p className="pk-footbar__built">{t("Built for Addis Ababa.", "ለአዲስ አበባ የተሰራ።")}</p>
      </div>
    </footer>
  );
}

/** Google's G in one ink, since lucide carries no brand marks. */
function GoogleGlyph() {
  return (
    <svg viewBox="0 0 24 24" width="18" height="18" fill="currentColor" aria-hidden>
      <path d="M12 10.2v3.9h5.5c-.25 1.4-1.65 4.1-5.5 4.1-3.3 0-6-2.75-6-6.15S8.7 5.9 12 5.9c1.9 0 3.15.8 3.85 1.5l2.65-2.55C16.8 3.25 14.6 2.2 12 2.2 6.6 2.2 2.2 6.6 2.2 12s4.4 9.8 9.8 9.8c5.65 0 9.4-3.95 9.4-9.55 0-.65-.05-1.15-.15-1.65z" />
    </svg>
  );
}
