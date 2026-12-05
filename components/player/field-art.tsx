"use client";

import { useEffect, useRef, useState, type CSSProperties } from "react";
import { cn, resizedPhoto } from "@/lib/utils";
import type { Field } from "@/types/database";

/** A field's photo under a fixed wash, over the drawn pitch, which also stands in when the photo fails. */
export function FieldArt({ field, width = 640, className, lx = "50%" }: { field: Pick<Field, "image_url">; width?: 256 | 640 | 1080; className?: string; lx?: string }) {
  const [failed, setFailed] = useState(false);
  const [loaded, setLoaded] = useState(false);
  const img = useRef<HTMLImageElement>(null);
  const photo = field.image_url && !failed;
  // A cached photo can finish before hydration, when onLoad has no listener yet.
  useEffect(() => {
    const el = img.current;
    if (!el?.complete) return;
    if (el.naturalWidth > 0) setLoaded(true);
    else setFailed(true);
  }, []);
  return (
    <span className={cn("pk-fart", photo && "has-photo", loaded && "is-loaded", className)} style={{ "--lx": lx } as CSSProperties} aria-hidden>
      <svg viewBox="0 0 400 250" preserveAspectRatio="xMidYMid slice" className="pk-fart__lines">
        <g fill="none" stroke="#fff" strokeOpacity="0.15" strokeWidth="2">
          <path d="M60 260 L140 70 L260 70 L340 260" />
          <path d="M170 70 L176 92 L224 92 L230 70" />
          <ellipse cx="200" cy="170" rx="56" ry="16" />
        </g>
      </svg>
      {photo && (
        // eslint-disable-next-line @next/next/no-img-element
        <img
          ref={img}
          src={resizedPhoto(field.image_url!, width)}
          alt=""
          loading="lazy"
          decoding="async"
          className="pk-fart__photo"
          onLoad={() => setLoaded(true)}
          onError={() => setFailed(true)}
        />
      )}
    </span>
  );
}
