"use client";

// ---------------------------------------------------------------------------
// AvatarCropModal - pick which part of the photo becomes the profile picture.
//
// The image sits under a fixed circular window: drag to pan, use the slider
// (or mouse wheel) to zoom, then Apply renders exactly what's inside the
// circle to a 512x512 JPEG and hands it back as a File for upload. No
// dependencies - one pointer handler, one canvas draw.
// ---------------------------------------------------------------------------

import { useEffect, useRef, useState } from "react";
import { Check, Loader2, X, ZoomIn } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useT } from "@/lib/i18n";
import { stepDown } from "@/lib/images";

const VIEW = 288; // CSS px of the square crop viewport
const OUT = 512; // exported avatar resolution

export function AvatarCropModal({
  file,
  onCancel,
  onApply,
}: {
  file: File;
  onCancel: () => void;
  onApply: (cropped: File) => void;
}) {
  const t = useT();
  const [src, setSrc] = useState<string | null>(null);
  const [size, setSize] = useState<{ w: number; h: number } | null>(null);
  const [zoom, setZoom] = useState(1);
  const [offset, setOffset] = useState({ x: 0, y: 0 });
  const [busy, setBusy] = useState(false);
  const imgRef = useRef<HTMLImageElement>(null);
  const drag = useRef<{ id: number; startX: number; startY: number; baseX: number; baseY: number } | null>(null);

  useEffect(() => {
    const url = URL.createObjectURL(file);
    setSrc(url);
    return () => URL.revokeObjectURL(url);
  }, [file]);

  // The image always covers the circle: scale floor fits the short edge.
  const coverScale = size ? VIEW / Math.min(size.w, size.h) : 1;
  const scale = coverScale * zoom;

  const clampOffset = (x: number, y: number, z = zoom) => {
    if (!size) return { x, y };
    const s = coverScale * z;
    const maxX = Math.max(0, (size.w * s - VIEW) / 2);
    const maxY = Math.max(0, (size.h * s - VIEW) / 2);
    return {
      x: Math.min(maxX, Math.max(-maxX, x)),
      y: Math.min(maxY, Math.max(-maxY, y)),
    };
  };

  const setZoomClamped = (z: number) => {
    const next = Math.min(4, Math.max(1, z));
    setZoom(next);
    setOffset((o) => clampOffset(o.x, o.y, next));
  };

  const apply = async () => {
    if (!size || !imgRef.current || busy) return;
    setBusy(true);
    try {
      // Viewport top-left, in source-image pixels.
      const sx = (size.w * scale - VIEW) / 2 / scale - offset.x / scale;
      const sy = (size.h * scale - VIEW) / 2 / scale - offset.y / scale;
      const sw = VIEW / scale;
      // Lift the cropped region out at its native resolution first, then walk
      // it down in halving steps: one long drawImage jump lets the sampler
      // skip pixels and lands a soft, smeared avatar.
      const region = document.createElement("canvas");
      const side = Math.max(OUT, Math.min(4096, Math.round(sw)));
      region.width = side;
      region.height = side;
      const rctx = region.getContext("2d");
      if (!rctx) throw new Error("no 2d context");
      rctx.imageSmoothingEnabled = true;
      rctx.imageSmoothingQuality = "high";
      rctx.drawImage(imgRef.current, sx, sy, sw, sw, 0, 0, side, side);
      const canvas = stepDown(region, side, side, OUT, OUT);
      const blob = await new Promise<Blob | null>((resolve) =>
        canvas.toBlob(resolve, "image/webp", 0.92),
      );
      if (!blob) throw new Error("crop failed");
      onApply(new File([blob], "avatar.webp", { type: "image/webp" }));
    } catch {
      setBusy(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 grid place-items-center bg-black/70 p-4">
      <div className="w-full max-w-sm rounded-2xl border border-border bg-background p-5 shadow-2xl">
        <div className="flex items-center justify-between">
          <h3 className="font-bold">{t("Crop your picture", "ፎቶዎን ይከርክሙ")}</h3>
          <button
            type="button"
            onClick={onCancel}
            className="rounded-full p-1.5 text-muted-foreground hover:bg-muted"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
        <p className="mt-1 text-xs text-muted-foreground">
          {t("Drag to position, zoom to frame the part you want.", "ለማስቀመጥ ይጎትቱ፣ የሚፈልጉትን ክፍል ለማስተካከል ያጉሉ።")}
        </p>

        <div
          className="relative mx-auto mt-4 touch-none select-none overflow-hidden rounded-xl bg-black"
          style={{ width: VIEW, height: VIEW, cursor: drag.current ? "grabbing" : "grab" }}
          onPointerDown={(e) => {
            (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
            drag.current = {
              id: e.pointerId,
              startX: e.clientX,
              startY: e.clientY,
              baseX: offset.x,
              baseY: offset.y,
            };
          }}
          onPointerMove={(e) => {
            const d = drag.current;
            if (!d || d.id !== e.pointerId) return;
            setOffset(clampOffset(d.baseX + (e.clientX - d.startX), d.baseY + (e.clientY - d.startY)));
          }}
          onPointerUp={() => (drag.current = null)}
          onPointerCancel={() => (drag.current = null)}
          onWheel={(e) => setZoomClamped(zoom - e.deltaY * 0.0015)}
        >
          {src && (
            // eslint-disable-next-line @next/next/no-img-element
            <img
              ref={imgRef}
              src={src}
              alt=""
              draggable={false}
              onLoad={(e) => {
                const el = e.currentTarget;
                setSize({ w: el.naturalWidth, h: el.naturalHeight });
              }}
              className="absolute left-1/2 top-1/2 max-w-none"
              style={
                size
                  ? {
                      width: size.w * scale,
                      height: size.h * scale,
                      transform: `translate(calc(-50% + ${offset.x}px), calc(-50% + ${offset.y}px))`,
                    }
                  : { opacity: 0 }
              }
            />
          )}
          {/* Everything outside the circle dims; the circle is the crop. */}
          <div
            aria-hidden
            className="pointer-events-none absolute inset-0 rounded-full border-2 border-white/80 shadow-[0_0_0_999px_rgba(0,0,0,0.55)]"
          />
        </div>

        <div className="mt-4 flex items-center gap-3">
          <ZoomIn className="h-4 w-4 shrink-0 text-muted-foreground" />
          <input
            type="range"
            min={1}
            max={4}
            step={0.01}
            value={zoom}
            onChange={(e) => setZoomClamped(Number(e.target.value))}
            className="w-full accent-[#16a34a]"
            aria-label={t("Zoom", "አጉላ")}
          />
        </div>

        <div className="mt-4 flex gap-2">
          <Button onClick={apply} disabled={busy || !size} className="flex-1">
            {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <Check className="h-4 w-4" />}
            {t("Apply & upload", "ተግብር እና ጫን")}
          </Button>
          <Button variant="ghost" onClick={onCancel} disabled={busy}>
            {t("Cancel", "ይቅር")}
          </Button>
        </div>
      </div>
    </div>
  );
}
