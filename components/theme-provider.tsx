"use client";

// Light / dark theme applied as a `.dark` class on <html>. layout.tsx renders
// THEME_SCRIPT inline to set the class before hydration (no flash); this
// provider keeps it reactive and persists the choice.

import * as React from "react";

export type Theme = "light" | "dark";

export const THEME_STORAGE_KEY = "kuas-theme";

// Light / dark theme. This inline script runs before hydration: it applies the
// stored choice (or the OS preference when none is stored) as a `.dark` class,
// so there is no flash of the wrong theme.
export const THEME_SCRIPT = `(function(){try{var k='kuas-theme';var s=localStorage.getItem(k);var m=window.matchMedia('(prefers-color-scheme: dark)').matches;var d=s?s==='dark':m;var r=document.documentElement;r.classList.toggle('dark',d);r.style.colorScheme=d?'dark':'light';}catch(e){}})();`;

type Ctx = {
  theme: Theme;
  setTheme: (t: Theme) => void;
  toggle: () => void;
};

const ThemeContext = React.createContext<Ctx | null>(null);
let transitionTimer: number | undefined;

function apply(theme: Theme) {
  const root = document.documentElement;
  root.classList.add("theme-switching");
  // Ensure the transition rule is active before the color tokens change.
  void root.offsetWidth;
  root.classList.toggle("dark", theme === "dark");
  root.style.colorScheme = theme;
  window.clearTimeout(transitionTimer);
  transitionTimer = window.setTimeout(
    () => root.classList.remove("theme-switching"),
    260,
  );
}

export function ThemeProvider({ children }: { children: React.ReactNode }) {
  const [theme, setThemeState] = React.useState<Theme>("light");
  const [mounted, setMounted] = React.useState(false);

  React.useEffect(() => {
    let stored: Theme | null = null;
    try {
      stored = localStorage.getItem(THEME_STORAGE_KEY) as Theme | null;
    } catch {
      stored = null;
    }
    const isDark = document.documentElement.classList.contains("dark");
    setThemeState(stored ?? (isDark ? "dark" : "light"));
    setMounted(true);
  }, []);

  const setTheme = React.useCallback((next: Theme) => {
    setThemeState(next);
    apply(next);
    try {
      localStorage.setItem(THEME_STORAGE_KEY, next);
    } catch {
      /* ignore */
    }
  }, []);

  const toggle = React.useCallback(() => {
    setTheme(theme === "dark" ? "light" : "dark");
  }, [theme, setTheme]);

  React.useEffect(() => {
    if (!mounted) return;
    const mq = window.matchMedia("(prefers-color-scheme: dark)");
    const onChange = () => {
      let stored: string | null = null;
      try {
        stored = localStorage.getItem(THEME_STORAGE_KEY);
      } catch {
        stored = null;
      }
      if (!stored) setTheme(mq.matches ? "dark" : "light");
    };
    mq.addEventListener("change", onChange);
    return () => mq.removeEventListener("change", onChange);
  }, [mounted, setTheme]);

  const value = React.useMemo<Ctx>(
    () => ({ theme, setTheme, toggle }),
    [theme, setTheme, toggle],
  );

  return (
    <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>
  );
}

export function useTheme(): Ctx {
  const ctx = React.useContext(ThemeContext);
  if (!ctx) return { theme: "light", setTheme: () => {}, toggle: () => {} };
  return ctx;
}
