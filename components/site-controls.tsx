"use client";

import { Moon, Sun } from "lucide-react";
import { useTheme } from "@/components/theme-provider";
import { useLanguage } from "@/lib/i18n";
import { cn } from "@/lib/utils";

/** Light / dark toggle button. */
export function ThemeToggle({ className }: { className?: string }) {
  const { theme, toggle } = useTheme();
  const isDark = theme === "dark";
  return (
    <button
      type="button"
      onClick={toggle}
      aria-label={isDark ? "Switch to light theme" : "Switch to dark theme"}
      title={isDark ? "Light mode" : "Dark mode"}
      className={cn(
        "grid h-9 w-9 place-items-center rounded-md border border-border bg-card text-foreground transition-[background-color,transform] hover:bg-muted active:scale-[0.94] active:bg-muted",
        className,
      )}
    >
      <Sun className="hidden h-[18px] w-[18px] dark:block" />
      <Moon className="h-[18px] w-[18px] dark:hidden" />
    </button>
  );
}

/** English / Amharic language toggle. */
export function LangToggle({ className }: { className?: string }) {
  const { lang, toggle } = useLanguage();
  return (
    <button
      type="button"
      onClick={toggle}
      translate="no"
      aria-label={lang === "am" ? "Switch to English" : "ወደ አማርኛ ቀይር"}
      title={lang === "am" ? "English" : "አማርኛ"}
      className={cn(
        "notranslate inline-flex h-9 items-center gap-1 rounded-md border border-border bg-card px-2.5 text-xs font-bold text-foreground transition-[background-color,transform] hover:bg-muted active:scale-[0.96] active:bg-muted",
        className,
      )}
    >
      <span className={cn(lang === "en" ? "text-pitch" : "text-muted-foreground")}>
        EN
      </span>
      <span className="text-muted-foreground/50">/</span>
      <span
        className={cn(
          "font-ethiopic",
          lang === "am" ? "text-pitch" : "text-muted-foreground",
        )}
      >
        አማ
      </span>
    </button>
  );
}
