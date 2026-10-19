"use client";

import { useState } from "react";
import Image from "next/image";
import { Maximize2 } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { PhotoLightbox } from "@/components/admin/photo-lightbox";
import { cn } from "@/lib/utils";
import { useT } from "@/lib/i18n";
import type { FieldImage } from "@/types/database";

/**
 * Photo gallery for a field: one large image with thumbnails underneath, and
 * a tap on the large one opens the full screen lightbox to look closer.
 * Falls back to the card image alone when a field has no gallery yet.
 */
export function FieldGallery({
  name,
  cover,
  images,
  badge,
}: {
  name: string;
  cover: string | null;
  images: FieldImage[];
  badge?: string;
}) {
  const t = useT();

  // The card image leads, then the gallery, de-duplicated in case the card
  // image is also in the gallery.
  const all = [
    ...(cover ? [cover] : []),
    ...images.map((i) => i.url).filter((url) => url !== cover),
  ];

  const [active, setActive] = useState(0);
  const [open, setOpen] = useState(false);
  const current = all[active];

  if (all.length === 0) {
    return (
      <div className="relative aspect-[16/9] w-full overflow-hidden rounded-2xl bg-muted">
        {badge && (
          <Badge variant="navy" className="absolute left-4 top-4">
            {badge}
          </Badge>
        )}
      </div>
    );
  }

  return (
    <div>
      <button
        type="button"
        onClick={() => setOpen(true)}
        aria-label={t("Open photo full screen", "ፎቶውን ሙሉ ማያ ገጽ ይክፈቱ")}
        className="group relative block aspect-[16/9] w-full cursor-zoom-in overflow-hidden rounded-2xl bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-pitch focus-visible:ring-offset-2"
      >
        <Image
          key={current}
          src={current}
          alt={t(`${name} photo ${active + 1}`, `${name} ፎቶ ${active + 1}`)}
          fill
          draggable={false}
          sizes="(max-width: 1024px) 100vw, 60vw"
          className="object-cover"
          priority
        />
        {badge && (
          <Badge variant="navy" className="absolute left-4 top-4">
            {badge}
          </Badge>
        )}
        <span className="absolute bottom-3 right-3 grid h-9 w-9 place-items-center rounded-full bg-black/55 text-white backdrop-blur-sm transition-colors group-hover:bg-pitch">
          <Maximize2 className="h-4 w-4" />
        </span>
      </button>

      {all.length > 1 && (
        <div className="mt-3 flex gap-2 overflow-x-auto pb-1">
          {all.map((url, index) => (
            <button
              key={url}
              type="button"
              onClick={() => setActive(index)}
              aria-label={t(`Show photo ${index + 1}`, `ፎቶ ${index + 1} አሳይ`)}
              aria-current={index === active}
              className={cn(
                "relative h-16 w-24 shrink-0 overflow-hidden rounded-lg border-2 transition-all",
                index === active
                  ? "border-pitch"
                  : "border-transparent opacity-70 hover:opacity-100",
              )}
            >
              <Image
                src={url}
                alt=""
                fill
                draggable={false}
                sizes="96px"
                className="object-cover"
              />
            </button>
          ))}
        </div>
      )}

      {open && (
        <PhotoLightbox
          photos={all}
          index={active}
          title={name}
          onIndex={setActive}
          onClose={() => setOpen(false)}
        />
      )}
    </div>
  );
}
