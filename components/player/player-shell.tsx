"use client";

// ---------------------------------------------------------------------------
// PlayerShell - the player console chrome from the "Player Overview" artboard.
//
// Left: the logo sits on the canvas, always visible, and under it a rounded
// panel that fits its own content: the seven sections, then Support, About
// us, Contact us and Log out. Top: a search box, the sun and moon switch, the
// language toggle, the settings gear, notifications and the "Hello, name"
// chip. Below 1060px the rail hides and a bottom tab bar takes over.
//
// The page title is not drawn. The Anton headline inside the page carries the
// name, so the header stays the same band on every route.
// ---------------------------------------------------------------------------

import Link from "next/link";
import { useEffect, useRef, useState, type ReactNode } from "react";
import { usePathname, useRouter } from "next/navigation";
import {
  Archive,
  Bell,
  ChevronDown,
  Info,
  Instagram,
  Languages,
  LifeBuoy,
  LogOut,
  Mail,
  MapPin,
  Moon,
  Search,
  Settings,
  Sun,
} from "lucide-react";
import { LogoMark } from "@/components/logo";
import { LogoutButton } from "@/components/logout-button";
import { playerNav } from "@/lib/nav";
import { useLanguage } from "@/lib/i18n";
import { useTheme } from "@/components/theme-provider";
import { cn, formatBirr, initials as toInitials } from "@/lib/utils";
import type { Profile } from "@/types/database";

const CONTACT_EMAIL = "ethiookuasmeda@gmail.com";

export function PlayerShell({
  profile,
  duesOwed,
  notifCount,
  title,
  titleAm,
  search = true,
  dues = false,
  chip = "hello",
  themeControl = "switch",
  settings = true,
  children,
}: {
  profile: Profile;
  duesOwed: number;
  notifCount: number;
  /** Names the page for assistive tech only; nothing in the header draws it. */
  title?: string;
  titleAm?: string;
  search?: boolean;
  /** The dues pill with "Pay dues". Off by default: dues live on their own page. */
  dues?: boolean;
  /** "hello" greets by first name, "handle" shows @username. */
  chip?: "handle" | "hello";
  /** "switch" is the sun and moon pair from the artboard. */
  themeControl?: "icon" | "switch";
  /** The gear, which opens the profile with the edit dialog already up. */
  settings?: boolean;
  children: ReactNode;
}) {
  const pathname = usePathname();
  const router = useRouter();
  const { lang, toggle: toggleLang, t } = useLanguage();
  const { theme, toggle: toggleTheme } = useTheme();
  const [query, setQuery] = useState("");

  // The "Me" menu on the account chip, LinkedIn style.
  const [meOpen, setMeOpen] = useState(false);
  const meRef = useRef<HTMLDivElement>(null);
  useEffect(() => setMeOpen(false), [pathname]);
  useEffect(() => {
    if (!meOpen) return;
    const onDown = (e: MouseEvent) => {
      if (meRef.current && !meRef.current.contains(e.target as Node)) setMeOpen(false);
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setMeOpen(false);
    };
    document.addEventListener("mousedown", onDown);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("mousedown", onDown);
      document.removeEventListener("keydown", onKey);
    };
  }, [meOpen]);

  // Longest matching href wins, so Home doesn't glow on every subpage.
  const activeHref = playerNav.reduce<string | null>((best, item) => {
    const owns = pathname === item.href || pathname.startsWith(`${item.href}/`);
    if (!owns) return best;
    return best && best.length >= item.href.length ? best : item.href;
  }, null);

  const handle = profile.username ? `@${profile.username}` : profile.full_name;
  const firstName = profile.full_name.trim().split(/\s+/)[0];
  const initials = toInitials(profile.full_name);
  const onProfile = pathname.startsWith("/profile");
  const bottomNav = playerNav.filter(
    (n) => !["/applications", "/dashboard/player/payments"].includes(n.href),
  );

  return (
    <div className="pk">
      <div className="pk-row">
      <div className="pk-sidewrap">
        <Link href="/dashboard/player" className="pk-brand notranslate" translate="no">
          <LogoMark className="pk-brand__mark" idPrefix="pk-rail" />
          <span className="pk-brand__word">
            Kuas<span className="text-[var(--kx-pitch-light)]">Meda</span>
          </span>
        </Link>

        <aside className="pk-side">
          <nav className="pk-nav">
            {playerNav.map((item) => {
              const Icon = item.icon;
              const active = item.href === activeHref;
              const label = t(item.label, item.labelAm);
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  title={label}
                  aria-current={active ? "page" : undefined}
                  className={cn("pk-nav__link", active && "is-active")}
                >
                  <span className="pk-nav__icon">
                    <Icon className="h-5 w-5" />
                  </span>
                  <span className="pk-nav__label">{label}</span>
                </Link>
              );
            })}
          </nav>

          <div className="pk-side__foot">
            <Link href="/support" title={t("Support", "ድጋፍ")} className="pk-nav__link">
              <span className="pk-nav__icon">
                <LifeBuoy className="h-5 w-5" />
              </span>
              <span className="pk-nav__label">{t("Support", "ድጋፍ")}</span>
            </Link>
            <Link href="/about" title={t("About us", "ስለ እኛ")} className="pk-nav__link">
              <span className="pk-nav__icon">
                <Info className="h-5 w-5" />
              </span>
              <span className="pk-nav__label">{t("About us", "ስለ እኛ")}</span>
            </Link>
            <a href={`mailto:${CONTACT_EMAIL}`} title={t("Contact us", "ያግኙን")} className="pk-nav__link">
              <span className="pk-nav__icon">
                <Mail className="h-5 w-5" />
              </span>
              <span className="pk-nav__label">{t("Contact us", "ያግኙን")}</span>
            </a>
            <LogoutButton variant="ghost" className="pk-nav__link pk-nav__link--out">
              <span className="pk-nav__icon">
                <LogOut className="h-5 w-5" />
              </span>
              <span className="pk-nav__label">{t("Log out", "ይውጡ")}</span>
            </LogoutButton>
            <p className="pk-side__mail">{CONTACT_EMAIL}</p>
          </div>
        </aside>
      </div>

      <div className="pk-body">
        <header className={cn("pk-header", search && "pk-header--wide")}>
          {search && (
            <form
              role="search"
              className="pk-search"
              onSubmit={(e) => {
                e.preventDefault();
                const q = query.trim();
                router.push(q ? `/fields?q=${encodeURIComponent(q)}` : "/fields");
              }}
            >
              <input
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder={t("Search fields, groups", "ሜዳዎች፣ ቡድኖች ይፈልጉ")}
                aria-label={t("Search fields, groups", "ሜዳዎች፣ ቡድኖች ይፈልጉ")}
              />
              <button type="submit" aria-label={t("Search", "ይፈልጉ")}>
                <Search className="h-[15px] w-[15px]" strokeWidth={2.5} />
              </button>
            </form>
          )}

          <div className="pk-header__end">
            {dues && (
              <div className="pk-dues">
                <span className="pk-dues__value">{formatBirr(duesOwed)}</span>
                <Link href="/dashboard/player/payments" className="pk-btn pk-btn--primary pk-btn--sm">
                  {t("Pay dues", "ክፍያ ይክፈሉ")}
                </Link>
              </div>
            )}

            {themeControl === "switch" ? (
              <button
                type="button"
                onClick={toggleTheme}
                className="pk-themeswitch"
                aria-label={t("Toggle light or dark theme", "ብርሃን ወይም ጨለማ ገጽታ ቀይር")}
              >
                <span className={cn("pk-themeswitch__half", theme === "light" && "is-on")}>
                  <Sun className="h-[13px] w-[13px]" />
                </span>
                <span className={cn("pk-themeswitch__half", theme === "dark" && "is-on")}>
                  <Moon className="h-[13px] w-[13px]" />
                </span>
              </button>
            ) : (
              <button
                type="button"
                onClick={toggleTheme}
                className="pk-iconbtn"
                aria-label={t("Toggle light or dark theme", "ብርሃን ወይም ጨለማ ገጽታ ቀይር")}
              >
                <Sun className="hidden h-4 w-4 dark:block" />
                <Moon className="h-4 w-4 dark:hidden" />
              </button>
            )}

            <button
              type="button"
              onClick={toggleLang}
              translate="no"
              className="pk-pill-btn notranslate"
              aria-label={lang === "am" ? "Switch to English" : "ወደ አማርኛ ቀይር"}
            >
              EN / አማ
            </button>

            {settings && (
              <Link
                href="/profile?edit=1"
                className="pk-iconbtn pk-iconbtn--bare"
                aria-label={t("Account settings", "የመለያ ቅንብሮች")}
              >
                <Settings className="h-[18px] w-[18px]" />
              </Link>
            )}

            <Link
              href={duesOwed > 0 ? "/dashboard/player/payments" : "/applications"}
              className={cn("pk-iconbtn", settings && "pk-iconbtn--bare")}
              aria-label={t("Notifications", "ማሳወቂያዎች")}
            >
              <Bell className="h-4 w-4" />
              {notifCount > 0 && <span className="pk-iconbtn__badge">{notifCount}</span>}
            </Link>

            <div ref={meRef} className="pk-me">
              <button
                type="button"
                onClick={() => setMeOpen((v) => !v)}
                aria-haspopup="menu"
                aria-expanded={meOpen}
                className={cn(
                  "pk-chip",
                  chip === "hello" && "pk-chip--hello",
                  (onProfile || meOpen) && "pk-chip--on",
                )}
              >
                <span className="pk-chip__avatar">
                  {profile.avatar_url ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img src={profile.avatar_url} alt="" />
                  ) : (
                    initials
                  )}
                </span>
                <span className="pk-chip__name">
                  {chip === "hello" ? t(`Hello, ${firstName}`, `ሰላም፣ ${firstName}`) : t("Me", "እኔ")}
                </span>
                <ChevronDown
                  className={cn(
                    "h-[13px] w-[13px] text-[var(--pk-faint)] transition-transform duration-200",
                    meOpen && "rotate-180",
                  )}
                />
              </button>

              {meOpen && (
                <div className="pk-me__menu" role="menu" aria-label={t("Account menu", "የመለያ ምናሌ")}>
                  <div className="pk-me__head">
                    <span className="pk-me__avatar">
                      {profile.avatar_url ? (
                        // eslint-disable-next-line @next/next/no-img-element
                        <img src={profile.avatar_url} alt="" />
                      ) : (
                        initials
                      )}
                    </span>
                    <div className="min-w-0">
                      <p className="pk-me__name">{profile.full_name}</p>
                      <p className="pk-me__sub">
                        {t("Player", "ተጫዋች")} · {handle}
                      </p>
                    </div>
                  </div>
                  <Link
                    href="/profile"
                    role="menuitem"
                    className="pk-me__view"
                    onClick={() => setMeOpen(false)}
                  >
                    {t("View profile", "መገለጫ ይመልከቱ")}
                  </Link>

                  <p className="pk-me__sect">{t("Account", "መለያ")}</p>
                  <Link
                    href="/profile?edit=1"
                    role="menuitem"
                    className="pk-me__item"
                    onClick={() => setMeOpen(false)}
                  >
                    <Settings />
                    {t("Settings", "ቅንብሮች")}
                  </Link>
                  <Link
                    href="/profile/archive"
                    role="menuitem"
                    className="pk-me__item"
                    onClick={() => setMeOpen(false)}
                  >
                    <Archive />
                    {t("Archive", "ማህደር")}
                  </Link>
                  <Link
                    href="/support"
                    role="menuitem"
                    className="pk-me__item"
                    onClick={() => setMeOpen(false)}
                  >
                    <LifeBuoy />
                    {t("Support", "ድጋፍ")}
                  </Link>
                  <button type="button" role="menuitem" className="pk-me__item" onClick={toggleLang}>
                    <Languages />
                    {t("Language", "ቋንቋ")}
                    <span className="pk-me__langtag">{lang === "am" ? "አማ" : "EN"}</span>
                  </button>

                  <div className="pk-me__rule" />
                  <LogoutButton
                    variant="ghost"
                    className="pk-me__item pk-me__item--out"
                    onLoggedOut={() => setMeOpen(false)}
                  >
                    <LogOut />
                    {t("Sign out", "ዘግተው ይውጡ")}
                  </LogoutButton>
                </div>
              )}
            </div>
          </div>
        </header>

        <main className="pk-main" aria-label={title ? t(title, titleAm ?? title) : undefined}>
          {children}
        </main>
      </div>
      </div>

      <ConsoleFooter />

      <nav aria-label={t("Player sections", "የተጫዋች ክፍሎች")} className="pk-bottomnav">
        {bottomNav.map((item) => {
          const Icon = item.icon;
          const active = item.href === activeHref;
          return (
            <Link
              key={item.href}
              href={item.href}
              aria-current={active ? "page" : undefined}
              className={cn("pk-bottomnav__link", active && "is-active")}
            >
              <Icon className="h-5 w-5" />
              <span>{t(item.mobileLabel ?? item.label, item.mobileLabelAm ?? item.labelAm)}</span>
            </Link>
          );
        })}
      </nav>
    </div>
  );
}

/** The five sparkles scattered over the hero banner. */
export function HeroSparks() {
  const star = "M12 2l1.8 6.2L20 10l-6.2 1.8L12 18l-1.8-6.2L4 10l6.2-1.8z";
  const sparks: { w: number; o: number; top?: string; left?: string; right?: string; bottom?: string }[] = [
    { w: 16, top: "2.2rem", left: "9%", o: 0.9 },
    { w: 10, top: "5.5rem", left: "20%", o: 0.6 },
    { w: 14, top: "3rem", right: "12%", o: 0.85 },
    { w: 9, top: "7rem", right: "22%", o: 0.55 },
    { w: 8, bottom: "5rem", left: "33%", o: 0.45 },
  ];
  return (
    <>
      {sparks.map((s, i) => (
        <svg
          key={i}
          viewBox="0 0 24 24"
          width={s.w}
          height={s.w}
          className="pk-spark"
          style={{ top: s.top, left: s.left, right: s.right, bottom: s.bottom, opacity: s.o }}
          aria-hidden
        >
          <path d={star} />
        </svg>
      ))}
    </>
  );
}

/**
 * The Anton headline that opens every player page, with room on the right for
 * the page's own controls. Uppercase editorial is the brand's only Anton tier,
 * and lang="tr" is what gives Turkish shaping rules the dotted capital I.
 */
export function PlayerPageHead({
  title,
  actions,
}: {
  title: string;
  actions?: ReactNode;
}) {
  return (
    <div className="pk-pagehead">
      <h2 lang="tr" className="pk-pagehead__title">
        {title}
      </h2>
      {actions && <div className="pk-pagehead__actions">{actions}</div>}
    </div>
  );
}

/**
 * The band that closes every console page, edge to edge under the rail and
 * the body. Navy in both themes, the one surface the brand keeps constant.
 */
function ConsoleFooter() {
  const { t } = useLanguage();
  return (
    <footer className="pk-footbar">
      <div>
        <Link href="/dashboard/player" className="pk-footbar__brand notranslate" translate="no">
          <span>
            <LogoMark className="h-[34px] w-[34px]" idPrefix="pk-foot" />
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
            href="https://www.google.com/search?q=Kuas+Meda+site%3Akuas-meda.vercel.app"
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
