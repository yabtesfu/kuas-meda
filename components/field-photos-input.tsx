"use client";

// ---------------------------------------------------------------------------
// FieldPhotosInput - the admin picks the field's photos and sees them
// immediately: click or drag-and-drop, thumbnail grid, the first photo wears
// the "Card" badge (any other can be promoted to it), and each can be removed
// before anything is sent. The files themselves are appended to the form's
// FormData at submit time by the parent, and uploaded to Supabase Storage by
// the server action in the same confirm step that creates the field.
// ---------------------------------------------------------------------------

import { useEffect, useMemo, useRef, useState } from "react";
import { ImagePlus, Star, X } from "lucide-react";
import { Label } from "@/components/ui/label";
import { useT } from "@/lib/i18n";
import { cn } from "@/lib/utils";

const MAX_PHOTOS = 8;
const MAX_BYTES = 8 * 1024 * 1024;

export function FieldPhotosInput({
  photos,
  onChange,
}: {
  photos: File[];
  onChange: (next: File[]) => void;
}) {
  const t = useT();
  const inputRef = useRef<HTMLInputElement>(null);
  const [dragging, setDragging] = useState(false);
  const [rejected, setRejected] = useState<string | null>(null);

  // One object URL per file, revoked whenever the list changes.
  const previews = useMemo(() => photos.map((p) => URL.createObjectURL(p)), [photos]);
  useEffect(() => {
    return () => previews.forEach((url) => URL.revokeObjectURL(url));
  }, [previews]);

  const addFiles = (incoming: FileList | File[]) => {
    const notes: string[] = [];
    const next = [...photos];
    for (const file of Array.from(incoming)) {
      if (!file.type.startsWith("image/")) {
        notes.push(t(`${file.name} is not an image.`, `${file.name} ምስል አይደለም።`));
        continue;
      }
      if (file.size > MAX_BYTES) {
        notes.push(t(`${file.name} is over 8MB.`, `${file.name} ከ8MB በላይ ነው።`));
        continue;
      }
      if (next.some((f) => f.name === file.name && f.size === file.size)) continue;
      if (next.length >= MAX_PHOTOS) {
        notes.push(t(`Up to ${MAX_PHOTOS} photos.`, `እስከ ${MAX_PHOTOS} ፎቶዎች።`));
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
        {t("Field photos", "የሜዳ ፎቶዎች")}{" "}
        <span className="font-normal text-muted-foreground">
          {t("(first one is the card — optional)", "(የመጀመሪያው ካርድ ነው — አማራጭ)")}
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
          "mt-1 flex w-full flex-col items-center justify-center gap-1.5 rounded-xl border-2 border-dashed px-4 py-7 text-sm transition-colors",
          dragging
            ? "border-pitch bg-pitch/10 text-pitch"
            : "border-border text-muted-foreground hover:border-pitch/60 hover:text-foreground",
        )}
      >
        <ImagePlus className="h-6 w-6" />
        <span className="font-medium">
          {t("Upload photos", "ፎቶዎችን ይጫኑ")}
        </span>
        <span className="text-xs">
          {t("Click or drag & drop — they upload when you confirm", "ጠቅ ያድርጉ ወይም ይጎትቱ — ሲያረጋግጡ ይጫናሉ")}
        </span>
      </button>

      {rejected && (
        <p role="alert" className="mt-2 text-sm text-red-600 dark:text-red-400">
          {rejected}
        </p>
      )}

      {photos.length > 0 && (
        <div className="mt-3 grid grid-cols-2 gap-3 sm:grid-cols-4">
          {photos.map((photo, i) => (
            <figure
              key={`${photo.name}-${photo.size}`}
              className="group relative overflow-hidden rounded-xl border border-border"
            >
              {/* Object URLs need a plain <img>; next/image can't optimise blobs. */}
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={previews[i]}
                alt={photo.name}
                className="aspect-video w-full object-cover"
              />
              {i === 0 && (
                <span className="absolute left-1.5 top-1.5 rounded-full bg-pitch px-2 py-0.5 text-[10px] font-bold uppercase tracking-wide text-white">
                  {t("Card", "ካርድ")}
                </span>
              )}
              <div className="absolute right-1.5 top-1.5 flex gap-1">
                {i > 0 && (
                  <button
                    type="button"
                    onClick={() => makeCard(i)}
                    title={t("Use as card image", "እንደ ካርድ ምስል ተጠቀም")}
                    className="rounded-full bg-black/60 p-1.5 text-white opacity-0 transition-opacity hover:bg-pitch group-hover:opacity-100"
                  >
                    <Star className="h-3 w-3" />
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => removeAt(i)}
                  title={t("Remove", "አስወግድ")}
                  className="rounded-full bg-black/60 p-1.5 text-white opacity-0 transition-opacity hover:bg-red-600 group-hover:opacity-100"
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
