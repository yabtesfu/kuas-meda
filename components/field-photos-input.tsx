"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { ImagePlus, Star, X } from "lucide-react";
import { Label } from "@/components/ui/label";
import { useT } from "@/lib/i18n";
import { cn } from "@/lib/utils";

const MAX_PHOTOS = 8;
const MAX_BYTES = 8 * 1024 * 1024;

/** A photo already saved on the field (its URL) or one picked but not uploaded yet. */
export type PhotoItem = File | string;

const keyOf = (p: PhotoItem) => (typeof p === "string" ? p : `${p.name}-${p.size}`);

export function FieldPhotosInput({
  photos,
  onChange,
}: {
  photos: PhotoItem[];
  onChange: (next: PhotoItem[]) => void;
}) {
  const t = useT();
  const inputRef = useRef<HTMLInputElement>(null);
  const [dragging, setDragging] = useState(false);
  const [rejected, setRejected] = useState<string | null>(null);

  // One object URL per new file, revoked whenever the list changes. Saved photos show their own URL.
  const previews = useMemo(() => photos.map((p) => (typeof p === "string" ? null : URL.createObjectURL(p))), [photos]);
  useEffect(() => {
    return () => previews.forEach((url) => url && URL.revokeObjectURL(url));
  }, [previews]);

  const addFiles = (incoming: FileList | File[]) => {
    const notes: string[] = [];
    const next = [...photos];
    for (const file of Array.from(incoming)) {
      if (!file.type.startsWith("image/")) {
        notes.push(t(`${file.name} is not an image.`));
        continue;
      }
      if (file.size > MAX_BYTES) {
        notes.push(t(`${file.name} is over 8MB.`));
        continue;
      }
      if (next.some((f) => typeof f !== "string" && f.name === file.name && f.size === file.size)) continue;
      if (next.length >= MAX_PHOTOS) {
        notes.push(t(`Up to ${MAX_PHOTOS} photos.`));
        break;
      }
      next.push(file);
    }
    onChange(next);
    setRejected(notes.length ? notes.join(" ") : null);
  };

  const removeAt = (i: number) => onChange(photos.filter((_, idx) => idx !== i));
  const makeCard = (i: number) =>
    onChange([photos[i], ...photos.filter((_, idx) => idx !== i)]);

  return (
    <div className="sm:col-span-2">
      <Label>
        {t("Field photos")}{" "}
        <span className="font-normal text-muted-foreground">
          {t("the first photo is the cover")}
        </span>
      </Label>

      <input
        ref={inputRef}
        type="file"
        accept="image/*"
        multiple
        className="hidden"
        onChange={(e) => {
          if (e.target.files) addFiles(e.target.files);
          e.target.value = ""; // same file can be re-picked after a remove
        }}
      />

      <button
        type="button"
        onClick={() => inputRef.current?.click()}
        onDragOver={(e) => {
          e.preventDefault();
          setDragging(true);
        }}
        onDragLeave={() => setDragging(false)}
        onDrop={(e) => {
          e.preventDefault();
          setDragging(false);
          addFiles(e.dataTransfer.files);
        }}
        className={cn(
          "kf-drop mt-1 flex w-full flex-col items-center justify-center gap-1.5 rounded-xl border-2 border-dashed px-4 py-7 text-sm transition-colors",
          dragging && "is-over",
          dragging
            ? "border-pitch bg-pitch/10 text-pitch"
            : "border-border text-muted-foreground hover:border-pitch/60 hover:text-foreground",
        )}
      >
        <ImagePlus className="h-6 w-6" />
        <span className="font-medium">
          {t("Upload photos")}
        </span>
        <span className="text-xs">
          {t("Click or drag & drop. They upload when you confirm")}
        </span>
      </button>

      {rejected && (
        <p role="alert" className="mt-2 text-sm text-red-600 dark:text-red-400">
          {rejected}
        </p>
      )}

      {photos.length > 0 && (
        <div className="kf-shots mt-3 grid grid-cols-2 gap-3 sm:grid-cols-4">
          {photos.map((photo, i) => (
            <figure
              key={keyOf(photo)}
              className="kf-shot group relative overflow-hidden rounded-xl border border-border"
            >
              {/* Object URLs need a plain <img>; next/image can't optimise blobs. */}
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={previews[i] ?? (photo as string)}
                alt={typeof photo === "string" ? t(`Photo ${i + 1}`) : photo.name}
                className="aspect-video w-full object-cover"
              />
              {i === 0 && (
                <span className="absolute bottom-1.5 left-1.5 rounded-full bg-pitch px-2 py-0.5 text-[11px] font-semibold text-white">
                  {t("Cover")}
                </span>
              )}
              <div className="absolute right-1.5 top-1.5 flex gap-1">
                {i > 0 && (
                  <button
                    type="button"
                    onClick={() => makeCard(i)}
                    title={t("Use as card image")}
                    aria-label={t("Use as card image")}
                    className="rounded-full bg-black/60 p-1.5 text-white opacity-0 transition-opacity hover:bg-pitch focus-visible:opacity-100 group-hover:opacity-100"
                  >
                    <Star className="h-3 w-3" />
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => removeAt(i)}
                  title={t("Remove")}
                  aria-label={t("Remove")}
                  className="rounded-full bg-black/60 p-1.5 text-white opacity-0 transition-opacity hover:bg-red-600 focus-visible:opacity-100 group-hover:opacity-100"
                >
                  <X className="h-3 w-3" />
                </button>
              </div>
            </figure>
          ))}
        </div>
      )}
    </div>
  );
}
