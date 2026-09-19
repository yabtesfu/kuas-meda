"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import {
  Bell,
  CalendarClock,
  Gavel,
  LifeBuoy,
  ShieldAlert,
  ShieldCheck,
  Users,
  X,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { useT } from "@/lib/i18n";
import { cn, formatDateTime } from "@/lib/utils";
import type {
  AdminNotification,
  AdminNotificationKind,
} from "@/lib/data/notifications";

/**
 * "Seen up to" watermark. Kept in localStorage rather than the database on
 * purpose: reading the bell is a per-device convenience, not a moderation
 * record, and writing a row every time an admin glances at it would be a lot
 * of churn for something nobody audits. The underlying work items are the
 * source of truth and stay in the list until they are actually resolved.
 */
const DEFAULT_SEEN_KEY = "km-admin-notifications-seen";

const KIND_ICON: Record<AdminNotificationKind, typeof Bell> = {
  support: LifeBuoy,
  operator: ShieldCheck,
  dispute: ShieldAlert,
  booking: CalendarClock,
  group: Users,
  ruling: Gavel,
};

const KIND_TONE: Record<AdminNotificationKind, string> = {
  support: "bg-sky-500/15 text-sky-600 dark:text-sky-300",
  operator: "bg-amber-500/15 text-amber-600 dark:text-amber-300",
  dispute: "bg-red-500/15 text-red-600 dark:text-red-300",
  booking: "bg-[rgba(34,197,94,0.15)] text-pitch-dark dark:text-pitch-light",
  group: "bg-sky-500/15 text-sky-600 dark:text-sky-300",
  ruling: "bg-navy/10 text-navy dark:bg-white/10 dark:text-white",
};

export function NotificationBell({
  notifications,
  className,
  variant = "outline",
  dot = false,
  storageKey = DEFAULT_SEEN_KEY,
  emptyHint,
  emptyHintAm,
}: {
  notifications: AdminNotification[];
  className?: string;
  /** "ghost" for chrome-less consoles where the bell sits bare on the canvas. */
  variant?: "outline" | "ghost";
  /** Mark unread with a bare amber dot; the count stays in the label. */
  dot?: boolean;
  /** Per console "seen up to" key, so the admin and operator bells don't share one watermark. */
  storageKey?: string;
  /** What the empty state promises will land here; defaults to the admin copy. */
  emptyHint?: string;
  emptyHintAm?: string;
}) {
  const t = useT();
  const [open, setOpen] = useState(false);
  const [seenAt, setSeenAt] = useState<string | null>(null);
  // Until localStorage has been read we can't know what is unread, and
  // guessing would flash a dot on every page load. Render the count only
  // after mount.
  const [ready, setReady] = useState(false);
  // Where the panel starts on a phone, measured from the bell when it opens.
  const [panelTop, setPanelTop] = useState(0);
  const wrapRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    try {
      setSeenAt(localStorage.getItem(storageKey));
    } catch {
      // Private browsing can refuse storage; everything then reads as unread.
    }
    setReady(true);
  }, [storageKey]);

  // Close on outside click and on Escape, the way every other menu behaves.
  useEffect(() => {
    if (!open) return;
    const onDown = (e: MouseEvent) => {
      if (!wrapRef.current?.contains(e.target as Node)) setOpen(false);
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setOpen(false);
    };
    document.addEventListener("mousedown", onDown);
    window.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("mousedown", onDown);
      window.removeEventListener("keydown", onKey);
    };
  }, [open]);

  const unread = ready
    ? notifications.filter((n) => !seenAt || n.createdAt > seenAt).length
    : 0;

  function markAllRead() {
    const now = new Date().toISOString();
    setSeenAt(now);
    try {
      localStorage.setItem(storageKey, now);
    } catch {
      // Nothing to do: the dot simply comes back next load.
    }
  }

  return (
    <div ref={wrapRef} className="relative">
      <Button
        type="button"
        variant={variant}
        size="icon"
        onClick={(e) => {
          setPanelTop(e.currentTarget.getBoundingClientRect().bottom + 8);
          setOpen((v) => {
            // Opening the panel is what counts as seeing them.
            if (!v) markAllRead();
            return !v;
          });
        }}
        aria-expanded={open}
        aria-haspopup="dialog"
        aria-label={
          unread > 0
            ? t(`Notifications, ${unread} new`, `ማሳወቂያዎች፣ ${unread} አዲስ`)
            : t("Notifications", "ማሳወቂያዎች")
        }
        className={cn("relative", className)}
      >
        <Bell />
        {unread > 0 &&
          (dot ? (
            <span className="pointer-events-none absolute right-[5px] top-1 h-2 w-2 rounded-full border-2 border-[color:var(--pk-bg,hsl(var(--background)))] bg-amber-500" />
          ) : (
            <span className="pointer-events-none absolute -right-1 -top-1 grid h-[17px] min-w-[17px] place-items-center rounded-full bg-pitch px-1 text-[0.6rem] font-bold leading-none text-white">
              {unread > 9 ? "9+" : unread}
            </span>
          ))}
      </Button>

      {open && (
        <div
          role="dialog"
          aria-label={t("Notifications", "ማሳወቂያዎች")}
          style={{ "--bell-top": `${panelTop}px` } as React.CSSProperties}
          className="admin-overlay__panel absolute right-0 top-[calc(100%+0.5rem)] z-50 w-[min(21rem,calc(100vw-1.5rem))] overflow-hidden rounded-2xl border border-border bg-card shadow-[0_24px_60px_-24px_rgba(11,18,32,0.45)] max-sm:fixed max-sm:inset-x-3 max-sm:top-[var(--bell-top)] max-sm:w-auto dark:shadow-[0_24px_60px_-20px_rgba(0,0,0,0.85)]"
        >
          <div className="flex items-center gap-2 border-b border-border px-4 py-3">
            <p className="text-sm font-bold">
              {t("Notifications", "ማሳወቂያዎች")}
            </p>
            {notifications.length > 0 && (
              <span className="rounded-full bg-muted px-2 py-0.5 text-[0.68rem] font-semibold text-muted-foreground">
                {notifications.length}
              </span>
            )}
            <button
              type="button"
              onClick={() => setOpen(false)}
              aria-label={t("Close", "ዝጋ")}
              className="ml-auto rounded-full p-1 text-muted-foreground hover:bg-muted hover:text-foreground"
            >
              <X className="h-4 w-4" />
            </button>
          </div>

          {notifications.length > 0 ? (
            <ul className="ad-scroll max-h-[min(26rem,60vh)] divide-y divide-border overflow-y-auto overscroll-contain max-sm:max-h-[calc(100dvh_-_var(--bell-top)_-_9.5rem)]">
              {notifications.map((n) => {
                const Icon = KIND_ICON[n.kind];
                const external = n.href.startsWith("mailto:");
                const inner = (
                  <>
                    <span
                      className={cn(
                        "mt-0.5 grid h-8 w-8 shrink-0 place-items-center rounded-full",
                        KIND_TONE[n.kind],
                      )}
                    >
                      <Icon className="h-4 w-4" />
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="block text-[0.82rem] font-semibold leading-snug">
                        {t(n.title, n.titleAm)}
                      </span>
                      <span className="mt-0.5 line-clamp-2 block text-xs text-muted-foreground">
                        {n.body}
                      </span>
                      <span className="mt-1 block text-[0.68rem] text-muted-foreground/80">
                        {formatDateTime(n.createdAt)}
                      </span>
                    </span>
                  </>
                );
                const rowClass =
                  "flex w-full items-start gap-3 px-4 py-3 text-left transition-colors hover:bg-muted/60";
                return (
                  <li key={n.id}>
                    {external ? (
                      <a href={n.href} className={rowClass}>
                        {inner}
                      </a>
                    ) : (
                      <Link
                        href={n.href}
                        onClick={() => setOpen(false)}
                        className={rowClass}
                      >
                        {inner}
                      </Link>
                    )}
                  </li>
                );
              })}
            </ul>
          ) : (
            <div className="px-4 py-8 text-center">
              <Bell className="mx-auto h-6 w-6 text-muted-foreground/50" />
              <p className="mt-2 text-sm font-semibold">
                {t("You are all caught up", "ሁሉንም ጨርሰዋል")}
              </p>
              <p className="mt-0.5 text-xs text-muted-foreground">
                {t(
                  emptyHint ?? "Support messages, operator approvals and disputes land here.",
                  emptyHintAm ?? "የድጋፍ መልዕክቶች፣ የአንቀሳቃሽ ማጽደቅ እና አለመግባባቶች እዚህ ይደርሳሉ።",
                )}
              </p>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
