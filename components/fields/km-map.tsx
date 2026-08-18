"use client";

// ---------------------------------------------------------------------------
// KmMap - the satellite map used on the fields directory.
//
// Plain Leaflet rather than react-leaflet: the design only needs custom
// divIcon pins, a popup, and a bounds fit, and driving Leaflet directly keeps
// the map out of React's render path entirely. Panning or hovering never
// re-renders a component.
//
// Two modes:
//   mini   - a decorative square in the hero collage. Every interaction is
//            disabled and the pin is a glowing dot.
//   normal - price-pill pins, popups, and a scroll-wheel zoom that only arms
//            itself after a click, so scrolling the page over the map doesn't
//            zoom it by accident.
//
// Must be loaded with `ssr: false` - Leaflet touches `window` at import time.
// ---------------------------------------------------------------------------

import { useEffect, useRef } from "react";
import L from "leaflet";
import "leaflet/dist/leaflet.css";

export type MapField = {
  id: string;
  lat: number;
  lng: number;
  name: string;
  /** Sub-line in the popup, e.g. "Bole · 1,200 Br/hr". */
  sub: string;
  /** Pin text, e.g. "1.4k". */
  label: string;
  tone: "open" | "dim" | "paused";
};

type KmMapProps = {
  fields: MapField[];
  /** One field: centre on it instead of fitting bounds, and skip popups. */
  single?: boolean;
  /** Decorative mode - no interaction, dot pin. */
  mini?: boolean;
  /** Card being hovered, so its pin can lift. */
  hoverId?: string | null;
  /** Called when a popup's "View & book" is pressed. */
  onOpen?: (id: string) => void;
  ariaLabel?: string;
};

const ESRI_TILES =
  "https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}";
const ADDIS_CENTRE: [number, number] = [9.01, 38.78];

/** Escape anything that lands inside the popup's HTML string. */
const esc = (value: string) =>
  value.replace(/[&<>"']/g, (c) =>
    c === "&" ? "&amp;"
      : c === "<" ? "&lt;"
      : c === ">" ? "&gt;"
      : c === '"' ? "&quot;"
      : "&#39;",
  );

export function KmMap({
  fields,
  single = false,
  mini = false,
  hoverId = null,
  onOpen,
  ariaLabel,
}: KmMapProps) {
  const boxRef = useRef<HTMLDivElement>(null);
  const mapRef = useRef<L.Map | null>(null);
  const layerRef = useRef<L.LayerGroup | null>(null);
  // Signatures let us skip redraws when nothing visible actually changed.
  const drawSig = useRef("");
  const fitSig = useRef("");
  // Latest props for the imperative draw, without re-running the init effect.
  const latest = useRef({ fields, single, mini, hoverId, onOpen });
  latest.current = { fields, single, mini, hoverId, onOpen };

  useEffect(() => {
    const box = boxRef.current;
    if (!box || mapRef.current) return;

    const { mini: isMini } = latest.current;
    const map = L.map(box, {
      scrollWheelZoom: false,
      zoomControl: !isMini,
      dragging: !isMini,
      touchZoom: !isMini,
      doubleClickZoom: !isMini,
      keyboard: !isMini,
      boxZoom: !isMini,
      attributionControl: !isMini,
    });

    if (!isMini) {
      // Arm the wheel only once the map has been clicked, so a page scroll
      // passing over it doesn't hijack the wheel.
      map.on("click", () => map.scrollWheelZoom.enable());
      map.on("mouseout", () => map.scrollWheelZoom.disable());
    }

    L.tileLayer(ESRI_TILES, {
      attribution: "© Esri, Maxar, Earthstar Geographics",
      maxZoom: 19,
      maxNativeZoom: 18,
    }).addTo(map);
    map.setView(ADDIS_CENTRE, 12);

    mapRef.current = map;
    layerRef.current = L.layerGroup().addTo(map);

    const onClick = (event: MouseEvent) => {
      const target = (event.target as HTMLElement | null)?.closest?.(
        "[data-km-open]",
      );
      const id = target?.getAttribute("data-km-open");
      if (id) latest.current.onOpen?.(id);
    };
    box.addEventListener("click", onClick);

    // Leaflet measures on mount; the panel is often still settling.
    const settle = window.setTimeout(() => {
      map.invalidateSize();
      fitSig.current = "";
      draw();
    }, 120);

    return () => {
      window.clearTimeout(settle);
      box.removeEventListener("click", onClick);
      map.remove();
      mapRef.current = null;
      layerRef.current = null;
      drawSig.current = "";
      fitSig.current = "";
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  function draw() {
    const map = mapRef.current;
    const layer = layerRef.current;
    if (!map || !layer) return;

    const p = latest.current;
    const sig =
      p.fields.map((f) => `${f.id}${f.tone}${f.label}`).join("|") +
      `~${p.hoverId ?? ""}`;
    if (sig === drawSig.current) return;
    drawSig.current = sig;

    layer.clearLayers();
    for (const f of p.fields) {
      const selected = p.hoverId === f.id ? "1" : "0";
      const icon = L.divIcon({
        className: "km-pin-wrap",
        html: p.mini
          ? '<div class="km-pin-dot"></div>'
          : `<div class="km-pin" data-tone="${f.tone}" data-sel="${selected}">${esc(f.label)}</div>`,
        iconSize: [0, 0],
      });
      const marker = L.marker([f.lat, f.lng], { icon }).addTo(layer);
      if (!p.single) {
        marker.bindPopup(
          `<div style="min-width:172px">
             <p style="margin:0;font-weight:700;font-size:13.5px">${esc(f.name)}</p>
             <p style="margin:3px 0 9px;font-size:12px;opacity:.66">${esc(f.sub)}</p>
             <button data-km-open="${esc(f.id)}" style="all:unset;cursor:pointer;display:inline-block;background:#16a34a;color:#fff;font:600 12px inherit;padding:6px 14px;border-radius:999px">View &amp; book</button>
           </div>`,
          { closeButton: false },
        );
      }
    }

    const nextFit = p.fields.map((f) => f.id).join(",");
    if (nextFit && nextFit !== fitSig.current) {
      fitSig.current = nextFit;
      if (p.fields.length === 1) {
        map.setView([p.fields[0].lat, p.fields[0].lng], p.mini ? 12 : 15);
      } else {
        map.fitBounds(
          L.latLngBounds(p.fields.map((f) => [f.lat, f.lng] as [number, number])).pad(0.16),
        );
      }
    }
  }

  // Re-draw whenever the pins or the hovered card change.
  useEffect(draw);

  return (
    <div className="km-map absolute inset-0 z-0" role="img" aria-label={ariaLabel}>
      <div ref={boxRef} className="absolute inset-0" />
    </div>
  );
}

export default KmMap;
