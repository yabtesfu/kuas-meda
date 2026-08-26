"use client";

// ---------------------------------------------------------------------------
// PlayerShell - the player console chrome from the "Player Overview" /
// "Player Profile" artboards.
//
// Left: a 78px icon rail that a toggle opens to 248px (the choice sticks in
// localStorage). Overview gets the "Find a game tonight" promo card when the
// rail is open. Top: a search box (overview) or the page title, then the dues
// pill with "Pay dues", the language toggle, theme, notifications, and the
// account chip. Below 1060px the rail hides and a bottom tab bar takes over.
// ---------------------------------------------------------------------------

import Link from "next/link";
import { useEffect, useState, type ReactNode } from "react";
import { usePathname, useRouter } from "next/navigation";
import {
  ArrowRight,
  Bell,
  ChevronDown,
  Info,
  LifeBuoy,
  LogOut,
  Mail,
  Menu,
  Moon,
  Search,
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
  children,
}: {
  profile: Profile;
  duesOwed: number;
  notifCount: number;
  /** Page title in the header; omitted on the overview, which shows search. */
  title?: string;
  titleAm?: string;
  search?: boolean;
  /** "Find a game tonight" card in the open rail (overview only). */
  promo?: boolean;
  children: ReactNode;
}) {
  const pathname = usePathname();
  const router = useRouter();
  const { lang, toggle: toggleLang, t } = useLanguage();
  const { toggle: toggleTheme } = useTheme();
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");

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
  const initials = toInitials(profile.full_name);
  const onProfile = pathname.startsWith("/profile");
  const bottomNav = playerNav.filter(
    (n) => !["/applications", "/dashboard/player/payments"].includes(n.href),
  );

  return (
    <div className="pk">
      <aside className={cn("pk-side", open && "pk-side--open")}>
        <button
          type="button"
          onClick={toggleSide}
          aria-label={t("Toggle navigation", "አሰሳን ቀያይር")}
          aria-expanded={open}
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
        <header className="pk-header">
          {search ? (
            <form
              role="search"
              className="pk-search"
              onSubmit={(e) => {
                e.preventDefault();
                const q = query.trim();
                router.push(q ? `/fields?q=${encodeURIComponent(q)}` : "/fields");
              }}
            >
              <Search className="h-3.5 w-3.5 shrink-0" />
              <input
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder={t("Search fields, groups", "ሜዳዎች፣ ቡድኖች ይፈልጉ")}
                aria-label={t("Search fields, groups", "ሜዳዎች፣ ቡድኖች ይፈልጉ")}
              />
            </form>
          ) : (
            <h1 className="pk-header__title">{t(title ?? "", titleAm ?? title ?? "")}</h1>
          )}

          <div className="pk-header__end">
            <div className="pk-dues">
              <span className="pk-dues__value">{formatBirr(duesOwed)}</span>
              <Link href="/dashboard/player/payments" className="pk-btn pk-btn--primary pk-btn--sm">
                {t("Pay dues", "ክፍያ ይክፈሉ")}
              </Link>
            </div>
            <button
              type="button"
              onClick={toggleLang}
              translate="no"
              className="pk-pill-btn notranslate"
              aria-label={lang === "am" ? "Switch to English" : "ወደ አማርኛ ቀይር"}
            >
              EN / አማ
            </button>
            <button
              type="button"
              onClick={toggleTheme}
              className="pk-iconbtn"
              aria-label={t("Toggle light or dark theme", "ብርሃን ወይም ጨለማ ገጽታ ቀይር")}
            >
              <Sun className="hidden h-4 w-4 dark:block" />
              <Moon className="h-4 w-4 dark:hidden" />
            </button>
            <Link
              href={duesOwed > 0 ? "/dashboard/player/payments" : "/applications"}
              className="pk-iconbtn"
              aria-label={t("Notifications", "ማሳወቂያዎች")}
            >
              <Bell className="h-4 w-4" />
              {notifCount > 0 && <span className="pk-iconbtn__badge">{notifCount}</span>}
            </Link>
            <Link href="/profile" className={cn("pk-chip", onProfile && "pk-chip--on")}>
              <span className="pk-chip__avatar">
                {profile.avatar_url ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img src={profile.avatar_url} alt="" />
                ) : (
                  initials
                )}
              </span>
              <span className="pk-chip__name">{handle}</span>
              {!onProfile && <ChevronDown className="h-[13px] w-[13px] text-[var(--pk-faint)]" />}
            </Link>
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
