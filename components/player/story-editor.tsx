"use client";

// ---------------------------------------------------------------------------
// The story editor: pick a photo, dress it, share it.
//
// The photo fills a 9:16 stage. On top of it the player can drop text in six
// ink colors, icon stickers, and a location pill that either reads the phone's
// position or searches by name (both through OpenStreetMap's free geocoder).
// Every layer drags anywhere with one pointer. Share flattens the stage onto a
// 1080x1920 canvas and posts it through the same action stories always used,
// so nothing downstream changes.
// ---------------------------------------------------------------------------

import { useEffect, useMemo, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import {
  Check,
  Loader2,
  LocateFixed,
  MapPin,
  Search,
  Smile,
  Type,
  X,
} from "lucide-react";
import { useT } from "@/lib/i18n";
import { postStory } from "@/app/profile/actions";
import type { StoryActionState } from "@/app/profile/actions";

const INITIAL: StoryActionState = { ok: false };

const OUT_W = 1080;
const OUT_H = 1920;

const INKS = ["#ffffff", "#0b1220", "#4ade80", "#fbbf24", "#f87171", "#60a5fa"];

// Stickers are self-contained SVG strings so the export can rasterize them
// through a data URL image, no DOM snapshotting involved.
const STICKERS: { key: string; svg: string }[] = [
  {
    key: "ball",
    svg: '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="#ffffff" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="10" fill="#16a34a" stroke="#ffffff"/><path d="M12 12a5 5 0 0 0 5 5 8 8 0 0 1-5 5 8 8 0 0 1-5-5 5 5 0 0 0 5-5"/><path d="M12 12a5 5 0 0 1 5-5 8 8 0 0 0-5-5 8 8 0 0 0-5 5 5 5 0 0 1 5 5"/></svg>',
  },
  {
    key: "trophy",
    svg: '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="#fbbf24" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M6 9H4.5a2.5 2.5 0 0 1 0-5H6"/><path d="M18 9h1.5a2.5 2.5 0 0 0 0-5H18"/><path d="M4 22h16"/><path d="M10 14.66V17c0 .55-.47.98-.97 1.21C7.85 18.75 7 20.24 7 22"/><path d="M14 14.66V17c0 .55.47.98.97 1.21C16.15 18.75 17 20.24 17 22"/><path d="M18 2H6v7a6 6 0 0 0 12 0V2Z"/></svg>',
  },
  {
    key: "flame",
    svg: '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="#f87171" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M8.5 14.5A2.5 2.5 0 0 0 11 12c0-1.38-.5-2-1-3-1.072-2.143-.224-4.054 2-6 .5 2.5 2 4.9 4 6.5 2 1.6 3 3.5 3 5.5a7 7 0 1 1-14 0c0-1.153.433-2.294 1-3a2.5 2.5 0 0 0 2.5 2.5z"/></svg>',
  },
  {
    key: "heart",
    svg: '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="#4ade80" stroke="#4ade80" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M19 14c1.49-1.46 3-3.21 3-5.5A5.5 5.5 0 0 0 16.5 3c-1.76 0-3 .5-4.5 2-1.5-1.5-2.74-2-4.5-2A5.5 5.5 0 0 0 2 8.5c0 2.3 1.5 4.05 3 5.5l7 7Z"/></svg>',
  },
  {
    key: "star",
    svg: '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="#fbbf24" stroke="#fbbf24" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polygon points="12 2 15.09 8.26 22 9.27 17 14.14 18.18 21.02 12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26 12 2"/></svg>',
  },
  {
    key: "bolt",
    svg: '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="#60a5fa" stroke="#60a5fa" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M4 14a1 1 0 0 1-.78-1.63l9.9-10.2a.5.5 0 0 1 .86.46l-1.92 6.02A1 1 0 0 0 13 10h7a1 1 0 0 1 .78 1.63l-9.9 10.2a.5.5 0 0 1-.86-.46l1.92-6.02A1 1 0 0 0 11 14z"/></svg>',
  },
];

type Layer =
  | { id: number; kind: "text"; text: string; ink: string; size: number; x: number; y: number }
  | { id: number; kind: "sticker"; sticker: string; x: number; y: number }
  | { id: number; kind: "location"; label: string; x: number; y: number };

type Place = { label: string };

let nextId = 1;

export function StoryEditor({ file, onClose }: { file: File; onClose: () => void }) {
  const t = useT();
  const router = useRouter();
  const stageRef = useRef<HTMLDivElement>(null);
  const url = useMemo(() => URL.createObjectURL(file), [file]);
  useEffect(() => () => URL.revokeObjectURL(url), [url]);

  const [layers, setLayers] = useState<Layer[]>([]);
  const [selected, setSelected] = useState<number | null>(null);
  const [panel, setPanel] = useState<"none" | "text" | "sticker" | "place">("none");
  const [draft, setDraft] = useState("");
  const [ink, setInk] = useState(INKS[0]);
  const [placeQuery, setPlaceQuery] = useState("");
  const [places, setPlaces] = useState<Place[]>([]);
  const [placeBusy, setPlaceBusy] = useState(false);
  const [posting, setPosting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const active = layers.find((l) => l.id === selected) ?? null;

  const add = (layer: Layer) => {
    setLayers((ls) => [...ls, layer]);
    setSelected(layer.id);
    setPanel("none");
  };

  const addText = () => {
    const text = draft.trim();
    if (!text) return;
    add({ id: nextId++, kind: "text", text, ink, size: 30, x: 50, y: 44 });
    setDraft("");
  };

  const addPlace = (label: string) => {
    add({ id: nextId++, kind: "location", label, x: 50, y: 12 });
    setPlaces([]);
    setPlaceQuery("");
  };

  // Both lookups run against OpenStreetMap's public geocoder: no key, and the
  // only things sent are coordinates or the typed query.
  const locateMe = async () => {
    setPlaceBusy(true);
    setError(null);
    try {
      const pos = await new Promise<GeolocationPosition>((res, rej) =>
        navigator.geolocation.getCurrentPosition(res, rej, { timeout: 8000 }),
      );
      const r = await fetch(
        `https://nominatim.openstreetmap.org/reverse?lat=${pos.coords.latitude}&lon=${pos.coords.longitude}&format=json&zoom=14`,
        { headers: { Accept: "application/json" } },
      );
      const j = await r.json();
      const a = j.address ?? {};
      const label =
        a.suburb || a.neighbourhood || a.city_district || a.city || a.town || j.name;
      addPlace(String(label || "Addis Ababa"));
    } catch {
      setError(t("Could not read your location.", "አካባቢዎን ማንበብ አልተቻለም።"));
    } finally {
      setPlaceBusy(false);
    }
  };

  const searchPlaces = async () => {
    const q = placeQuery.trim();
    if (!q) return;
    setPlaceBusy(true);
    try {
      const r = await fetch(
        `https://nominatim.openstreetmap.org/search?q=${encodeURIComponent(q)}&format=json&limit=5`,
        { headers: { Accept: "application/json" } },
      );
      const j = (await r.json()) as { display_name: string }[];
      setPlaces(j.map((x) => ({ label: x.display_name.split(",").slice(0, 2).join(",") })));
    } catch {
      setPlaces([]);
    } finally {
      setPlaceBusy(false);
    }
  };

  // One pointer drags whichever layer it started on; positions live in stage
  // percentages so the export lands every layer exactly where it was seen.
  const startDrag = (e: React.PointerEvent, id: number) => {
    e.stopPropagation();
    setSelected(id);
    const stage = stageRef.current;
    if (!stage) return;
    const box = stage.getBoundingClientRect();
    const move = (ev: PointerEvent) => {
      const x = Math.min(97, Math.max(3, ((ev.clientX - box.left) / box.width) * 100));
      const y = Math.min(96, Math.max(4, ((ev.clientY - box.top) / box.height) * 100));
      setLayers((ls) => ls.map((l) => (l.id === id ? { ...l, x, y } : l)));
    };
    const up = () => {
      window.removeEventListener("pointermove", move);
      window.removeEventListener("pointerup", up);
    };
    window.addEventListener("pointermove", move);
    window.addEventListener("pointerup", up);
  };

  const share = async () => {
    if (posting) return;
    setPosting(true);
    setError(null);
    try {
      const blob = await flatten(url, layers);
      const fd = new FormData();
      fd.set("story_image", new File([blob], "story.webp", { type: "image/webp" }));
      fd.set("caption", "");
      const res = await postStory(INITIAL, fd);
      if (!res.ok) {
        setError(res.error ?? t("Could not post the story.", "ታሪኩን መለጠፍ አልተቻለም።"));
        setPosting(false);
        return;
      }
      router.refresh();
      onClose();
    } catch {
      setError(t("Could not post the story.", "ታሪኩን መለጠፍ አልተቻለም።"));
      setPosting(false);
    }
  };

  return (
    <div className="pk-sed" role="dialog" aria-modal="true" aria-label={t("New story", "አዲስ ታሪክ")}>
      <div className="pk-sed__top">
        <button type="button" className="pk-sed__round" onClick={onClose} aria-label={t("Close", "ዝጋ")}>
          <X className="h-[18px] w-[18px]" />
        </button>
        <div className="pk-sed__tools">
          <button
            type="button"
            className={`pk-sed__round ${panel === "text" ? "is-on" : ""}`}
            onClick={() => setPanel(panel === "text" ? "none" : "text")}
            aria-label={t("Add text", "ጽሑፍ ያክሉ")}
          >
            <Type className="h-[18px] w-[18px]" />
          </button>
          <button
            type="button"
            className={`pk-sed__round ${panel === "sticker" ? "is-on" : ""}`}
            onClick={() => setPanel(panel === "sticker" ? "none" : "sticker")}
            aria-label={t("Stickers", "ተለጣፊዎች")}
          >
            <Smile className="h-[18px] w-[18px]" />
          </button>
          <button
            type="button"
            className={`pk-sed__round ${panel === "place" ? "is-on" : ""}`}
            onClick={() => setPanel(panel === "place" ? "none" : "place")}
            aria-label={t("Location", "አካባቢ")}
          >
            <MapPin className="h-[18px] w-[18px]" />
          </button>
        </div>
      </div>

      <div ref={stageRef} className="pk-sed__stage" onPointerDown={() => setSelected(null)}>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={url} alt="" draggable={false} />
        {layers.map((l) => (
          <div
            key={l.id}
            className={`pk-sed__layer ${selected === l.id ? "is-picked" : ""}`}
            style={{ left: `${l.x}%`, top: `${l.y}%` }}
            onPointerDown={(e) => startDrag(e, l.id)}
          >
            {l.kind === "text" && (
              <span className="pk-sed__text" style={{ color: l.ink, fontSize: l.size }}>
                {l.text}
              </span>
            )}
            {l.kind === "sticker" && (
              <span
                className="pk-sed__sticker"
                dangerouslySetInnerHTML={{ __html: STICKERS.find((s) => s.key === l.sticker)?.svg ?? "" }}
              />
            )}
            {l.kind === "location" && (
              <span className="pk-sed__place">
                <MapPin className="h-3.5 w-3.5" />
                {l.label}
              </span>
            )}
            {selected === l.id && (
              <button
                type="button"
                className="pk-sed__zap"
                aria-label={t("Remove", "አስወግድ")}
                onPointerDown={(e) => e.stopPropagation()}
                onClick={(e) => {
                  e.stopPropagation();
                  setLayers((ls) => ls.filter((x) => x.id !== l.id));
                  setSelected(null);
                }}
              >
                <X className="h-3 w-3" />
              </button>
            )}
          </div>
        ))}
      </div>

      {panel === "text" && (
        <div className="pk-sed__panel">
          <input
            value={draft}
            onChange={(e) => setDraft(e.target.value)}
            onKeyDown={(e) => e.key === "Enter" && addText()}
            placeholder={t("Say something", "የሆነ ነገር ይበሉ")}
            autoFocus
          />
          <div className="pk-sed__inks">
            {INKS.map((c) => (
              <button
                key={c}
                type="button"
                className={ink === c ? "is-on" : ""}
                style={{ background: c }}
                onClick={() => setInk(c)}
                aria-label={c}
              />
            ))}
          </div>
          <button type="button" className="pk-btn pk-btn--primary pk-btn--sm" onClick={addText}>
            <Check className="h-3.5 w-3.5" />
            {t("Place", "አስቀምጥ")}
          </button>
        </div>
      )}

      {panel === "sticker" && (
        <div className="pk-sed__panel pk-sed__panel--grid">
          {STICKERS.map((s) => (
            <button
              key={s.key}
              type="button"
              className="pk-sed__pick"
              onClick={() => add({ id: nextId++, kind: "sticker", sticker: s.key, x: 50, y: 30 })}
              dangerouslySetInnerHTML={{ __html: s.svg }}
              aria-label={s.key}
            />
          ))}
        </div>
      )}

      {panel === "place" && (
        <div className="pk-sed__panel pk-sed__panel--col">
          <button type="button" className="pk-ghostbtn" onClick={locateMe} disabled={placeBusy}>
            {placeBusy ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <LocateFixed className="h-3.5 w-3.5" />}
            {t("Use my location", "አካባቢዬን ተጠቀም")}
          </button>
          <div className="pk-sed__search">
            <input
              value={placeQuery}
              onChange={(e) => setPlaceQuery(e.target.value)}
              onKeyDown={(e) => e.key === "Enter" && searchPlaces()}
              placeholder={t("Search a place", "ቦታ ይፈልጉ")}
            />
            <button type="button" onClick={searchPlaces} aria-label={t("Search", "ፈልግ")}>
              <Search className="h-4 w-4" />
            </button>
          </div>
          {places.map((p) => (
            <button key={p.label} type="button" className="pk-sed__place-row" onClick={() => addPlace(p.label)}>
              <MapPin className="h-3.5 w-3.5" />
              {p.label}
            </button>
          ))}
        </div>
      )}

      <div className="pk-sed__foot">
        {error && <p className="pk-sed__error">{error}</p>}
        {active?.kind === "text" && (
          <div className="pk-sed__inks pk-sed__inks--float">
            {INKS.map((c) => (
              <button
                key={c}
                type="button"
                className={active.ink === c ? "is-on" : ""}
                style={{ background: c }}
                onClick={() =>
                  setLayers((ls) => ls.map((l) => (l.id === active.id ? { ...l, ink: c } : l)))
                }
                aria-label={c}
              />
            ))}
          </div>
        )}
        <button type="button" className="pk-btn pk-btn--primary pk-sed__share" onClick={share} disabled={posting}>
          {posting && <Loader2 className="h-4 w-4 animate-spin" />}
          {t("Share story", "ታሪክ አጋራ")}
        </button>
      </div>
    </div>
  );
}

/** Draw the stage at full story resolution and hand back a WebP blob. */
async function flatten(bgUrl: string, layers: Layer[]): Promise<Blob> {
  const bg = await loadImage(bgUrl);
  const canvas = document.createElement("canvas");
  canvas.width = OUT_W;
  canvas.height = OUT_H;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("no 2d context");
  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = "high";

  // Cover fit, centered, the same crop the stage previewed.
  const scale = Math.max(OUT_W / bg.width, OUT_H / bg.height);
  const dw = bg.width * scale;
  const dh = bg.height * scale;
  ctx.fillStyle = "#000";
  ctx.fillRect(0, 0, OUT_W, OUT_H);
  ctx.drawImage(bg, (OUT_W - dw) / 2, (OUT_H - dh) / 2, dw, dh);

  // The preview stage is 360 CSS px wide; everything scales off that ratio.
  const k = OUT_W / 360;
  for (const l of layers) {
    const x = (l.x / 100) * OUT_W;
    const y = (l.y / 100) * OUT_H;
    if (l.kind === "text") {
      ctx.font = `700 ${l.size * k}px "Space Grotesk", "Noto Sans Ethiopic", sans-serif`;
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.shadowColor = "rgba(0,0,0,.45)";
      ctx.shadowBlur = 14 * (k / 3);
      ctx.fillStyle = l.ink;
      ctx.fillText(l.text, x, y);
      ctx.shadowBlur = 0;
    } else if (l.kind === "sticker") {
      const svg = STICKERS.find((s) => s.key === l.sticker)?.svg;
      if (!svg) continue;
      const img = await loadImage(`data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`);
      const side = 84 * k;
      ctx.drawImage(img, x - side / 2, y - side / 2, side, side);
    } else {
      const label = l.label;
      ctx.font = `700 ${15 * k}px "Space Grotesk", "Noto Sans Ethiopic", sans-serif`;
      const tw = ctx.measureText(label).width;
      const padX = 14 * k;
      const h = 34 * k;
      const w = tw + padX * 2 + 20 * k;
      const rx = x - w / 2;
      const ry = y - h / 2;
      ctx.fillStyle = "rgba(255,255,255,.95)";
      roundRect(ctx, rx, ry, w, h, h / 2);
      ctx.fill();
      // The pin glyph, drawn by hand: a teardrop over a dot.
      ctx.fillStyle = "#16a34a";
      ctx.beginPath();
      ctx.arc(rx + padX + 6 * k, y - 2 * k, 6 * k, Math.PI, 2 * Math.PI);
      ctx.lineTo(rx + padX + 6 * k, y + 8 * k);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = "#0b1220";
      ctx.textAlign = "left";
      ctx.textBaseline = "middle";
      ctx.fillText(label, rx + padX + 16 * k, y);
    }
  }

  const blob = await new Promise<Blob | null>((res) => canvas.toBlob(res, "image/webp", 0.9));
  if (!blob) throw new Error("encode failed");
  return blob;
}

function roundRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number,
) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function loadImage(src: string): Promise<HTMLImageElement> {
  return new Promise((res, rej) => {
    const img = new Image();
    img.onload = () => res(img);
    img.onerror = rej;
    img.src = src;
  });
}
