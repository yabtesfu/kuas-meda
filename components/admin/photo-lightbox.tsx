"use client";

import { useCallback, useEffect, useState } from "react";
import { ChevronLeft, ChevronRight, Download, Loader2, X } from "lucide-react";
import { useT } from "@/lib/i18n";
import { cn } from "@/lib/utils";

/**
 * Full-screen gallery for a set of photos: arrows, keyboard, a filmstrip, and
 * a save button. Used for field photos, where there is usually more than one
 * shot and the admin wants to look at all of them.
 */
export function PhotoLightbox({
  photos,
  index,
  title,
  onIndex,
  onClose,
}: {
  photos: string[];
  index: number;
  title: string;
  onIndex: (next: number) => void;
  onClose: () => void;
}) {
  const t = useT();
  const [saving, setSaving] = useState(false);

  const count = photos.length;
  const go = useCallback(
    (delta: number) => {
      if (count < 2) return;
      // Wrap, so the arrows never dead-end on the first or last shot.
      onIndex((index + delta + count) % count);
    },
    [count, index, onIndex],
  );

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
      if (e.key === "ArrowRight") go(1);
      if (e.key === "ArrowLeft") go(-1);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [go, onClose]);

  const url = photos[index];

  const save = useCallback(async () => {
    if (!url) return;
    setSaving(true);
    try {
      const res = await fetch(url);
      const blob = await res.blob();
      const objectUrl = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = objectUrl;
      a.download = `${title.trim().replace(/\s+/g, "-").toLowerCase() || "field"}-${index + 1}.jpg`;
      a.click();
      URL.revokeObjectURL(objectUrl);
    } catch {
      // CORS or network refusal: fall back to opening it in a new tab.
      window.open(url, "_blank", "noopener");
    } finally {
      setSaving(false);
    }
  }, [url, title, index]);

  if (!url) return null;

  return (
    <div
      className="admin-overlay fixed inset-0 z-50 grid place-items-center bg-black/90 p-4"
      onClick={onClose}
    >
      <div
        className="admin-overlay__panel relative w-full max-w-3xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="relative">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={url}
            alt={t(`${title}, photo ${index + 1}`, `${title}፣ ፎቶ ${index + 1}`)}
            className="max-h-[72vh] w-full rounded-2xl bg-black object-contain"
          />
          {count > 1 && (
            <>
              <button
                type="button"
                onClick={() => go(-1)}
                aria-label={t("Previous photo", "ቀዳሚ ፎቶ")}
                className="absolute left-2 top-1/2 -translate-y-1/2 rounded-full bg-black/60 p-2 text-white hover:bg-black/80"
              >
                <ChevronLeft className="h-5 w-5" />
              </button>
              <button
                type="button"
                onClick={() => go(1)}
                aria-label={t("Next photo", "ቀጣይ ፎቶ")}
                className="absolute right-2 top-1/2 -translate-y-1/2 rounded-full bg-black/60 p-2 text-white hover:bg-black/80"
              >
                <ChevronRight className="h-5 w-5" />
              </button>
            </>
          )}
        </div>

        <div className="mt-3 flex items-center justify-between gap-2">
          <p className="min-w-0 truncate text-sm font-semibold text-white">
            {title}
            {count > 1 && (
              <span className="ml-2 font-normal text-white/60">
                {index + 1}/{count}
              </span>
            )}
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

        {count > 1 && (
          <div className="mt-3 flex gap-2 overflow-x-auto pb-1">
            {photos.map((photo, i) => (
              <button
                key={photo}
                type="button"
                onClick={() => onIndex(i)}
                aria-label={t(`Photo ${i + 1}`, `ፎቶ ${i + 1}`)}
                aria-current={i === index}
                className={cn(
                  "h-14 w-20 shrink-0 overflow-hidden rounded-lg border-2 transition-colors",
                  i === index ? "border-pitch" : "border-transparent opacity-60",
                )}
              >
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={photo} alt="" className="h-full w-full object-cover" />
              </button>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
