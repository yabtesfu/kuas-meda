"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { LifeBuoy } from "lucide-react";
import { cn } from "@/lib/utils";
import { useT } from "@/lib/i18n";

/**
 * Kept as a small shared component because it appears in both desktop and
 * mobile navigation. Support now has a real page instead of opening a modal.
 */
export function SupportWidget({
  className,
  fullWidth = false,
  onNavigate,
}: {
  className?: string;
  fullWidth?: boolean;
  onNavigate?: () => void;
}) {
  const pathname = usePathname();
  const t = useT();
  const active = pathname.startsWith("/support");

  return (
    <Link
      href="/support"
      onClick={onNavigate}
      aria-current={active ? "page" : undefined}
      className={cn(
        "inline-flex items-center justify-center gap-1.5 rounded-full text-sm font-semibold transition-[color,background-color,transform] duration-200 hover:-translate-y-0.5 active:scale-[0.97]",
        active
          ? "bg-card text-foreground shadow-sm"
          : "text-pitch-dark hover:bg-pitch-100 active:bg-pitch-100 dark:text-pitch-light dark:hover:bg-pitch/15 dark:active:bg-pitch/15",
        fullWidth ? "w-full px-4 py-2.5" : "px-3.5 py-1.5",
        className,
      )}
    >
      <LifeBuoy className="h-4 w-4" />
      {t("Support", "ድጋፍ")}
    </Link>
  );
}
