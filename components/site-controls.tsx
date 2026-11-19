"use client";

import type { MouseEvent } from "react";
import { flushSync } from "react-dom";
import { Moon, Sun } from "lucide-react";
import { useTheme } from "@/components/theme-provider";
import { cn } from "@/lib/utils";

/**
 * Flips the theme. Where the browser has view transitions, the new theme
 * spreads out from `from` over the old one, like daylight coming up; the swap
 * underneath is still one class change, and the reveal runs on the
 * compositor as a clip of two page snapshots.
 */
export function revealTheme(from: HTMLElement, toggle: () => void) {
  if (!document.startViewTransition || window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
    toggle();
    return;
  }
  const box = from.getBoundingClientRect();
  const x = Math.round(box.left + box.width / 2);
  const y = Math.round(box.top + box.height / 2);
  const r = Math.ceil(Math.hypot(Math.max(x, innerWidth - x), Math.max(y, innerHeight - y)));
  document.documentElement.dataset.themeSweep = "";
  const sweep = document.startViewTransition(() => flushSync(toggle));
  sweep.ready.then(() =>
    document.documentElement.animate(
      { clipPath: [`circle(0px at ${x}px ${y}px)`, `circle(${r}px at ${x}px ${y}px)`] },
      { duration: 1400, easing: "cubic-bezier(0.45, 0, 0.2, 1)", pseudoElement: "::view-transition-new(root)" },
    ),
  );
  sweep.finished.finally(() => delete document.documentElement.dataset.themeSweep);
}

/** Light / dark toggle button. */
export function ThemeToggle({ className }: { className?: string }) {
  const { theme, toggle } = useTheme();
  const isDark = theme === "dark";

  return (
    <button
      type="button"
      onClick={(e: MouseEvent<HTMLButtonElement>) => revealTheme(e.currentTarget, toggle)}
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
