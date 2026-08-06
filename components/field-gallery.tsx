"use client";

import { useState } from "react";
import Image from "next/image";
import { Badge } from "@/components/ui/badge";
import { cn } from "@/lib/utils";
import { useT } from "@/lib/i18n";
import type { FieldImage } from "@/types/database";

/**
 * Photo gallery for a field: one large image with thumbnails underneath.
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

  // The card image leads, then the gallery — de-duplicated in case the card
  // image is also in the gallery.
  const all = [
    ...(cover ? [cover] : []),
    ...images.map((i) => i.url).filter((url) => url !== cover),
  ];

  const [active, setActive] = useState(0);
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
      <div className="relative aspect-[16/9] w-full overflow-hidden rounded-2xl bg-muted">
        <Image
          key={current}
          src={current}
          alt={t(`${name} — photo ${active + 1}`, `${name} — ፎቶ ${active + 1}`)}
          fill
          sizes="(max-width: 1024px) 100vw, 60vw"
          className="object-cover"
          priority
        />
        {badge && (
          <Badge variant="navy" className="absolute left-4 top-4">
            {badge}
          </Badge>
        )}
      </div>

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
                sizes="96px"
                className="object-cover"
              />
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
