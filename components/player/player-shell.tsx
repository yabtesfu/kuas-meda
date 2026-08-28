"use client";

// ---------------------------------------------------------------------------
// PlayerShell - the player console chrome from the "Player Overview" /
// "Player Profile" artboards.
//
// Left: a 78px icon rail that a toggle opens to 248px (the choice sticks in
// localStorage). Overview gets the "Find a game tonight" promo card when the
// rail is open. Top: the page title, an optional search box, then the dues
// pill with "Pay dues", the language toggle, theme, notifications, and the
// account chip. Below 1060px the rail hides and a bottom tab bar takes over.
//
// Two header dressings, one shell. The overview runs the wide search box, the
// sun and moon switch, the settings gear and a "Hello, name" chip; every other
// page runs the compact title, the dues pill and the handle chip.
// ---------------------------------------------------------------------------

import Link from "next/link";
import { useEffect, useRef, useState, type ReactNode } from "react";
import { usePathname, useRouter } from "next/navigation";
import {
  Archive,
  ArrowRight,
  Bell,
  ChevronDown,
  Info,
  Languages,
  LifeBuoy,
  LogOut,
  Mail,
  Menu,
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

const SIDE_KEY = "km-player-side";
const CONTACT_EMAIL = "ethiookuasmeda@gmail.com";

export function PlayerShell({
  profile,
  duesOwed,
  notifCount,
  title,
  titleAm,
  search = false,
  promo = false,
  dues = true,
  chip = "handle",
  themeControl = "icon",
  settings = false,
  children,
}: {
  profile: Profile;
  duesOwed: number;
  notifCount: number;
  /** Page title in the header. */
  title?: string;
  titleAm?: string;
  search?: boolean;
  /** "Find a game tonight" card in the open rail (overview only). */
  promo?: boolean;
  /** The dues pill with "Pay dues". Off on the overview, where dues are a tile. */
  dues?: boolean;
  /** "handle" shows @username, "hello" greets by first name (overview). */
  chip?: "handle" | "hello";
  /** "switch" is the sun and moon pair from the overview artboard. */
  themeControl?: "icon" | "switch";
  /** The gear, which opens the profile with the edit dialog already up. */
  settings?: boolean;
  children: ReactNode;
}) {
  const pathname = usePathname();
  const router = useRouter();
  const { lang, toggle: toggleLang, t } = useLanguage();
  const { theme, toggle: toggleTheme } = useTheme();
  const [open, setOpen] = useState(false);
  const [hovering, setHovering] = useState(false);
  const [query, setQuery] = useState("");
  // The rail opens while the pointer rests on it and stays open when pinned.
  const expanded = open || hovering;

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

  useEffect(() => {
    try {
      setOpen(localStorage.getItem(SIDE_KEY) === "open");
    } catch {
      /* no storage: stay collapsed */
    }
  }, []);
  const toggleSide = () => {
    setOpen((v) => {
      try {
        localStorage.setItem(SIDE_KEY, v ? "closed" : "open");
      } catch {
        /* ignore */
      }
      return !v;
    });
  };

  // Longest matching href wins, so Overview doesn't glow on every subpage.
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
      <aside
        className={cn("pk-side", expanded && "pk-side--open")}
        onMouseEnter={() => setHovering(true)}
        onMouseLeave={() => setHovering(false)}
      >
        <button
          type="button"
          onClick={toggleSide}
          aria-label={t("Toggle navigation", "አሰሳን ቀያይር")}
          aria-expanded={expanded}
          className="pk-side__toggle"
        >
          <Menu className="h-[17px] w-[17px]" />
        </button>

        <Link href="/dashboard/player" className="pk-side__brand notranslate" translate="no">
          <LogoMark className="h-[30px] w-[30px] shrink-0" idPrefix="pk-rail" />
          <span className="pk-side__word">
            Kuas<span className="text-[var(--kx-pitch-light)]">Meda</span>
          </span>
        </Link>

        {promo && (
          <Link href="/groups" className="pk-side__promo">
            <p className="pk-side__promo-title">{t("Find a game tonight", "ዛሬ ማታ ጨዋታ ያግኙ")}</p>
            <p className="pk-side__promo-sub">
              {t("Open groups near you have free slots.", "በአቅራቢያዎ ያሉ ክፍት ቡድኖች ነጻ ቦታ አላቸው።")}
            </p>
            <span className="pk-side__promo-arrow">
              <ArrowRight className="h-3.5 w-3.5" />
            </span>
          </Link>
        )}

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
                  <Icon className="h-4 w-4" />
                </span>
                <span className="pk-nav__label">{label}</span>
              </Link>
            );
          })}
        </nav>

        <div className="pk-side__foot">
          <Link href="/support" title={t("Support", "ድጋፍ")} className="pk-nav__link">
            <span className="pk-nav__icon">
              <LifeBuoy className="h-4 w-4" />
            </span>
            <span className="pk-nav__label">{t("Support", "ድጋፍ")}</span>
          </Link>
          <Link href="/about" title={t("About us", "ስለ እኛ")} className="pk-nav__link">
            <span className="pk-nav__icon">
              <Info className="h-4 w-4" />
            </span>
            <span className="pk-nav__label">{t("About us", "ስለ እኛ")}</span>
          </Link>
          <a href={`mailto:${CONTACT_EMAIL}`} title={t("Contact us", "ያግኙን")} className="pk-nav__link">
            <span className="pk-nav__icon">
              <Mail className="h-4 w-4" />
            </span>
            <span className="pk-nav__label">{t("Contact us", "ያግኙን")}</span>
          </a>
          <LogoutButton
            variant="ghost"
            className={cn(
              "pk-nav__link h-auto rounded-[0.7rem] px-3 py-[0.55rem] text-[0.82rem] font-semibold text-[var(--pk-muted)] hover:bg-[var(--pk-hover)] hover:text-[var(--pk-green)]",
              open ? "justify-start" : "justify-center",
            )}
          >
            <span className="pk-nav__icon">
              <LogOut className="h-4 w-4" />
            </span>
            <span className="pk-nav__label">{t("Log out", "ይውጡ")}</span>
          </LogoutButton>
          <p className="pk-side__mail">{CONTACT_EMAIL}</p>
        </div>
      </aside>

      <div className="pk-body">
        <header className={cn("pk-header", search && "pk-header--wide")}>
          {title && (
            <h1 className={cn("pk-header__title", search && "pk-header__title--lg")}>
              {t(title, titleAm ?? title)}
            </h1>
          )}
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

        <main className="pk-main">{children}</main>
      </div>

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

/** The slim navy band that closes every player page, cut from the site footer. */
export function PlayerFootNote() {
  const { t } = useLanguage();
  return (
    <footer className="pk-footbar">
      <p className="pk-footbar__line">
        <span>© 2026 <strong>Kuas Meda</strong>.</span>
        <span aria-hidden>·</span>
        <span>{t("All rights reserved.", "መብቱ በህግ የተጠበቀ ነው።")}</span>
        <span aria-hidden>·</span>
        <span>{t("Built for Addis Ababa.", "ለአዲስ አበባ የተሰራ።")}</span>
      </p>
      <a className="pk-footbar__mail" href={`mailto:${CONTACT_EMAIL}`}>
        {t("Contact us @", "ያግኙን @")} {CONTACT_EMAIL}
      </a>
    </footer>
  );
}
