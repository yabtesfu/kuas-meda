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

/**
 * Flip the theme: one class toggle, landing in the very next frame.
 *
 * There is deliberately NO transition here. The previous version animated
 * `color, background-color, border-color, fill, stroke` on
 * `.theme-switching *` - every element on the page - and none of those are
 * compositor properties, so each frame of the 240ms restyled and repainted
 * the whole document. Measured on /about that was ~65-130ms of main-thread
 * work and 38 style recalculations per toggle, which is the stutter people
 * saw; swapping outright costs ~6ms and a single recalculation.
 *
 * A View Transitions crossfade was measured as the alternative and came out
 * worse than both (~280ms, 39 recalculations), so it is not used.
 */
function apply(theme: Theme) {
  const root = document.documentElement;

  // Components carry their own `transition-colors`, so without this a flip
  // would leave buttons and rows fading while the rest of the page had
  // already snapped. Suppressing transitions for the one frame of the swap
  // keeps it uniform - and `transition: none` animates nothing, so this costs
  // a style recalculation rather than 240ms of them.
  const freeze = document.createElement("style");
  freeze.textContent = "*,*::before,*::after{transition:none !important}";
  document.head.appendChild(freeze);

  root.classList.toggle("dark", theme === "dark");
  root.style.colorScheme = theme;

  // Two frames: one to paint the new theme, one to be sure it landed.
  requestAnimationFrame(() => {
    requestAnimationFrame(() => freeze.remove());
  });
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
