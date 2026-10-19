"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useRef, useState, type ReactNode } from "react";
import { ChevronDown, Languages, LogOut, Moon, Sun, type LucideIcon } from "lucide-react";
import { LogoutButton } from "@/components/logout-button";
import { useTheme } from "@/components/theme-provider";
import { useLanguage } from "@/lib/i18n";
import { cn } from "@/lib/utils";

export interface ConsoleMenuItem {
  href: string;
  icon: LucideIcon;
  label: string;
  /** Only where the rail is hidden, so a rail door is never drawn twice. */
  phoneOnly?: boolean;
  badge?: number;
}

/**
 * The account menu behind a console's avatar chip: who is signed in, View
 * profile, the console's own doors, the theme switch for a console whose
 * header has none, the language switch and Sign out. Each console passes its
 * chip face and its doors. Closes on a route change, an outside click and
 * Escape, like every other menu.
 */
export function ConsoleMenu({
  chip,
  chipClassName,
  active = false,
  avatar,
  name,
  roleLine,
  viewHref,
  items,
  theme = false,
}: {
  /** What the chip shows: avatar, name, whatever the console wants. */
  chip: ReactNode;
  chipClassName?: string;
  /** Lit like an open menu, for when the profile page is showing. */
  active?: boolean;
  /** The avatar again, for the head of the open menu. */
  avatar: ReactNode;
  name: string;
  roleLine: string;
  viewHref: string;
  items: ConsoleMenuItem[];
  /** Adds the dark mode switch. */
  theme?: boolean;
}) {
  const pathname = usePathname();
  const { lang, toggle: toggleLang, t } = useLanguage();
  const { theme: mode, toggle: toggleTheme } = useTheme();
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => setOpen(false), [pathname]);
  useEffect(() => {
    if (!open) return;
    const onDown = (e: MouseEvent) => {
      if (ref.current && !ref.current.contains(e.target as Node)) setOpen(false);
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setOpen(false);
    };
    document.addEventListener("mousedown", onDown);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("mousedown", onDown);
      document.removeEventListener("keydown", onKey);
    };
  }, [open]);

  return (
    <div ref={ref} className="pk-me">
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        aria-haspopup="menu"
        aria-expanded={open}
        aria-label={t("Account menu", "የመለያ ምናሌ")}
        className={cn("pk-chip", chipClassName, (active || open) && "pk-chip--on")}
      >
        {chip}
        <ChevronDown
          className={cn(
            "h-[13px] w-[13px] shrink-0 text-[var(--pk-faint)] transition-transform duration-200",
            open && "rotate-180",
          )}
        />
      </button>

      {open && (
        <div className="pk-me__menu" role="menu" aria-label={t("Account menu", "የመለያ ምናሌ")}>
          <div className="pk-me__head">
            <span className="pk-me__avatar">{avatar}</span>
            <div className="min-w-0">
              <p className="pk-me__name">{name}</p>
              <p className="pk-me__sub">{roleLine}</p>
            </div>
          </div>
          <Link
            href={viewHref}
            role="menuitem"
            className="pk-me__view"
            onClick={() => setOpen(false)}
          >
            {t("View profile", "መገለጫ ይመልከቱ")}
          </Link>

          <p className="pk-me__sect">{t("Account", "መለያ")}</p>
          {items.map((item) => (
            <Link
              key={item.href}
              href={item.href}
              role="menuitem"
              className={cn("pk-me__item", item.phoneOnly && "pk-me__item--phone")}
              onClick={() => setOpen(false)}
            >
              <item.icon />
              {item.label}
              {item.badge ? <span className="pk-me__badge">{item.badge}</span> : null}
            </Link>
          ))}
          {theme && (
            <button
              type="button"
              role="menuitemcheckbox"
              aria-checked={mode === "dark"}
              className="pk-me__item"
              onClick={toggleTheme}
            >
              {mode === "dark" ? <Moon /> : <Sun />}
              {t("Dark mode", "ጨለማ ገጽታ")}
              <span aria-hidden className={cn("pk-me__switch", mode === "dark" && "is-on")} />
            </button>
          )}
          <button type="button" role="menuitem" className="pk-me__item" onClick={toggleLang}>
            <Languages />
            {t("Language", "ቋንቋ")}
            <span className="pk-me__langtag">{lang === "am" ? "አማ" : "EN"}</span>
          </button>

          <div className="pk-me__rule" />
          <LogoutButton
            variant="ghost"
            className="pk-me__item pk-me__item--out"
            onLoggedOut={() => setOpen(false)}
          >
            <LogOut />
            {t("Sign out", "ዘግተው ይውጡ")}
          </LogoutButton>
        </div>
      )}
    </div>
  );
}
