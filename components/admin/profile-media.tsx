"use client";

import { useCallback, useEffect, useState } from "react";
import { Download, Loader2, Star, X } from "lucide-react";
import { useT } from "@/lib/i18n";
import { cn } from "@/lib/utils";

/**
 * Bits shared by the admin's two profile views (a user's, an operator's).
 * They started as duplicates inside the user profile; both screens show the
 * same star row and the same tap-to-enlarge avatar, so they live here once.
 */

/** Five stars, filled to `score` (rounded). */
export function Stars({
  score,
  className,
}: {
  score: number;
  className?: string;
}) {
  const filled = Math.round(score);
  return (
    <span className="flex items-center gap-0.5" aria-label={`${score}/5`}>
      {[1, 2, 3, 4, 5].map((n) => (
        <Star
          key={n}
          className={cn(
            "h-3.5 w-3.5",
            n <= filled
              ? "fill-amber-400 text-amber-400"
              : "text-muted-foreground/40",
            className,
          )}
        />
      ))}
    </span>
  );
}

/**
 * Telegram-style photo viewer: the avatar at full size on a dimmed backdrop,
 * with a save button. Closes on Escape, on the backdrop, and on the X.
 */
export function AvatarLightbox({
  url,
  name,
  onClose,
}: {
  url: string;
  name: string;
  onClose: () => void;
}) {
  const t = useT();
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);

  const save = useCallback(async () => {
    setSaving(true);
    try {
      const res = await fetch(url);
      const blob = await res.blob();
      const objectUrl = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = objectUrl;
      a.download = `${name.trim().replace(/\s+/g, "-").toLowerCase() || "avatar"}.jpg`;
      a.click();
      URL.revokeObjectURL(objectUrl);
    } catch {
      // CORS or network refusal: fall back to opening it in a new tab.
      window.open(url, "_blank", "noopener");
    } finally {
      setSaving(false);
    }
  }, [url, name]);

  return (
    <div
      className="admin-overlay fixed inset-0 z-50 grid place-items-center bg-black/90 p-4"
      onClick={onClose}
    >
      <div
        className="admin-overlay__panel relative w-full max-w-lg"
        onClick={(e) => e.stopPropagation()}
      >
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src={url}
          alt={t(`${name}'s profile photo`, `የ${name} መገለጫ ፎቶ`)}
          className="max-h-[78vh] w-full rounded-2xl object-contain"
        />
        <div className="mt-3 flex items-center justify-between gap-2">
          <p className="min-w-0 truncate text-sm font-semibold text-white">
            {name}
          </p>
          <div className="flex gap-1.5">
            <button
              type="button"
              disabled={saving}
              onClick={save}
              className="flex items-center gap-1.5 rounded-full bg-white/10 px-3.5 py-2 text-sm font-semibold text-white hover:bg-white/20"
            >
              {saving ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <Download className="h-4 w-4" />
              )}
              {t("Save photo", "ፎቶ አስቀምጥ")}
            </button>
            <button
              type="button"
              onClick={onClose}
              aria-label={t("Close", "ዝጋ")}
              className="rounded-full bg-white/10 p-2.5 text-white hover:bg-white/20"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
