"use client";

// ---------------------------------------------------------------------------
// The banner studio. Opening it shows the current cover large with three
// choices: Edit, Change, Delete. Edit is LinkedIn's image editor in miniature:
// drag to reposition inside the frame, zoom, straighten, quarter turns and
// flips, a few filters, and brightness and contrast. Save redraws the frame
// at 2400 by 750 and hands back a WebP for the usual cover upload.
// ---------------------------------------------------------------------------

import { useEffect, useRef, useState } from "react";
import {
  Check,
  FlipHorizontal2,
  FlipVertical2,
  ImagePlus,
  Loader2,
  Pencil,
  RotateCcw,
  RotateCw,
  Trash2,
  X,
} from "lucide-react";
import { useT } from "@/lib/i18n";

const OUT_W = 2400;
const OUT_H = 750;

const FILTERS: { key: string; en: string; am: string; css: string }[] = [
  { key: "none", en: "Original", am: "የመጀመሪያ", css: "" },
  { key: "mono", en: "Mono", am: "ሞኖ", css: "grayscale(1)" },
  { key: "warm", en: "Warm", am: "ሙቅ", css: "sepia(0.35) saturate(1.25)" },
  { key: "cool", en: "Cool", am: "ቀዝቃዛ", css: "saturate(1.1) hue-rotate(-12deg)" },
  { key: "fade", en: "Fade", am: "ደብዛዛ", css: "contrast(0.85) brightness(1.08) saturate(0.85)" },
];

type Tab = "crop" | "filter" | "adjust";

export function CoverStudio({
  coverUrl,
  busy,
  onClose,
  onPick,
  onSave,
  onDelete,
}: {
  coverUrl: string | null;
  busy: boolean;
  onClose: () => void;
  /** Open the file browser (the parent owns the input). */
  onPick: () => void;
  onSave: (file: File) => void;
  onDelete: () => void;
}) {
  const t = useT();
  const [editing, setEditing] = useState(false);

  if (editing && coverUrl) {
    return <CoverEditor src={coverUrl} onCancel={() => setEditing(false)} onSave={onSave} />;
  }

  return (
    <div className="pk-modal" role="dialog" aria-modal="true">
      <div className="pk-modal__box pk-cvm">
        <div className="pk-hlm__bar">
          <button type="button" className="pk-modal__close" onClick={onClose} aria-label={t("Close", "ዝጋ")}>
            <X className="h-[15px] w-[15px]" />
          </button>
          <h2 className="pk-hlm__title">{t("Cover photo", "የሽፋን ፎቶ")}</h2>
          <span className="w-[34px]" />
        </div>
        <div className="pk-cvm__frame">
          {coverUrl ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={coverUrl} alt="" />
          ) : (
            <p>{t("No cover yet. Choose a photo to start.", "ገና ሽፋን የለም። ፎቶ ይምረጡ።")}</p>
          )}
        </div>
        <div className="pk-cvm__actions">
          <button
            type="button"
            className="pk-ghostbtn"
            disabled={!coverUrl || busy}
            onClick={() => setEditing(true)}
          >
            <Pencil className="h-3.5 w-3.5" />
            {t("Edit", "አርትዕ")}
          </button>
          <button type="button" className="pk-ghostbtn" disabled={busy} onClick={onPick}>
            {busy ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <ImagePlus className="h-3.5 w-3.5" />}
            {t("Change", "ቀይር")}
          </button>
          <button
            type="button"
            className="pk-ghostbtn pk-ghostbtn--danger"
            disabled={!coverUrl || busy}
            onClick={onDelete}
          >
            <Trash2 className="h-3.5 w-3.5" />
            {t("Delete", "ሰርዝ")}
          </button>
        </div>
      </div>
    </div>
  );
}

function CoverEditor({
  src,
  onCancel,
  onSave,
}: {
  src: string;
  onCancel: () => void;
  onSave: (file: File) => void;
}) {
  const t = useT();
  const frameRef = useRef<HTMLDivElement>(null);
  const [tab, setTab] = useState<Tab>("crop");
  const [zoom, setZoom] = useState(1);
  const [tilt, setTilt] = useState(0);
  const [turns, setTurns] = useState(0);
  const [flipH, setFlipH] = useState(false);
  const [flipV, setFlipV] = useState(false);
  const [pan, setPan] = useState({ x: 0, y: 0 });
  const [filter, setFilter] = useState("none");
  const [brightness, setBrightness] = useState(100);
  const [contrast, setContrast] = useState(100);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [img, setImg] = useState<HTMLImageElement | null>(null);

  // Loaded once with CORS on, so the export canvas is allowed to read it.
  useEffect(() => {
    const el = new Image();
    el.crossOrigin = "anonymous";
    el.onload = () => setImg(el);
    el.onerror = () => setError(t("Could not open the cover for editing.", "ሽፋኑን ለማርትዕ መክፈት አልተቻለም።"));
    el.src = src;
  }, [src, t]);

  const preset = FILTERS.find((f) => f.key === filter)?.css ?? "";
  const filterCss = `${preset} brightness(${brightness / 100}) contrast(${contrast / 100})`.trim();
  const angle = turns * 90 + tilt;
  const transform = `translate(calc(-50% + ${pan.x}px), calc(-50% + ${pan.y}px)) rotate(${angle}deg) scale(${zoom * (flipH ? -1 : 1)}, ${zoom * (flipV ? -1 : 1)})`;

  const startDrag = (e: React.PointerEvent) => {
    const sx = e.clientX - pan.x;
    const sy = e.clientY - pan.y;
    const move = (ev: PointerEvent) => setPan({ x: ev.clientX - sx, y: ev.clientY - sy });
    const up = () => {
      window.removeEventListener("pointermove", move);
      window.removeEventListener("pointerup", up);
    };
    window.addEventListener("pointermove", move);
    window.addEventListener("pointerup", up);
  };

  const save = async () => {
    const frame = frameRef.current;
    if (!img || !frame || saving) return;
    setSaving(true);
    setError(null);
    try {
      const k = OUT_W / frame.clientWidth;
      const canvas = document.createElement("canvas");
      canvas.width = OUT_W;
      canvas.height = OUT_H;
      const ctx = canvas.getContext("2d");
      if (!ctx) throw new Error("no 2d context");
      ctx.imageSmoothingEnabled = true;
      ctx.imageSmoothingQuality = "high";
      ctx.fillStyle = "#0b1220";
      ctx.fillRect(0, 0, OUT_W, OUT_H);
      ctx.filter = filterCss;
      ctx.translate(OUT_W / 2 + pan.x * k, OUT_H / 2 + pan.y * k);
      ctx.rotate((angle * Math.PI) / 180);
      ctx.scale(zoom * (flipH ? -1 : 1), zoom * (flipV ? -1 : 1));
      // The frame shows the photo cover fitted; the same fit goes on the canvas.
      const s = Math.max(OUT_W / img.naturalWidth, OUT_H / img.naturalHeight);
      const dw = img.naturalWidth * s;
      const dh = img.naturalHeight * s;
      ctx.drawImage(img, -dw / 2, -dh / 2, dw, dh);
      const blob = await new Promise<Blob | null>((res) => canvas.toBlob(res, "image/webp", 0.9));
      if (!blob) throw new Error("encode failed");
      onSave(new File([blob], "cover.webp", { type: "image/webp" }));
    } catch {
      setError(t("Could not save the edit.", "አርትዖቱን ማስቀመጥ አልተቻለም።"));
      setSaving(false);
    }
  };

  return (
    <div className="pk-modal" role="dialog" aria-modal="true">
      <div className="pk-modal__box pk-cve">
        <div className="pk-hlm__bar">
          <h2 className="pk-hlm__title">{t("Edit image", "ምስል አርትዕ")}</h2>
          <button type="button" className="pk-modal__close" onClick={onCancel} aria-label={t("Close", "ዝጋ")}>
            <X className="h-[15px] w-[15px]" />
          </button>
        </div>

        <div className="pk-cve__body">
          <div ref={frameRef} className="pk-cve__frame" onPointerDown={startDrag}>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={src} alt="" draggable={false} style={{ transform, filter: filterCss }} />
          </div>

          <div className="pk-cve__side">
            <div className="pk-cve__tabs">
              {(["crop", "filter", "adjust"] as Tab[]).map((k) => (
                <button
                  key={k}
                  type="button"
                  className={tab === k ? "is-on" : ""}
                  onClick={() => setTab(k)}
                >
                  {k === "crop" ? t("Crop", "ቁረጥ") : k === "filter" ? t("Filter", "ማጣሪያ") : t("Adjust", "አስተካክል")}
                </button>
              ))}
            </div>

            {tab === "crop" && (
              <>
                <div className="pk-cve__icons">
                  <button type="button" onClick={() => setTurns((n) => (n + 3) % 4)} aria-label={t("Rotate left", "ወደ ግራ አዙር")}>
                    <RotateCcw className="h-[18px] w-[18px]" />
                  </button>
                  <button type="button" onClick={() => setTurns((n) => (n + 1) % 4)} aria-label={t("Rotate right", "ወደ ቀኝ አዙር")}>
                    <RotateCw className="h-[18px] w-[18px]" />
                  </button>
                  <button type="button" onClick={() => setFlipH((v) => !v)} aria-label={t("Flip horizontal", "አግድም ገልብጥ")}>
                    <FlipHorizontal2 className="h-[18px] w-[18px]" />
                  </button>
                  <button type="button" onClick={() => setFlipV((v) => !v)} aria-label={t("Flip vertical", "ቁመታዊ ገልብጥ")}>
                    <FlipVertical2 className="h-[18px] w-[18px]" />
                  </button>
                </div>
                <Slider label={t("Zoom", "አጉላ")} min={1} max={3} step={0.01} value={zoom} onChange={setZoom} />
                <Slider label={t("Rotate", "አዙር")} min={-45} max={45} step={1} value={tilt} onChange={setTilt} />
              </>
            )}

            {tab === "filter" && (
              <div className="pk-cve__filters">
                {FILTERS.map((f) => (
                  <button
                    key={f.key}
                    type="button"
                    className={filter === f.key ? "is-on" : ""}
                    onClick={() => setFilter(f.key)}
                  >
                    <span style={{ filter: f.css }}>
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img src={src} alt="" />
                    </span>
                    {t(f.en, f.am)}
                  </button>
                ))}
              </div>
            )}

            {tab === "adjust" && (
              <>
                <Slider label={t("Brightness", "ብሩህነት")} min={50} max={150} step={1} value={brightness} onChange={setBrightness} />
                <Slider label={t("Contrast", "ንፅፅር")} min={50} max={150} step={1} value={contrast} onChange={setContrast} />
              </>
            )}
          </div>
        </div>

        <div className="pk-cve__foot">
          {error && <p className="pk-help pk-help--error">{error}</p>}
          <button type="button" className="pk-btn pk-btn--secondary" onClick={onCancel}>
            {t("Cancel", "ይቅር")}
          </button>
          <button type="button" className="pk-btn pk-btn--primary" onClick={save} disabled={saving || !img}>
            {saving ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Check className="h-3.5 w-3.5" />}
            {t("Save changes", "ለውጦችን አስቀምጥ")}
          </button>
        </div>
      </div>
    </div>
  );
}

function Slider({
  label,
  min,
  max,
  step,
  value,
  onChange,
}: {
  label: string;
  min: number;
  max: number;
  step: number;
  value: number;
  onChange: (v: number) => void;
}) {
  return (
    <label className="pk-cve__slider">
      <span>{label}</span>
      <input
        type="range"
        min={min}
        max={max}
        step={step}
        value={value}
        onChange={(e) => onChange(Number(e.target.value))}
      />
    </label>
  );
}
