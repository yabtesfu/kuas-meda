"use client";

// ---------------------------------------------------------------------------
// MapLinkInput - paste a map link, get a pinned preview.
//
// The admin pastes a Google Maps / Apple Maps / OpenStreetMap link (or bare
// "lat, lng"). Full links parse instantly in the browser; shortened ones
// (maps.app.goo.gl) are expanded by the resolveMapLink server action. A found
// location renders as an embedded map pinned on the spot, and the parsed
// coordinates ride along as hidden latitude/longitude form fields. A link
// that resolves to nothing shows "Location not found on map".
// ---------------------------------------------------------------------------

import { useEffect, useRef, useState } from "react";
import { AlertCircle, Loader2, MapPin } from "lucide-react";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useT } from "@/lib/i18n";
import { parseMapCoords, looksLikeMapUrl, type MapPoint } from "@/lib/map-link";
import { resolveMapLink } from "@/app/dashboard/admin/actions";

type Status = "idle" | "checking" | "found" | "notfound";

export function MapLinkInput({
  id = "f-maplink",
  onPoint,
}: {
  id?: string;
  /** Fired when a pasted link resolves to a pin. */
  onPoint?: (point: MapPoint) => void;
}) {
  const t = useT();
  const [link, setLink] = useState("");
  const [status, setStatus] = useState<Status>("idle");
  const [pointState, setPoint] = useState<MapPoint | null>(null);
  const requestSeq = useRef(0);
  // Ref, so the lookup effect doesn't rerun when the parent re-renders.
  const onPointRef = useRef(onPoint);
  useEffect(() => {
    onPointRef.current = onPoint;
  });

  useEffect(() => {
    const seq = ++requestSeq.current;
    const text = link.trim();

    if (!text) {
      setStatus("idle");
      setPoint(null);
      return;
    }

    // Full links and bare coordinates parse right here, no round trip.
    const local = parseMapCoords(text);
    if (local) {
      setStatus("found");
      setPoint(local);
      onPointRef.current?.(local);
      return;
    }

    if (!looksLikeMapUrl(text)) {
      setStatus("notfound");
      setPoint(null);
      return;
    }

    // A URL with no visible coordinates (shortened / place link): let the
    // server expand it. Debounced so we don't fetch on every keystroke.
    setStatus("checking");
    const timer = window.setTimeout(async () => {
      try {
        const res = await resolveMapLink(text);
        if (requestSeq.current !== seq) return; // stale, the link changed
        if (res.ok && res.lat !== undefined && res.lng !== undefined) {
          setStatus("found");
          setPoint({ lat: res.lat, lng: res.lng });
          onPointRef.current?.({ lat: res.lat, lng: res.lng });
        } else {
          setStatus("notfound");
          setPoint(null);
        }
      } catch {
        if (requestSeq.current === seq) {
          setStatus("notfound");
          setPoint(null);
        }
      }
    }, 600);
    return () => window.clearTimeout(timer);
  }, [link]);

  return (
    <div className="sm:col-span-2">
      <Label htmlFor={id}>
        {t("Location link", "የካርታ አገናኝ")}{" "}
        <span className="font-normal text-muted-foreground">
          {t("Google Maps, Apple Maps or OSM", "Google Maps, Apple Maps ወይም OSM")}
        </span>
      </Label>
      <Input
        id={id}
        name="map_link"
        value={link}
        onChange={(e) => setLink(e.target.value)}
        placeholder="https://maps.app.goo.gl/…"
        autoComplete="off"
        spellCheck={false}
      />

      {/* Parsed coordinates travel with the form; nothing found = nothing sent. */}
      <input type="hidden" name="latitude" value={pointState ? String(pointState.lat) : ""} />
      <input type="hidden" name="longitude" value={pointState ? String(pointState.lng) : ""} />

      {status === "checking" && (
        <p className="mt-2 flex items-center gap-1.5 text-sm text-muted-foreground">
          <Loader2 className="h-3.5 w-3.5 animate-spin" />
          {t("Looking up the location…", "አካባቢው በመፈለግ ላይ…")}
        </p>
      )}

      {status === "notfound" && (
        <p
          role="alert"
          className="mt-2 flex items-center gap-1.5 text-sm text-red-600 dark:text-red-400"
        >
          <AlertCircle className="h-3.5 w-3.5 shrink-0" />
          {t("Location not found on map.", "አካባቢው በካርታው ላይ አልተገኘም።")}
        </p>
      )}

      {status === "found" && pointState && (
        <div className="mt-3">
          <p className="mb-2 flex items-center gap-1.5 text-sm text-pitch dark:text-pitch-light">
            <MapPin className="h-3.5 w-3.5" />
            {t("Pinned at", "የተመረጠው ቦታ")} {pointState.lat.toFixed(6)}, {pointState.lng.toFixed(6)}
          </p>
          <iframe
            title={t("Pinned location preview", "የተመረጠው ቦታ ቅድመ እይታ")}
            src={`https://maps.google.com/maps?q=${pointState.lat},${pointState.lng}&z=16&output=embed`}
            className="h-56 w-full rounded-xl border border-border"
            loading="lazy"
            referrerPolicy="no-referrer-when-downgrade"
          />
        </div>
      )}
    </div>
  );
}
