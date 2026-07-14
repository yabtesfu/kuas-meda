"use client";

import { useState } from "react";
import { MapPin, Navigation, ExternalLink } from "lucide-react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { useT } from "@/lib/i18n";

/**
 * Google Maps for a field location.
 *
 * We geocode by the field's real place name / address (`query`) rather than raw
 * coordinates, so the pin lands on the actual landmark Google knows (e.g. "Bole
 * Medhanialem, Addis Ababa") instead of an approximate lat/lng. Coordinates are
 * used only as a fallback when no place text is available.
 *
 * By default this uses Google's keyless embed (`output=embed`) so the demo
 * shows a real, interactive Google map with a pin without any API key. Set
 * NEXT_PUBLIC_GOOGLE_MAPS_API_KEY to upgrade to the official Maps Embed API.
 */
export function FieldMap({
  latitude,
  longitude,
  name,
  address,
  query,
  className,
}: {
  latitude?: number | null;
  longitude?: number | null;
  name: string;
  address?: string;
  query?: string;
  className?: string;
}) {
  const [loaded, setLoaded] = useState(false);
  const t = useT();

  // Prefer a geocodable place string; fall back to coordinates.
  const place = (query || address || "").trim();
  const hasCoords = latitude != null && longitude != null;

  if (!place && !hasCoords) {
    return (
      <div
        className={cn(
          "flex flex-col items-center justify-center gap-2 rounded-2xl border border-dashed border-border bg-muted/40 p-10 text-center",
          className,
        )}
      >
        <MapPin className="h-7 w-7 text-muted-foreground" />
        <p className="text-sm font-medium">{t("Map coming soon", "ካርታ በቅርቡ ይመጣል")}</p>
        <p className="text-xs text-muted-foreground">
          {t(
            "This field hasn't pinned its exact location yet.",
            "ይህ ሜዳ ትክክለኛ ቦታውን ገና አልሰካም።",
          )}
        </p>
      </div>
    );
  }

  const apiKey = process.env.NEXT_PUBLIC_GOOGLE_MAPS_API_KEY;
  // q is what Google geocodes: the place name, or "lat,lng" as a fallback.
  const q = place ? encodeURIComponent(place) : `${latitude},${longitude}`;

  const src = apiKey
    ? `https://www.google.com/maps/embed/v1/place?key=${apiKey}&q=${q}&zoom=16`
    : `https://www.google.com/maps?q=${q}&z=16&output=embed`;

  const linkUrl = `https://www.google.com/maps/search/?api=1&query=${q}`;
  const directionsUrl = `https://www.google.com/maps/dir/?api=1&destination=${q}`;

  return (
    <div className={cn("overflow-hidden rounded-2xl border border-border", className)}>
      <div className="relative aspect-[16/10] w-full bg-muted">
        {/* Shimmer while the iframe loads */}
        {!loaded && (
          <div className="absolute inset-0 overflow-hidden">
            <div className="h-full w-full bg-muted" />
            <div className="absolute inset-0 -translate-x-full animate-shimmer bg-gradient-to-r from-transparent via-white/60 to-transparent" />
          </div>
        )}
        <iframe
          title={`Map of ${name}`}
          src={src}
          loading="lazy"
          referrerPolicy="no-referrer-when-downgrade"
          onLoad={() => setLoaded(true)}
          className={cn(
            "h-full w-full border-0 transition-opacity duration-500",
            loaded ? "opacity-100" : "opacity-0",
          )}
          allowFullScreen
        />
      </div>

      <div className="flex flex-wrap items-center justify-between gap-3 border-t border-border bg-card p-4">
        <div className="flex min-w-0 items-start gap-2">
          <span className="relative mt-0.5 flex h-4 w-4 shrink-0">
            <span className="absolute inline-flex h-full w-full animate-pulse-ring rounded-full bg-pitch/60" />
            <span className="relative inline-flex h-4 w-4 items-center justify-center rounded-full bg-pitch">
              <MapPin className="h-2.5 w-2.5 text-white" />
            </span>
          </span>
          <div className="min-w-0">
            <p className="truncate text-sm font-semibold">{name}</p>
            {address && (
              <p className="truncate text-xs text-muted-foreground">{address}</p>
            )}
          </div>
        </div>
        <div className="flex gap-2">
          <Button asChild size="sm" variant="outline">
            <a href={linkUrl} target="_blank" rel="noopener noreferrer">
              <ExternalLink className="h-4 w-4" /> {t("View", "ይመልከቱ")}
            </a>
          </Button>
          <Button asChild size="sm">
            <a href={directionsUrl} target="_blank" rel="noopener noreferrer">
              <Navigation className="h-4 w-4" /> {t("Directions", "አቅጣጫ")}
            </a>
          </Button>
        </div>
      </div>
    </div>
  );
}
