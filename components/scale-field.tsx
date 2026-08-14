"use client";

// ---------------------------------------------------------------------------
// ScaleField - the matchboard's fish-scale texture, made physical.
//
// The panel already carries a flat CSS scale pattern. This canvas replaces it
// with the same pattern rendered live, so the scales nearest the pointer lift
// off the surface on a spring, wobble, cast a shadow, and glow green - then
// settle back once the cursor moves on. A press pushes the whole ripple wider.
//
// It never takes pointer events; the listeners live on the parent panel so the
// copy and the console card inside it keep working normally. Colours come from
// CSS custom properties on that parent, so light and dark themes stay in sync
// with the rest of the design system (and re-read on a theme switch).
//
// Fully skipped under prefers-reduced-motion: the component renders nothing and
// the original CSS pattern stays exactly as it was.
// ---------------------------------------------------------------------------

import { useEffect, useRef } from "react";

type Scale = {
  x: number;
  y: number;
  /** Resting tilt, in radians. */
  rot: number;
  /** Size multiplier, so the field never looks stamped. */
  sz: number;
  /** Spring stiffness. */
  k: number;
  /** Wobble phase offset. */
  ph: number;
  /** Current height off the surface, in px. */
  lift: number;
  /** Spring velocity. */
  v: number;
};

type Cell = { w: number; h: number; rx: number; ry: number };

/** Bigger scales (so: fewer of them) on small screens, for cheaper frames. */
const cellFor = (width: number): Cell =>
  width < 640
    ? { w: 50, h: 38, rx: 16.6, ry: 11.2 }
    : { w: 40, h: 30, rx: 13.4, ry: 9 };

/** Reads a "r g b" custom property off an element. */
const readRgb = (styles: CSSStyleDeclaration, name: string, fallback: string) => {
  const raw = styles.getPropertyValue(name).trim() || fallback;
  const parts = raw.split(/[\s,]+/).map(Number);
  return parts.length === 3 && parts.every((n) => Number.isFinite(n))
    ? parts
    : fallback.split(" ").map(Number);
};

const readNum = (styles: CSSStyleDeclaration, name: string, fallback: number) => {
  const n = Number.parseFloat(styles.getPropertyValue(name));
  return Number.isFinite(n) ? n : fallback;
};

type ScaleFieldProps = {
  /** How far the ripple reaches from the pointer, in px. */
  radius?: number;
  /** How high the scale under the pointer rises, in px. */
  liftHeight?: number;
  /** 0 = rigid, 1 = loose. */
  wobble?: number;
};

export function ScaleField({
  radius = 170,
  liftHeight = 13,
  wobble = 0.6,
}: ScaleFieldProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    const host = canvas?.parentElement;
    if (!canvas || !host) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    const calm = window.matchMedia("(prefers-reduced-motion: reduce)");
    if (calm.matches) return;

    // Tell the stylesheet to drop the static CSS pattern - we own it now.
    host.dataset.kmScales = "on";

    let w = 0;
    let h = 0;
    let dpr = 1;
    let cell = cellFor(0);
    let scales: Scale[] = [];

    // Pointer state.
    let over = false;
    let targetX = 0;
    let targetY = 0;
    let px: number | null = null;
    let py: number | null = null;
    let press = 0;
    let tick = 0;

    // Theme-driven paint values, refreshed on mount / resize / theme change.
    let tint = [22, 163, 74];
    let hi = [255, 255, 255];
    let baseStroke = 0.14;
    let baseFill = 0.05;

    const readTheme = () => {
      const s = getComputedStyle(host);
      tint = readRgb(s, "--km-scale-tint", "22 163 74");
      hi = readRgb(s, "--km-scale-hi", "255 255 255");
      baseStroke = readNum(s, "--km-scale-stroke", 0.14);
      baseFill = readNum(s, "--km-scale-fill", 0.05);
    };

    const build = () => {
      const rect = host.getBoundingClientRect();
      dpr = Math.min(window.devicePixelRatio || 1, 2);
      w = Math.max(1, Math.round(rect.width));
      h = Math.max(1, Math.round(rect.height));
      canvas.width = Math.round(w * dpr);
      canvas.height = Math.round(h * dpr);
      canvas.style.width = `${w}px`;
      canvas.style.height = `${h}px`;

      cell = cellFor(w);
      const cols = Math.ceil(w / cell.w) + 2;
      const rows = Math.ceil(h / cell.h) + 2;
      const next: Scale[] = [];
      for (let j = 0; j < rows; j++) {
        for (let i = 0; i < cols; i++) {
          next.push({
            x:
              i * cell.w +
              (j % 2 ? cell.w / 2 : 0) -
              cell.w / 2 +
              (Math.random() * 4 - 2),
            y: j * cell.h - cell.h / 2 + (Math.random() * 3 - 1.5),
            rot: -0.3 + (Math.random() * 0.22 - 0.11),
            sz: 0.86 + Math.random() * 0.3,
            k: 0.34 + Math.random() * 0.1,
            ph: Math.random() * Math.PI * 2,
            lift: 0,
            v: 0,
          });
        }
      }
      scales = next;
    };

    /** One frame. Returns true while anything is still moving. */
    const frame = () => {
      tick++;
      if (over) {
        if (px === null || py === null) {
          px = targetX;
          py = targetY;
        }
        px += (targetX - px) * 0.65;
        py += (targetY - py) * 0.65;
      }
      press *= 0.93;

      const reach = radius * (1 + press * 0.3);
      const maxLift = liftHeight * (1 + press * 0.8);
      const sigma2 = 2 * (reach / 2.2) ** 2;
      const cutoff = reach * reach * 4;
      const [tr, tg, tb] = tint;
      const [hr, hg, hb] = hi;

      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, w, h);
      ctx.lineWidth = 1;

      let restless = false;

      for (const s of scales) {
        let target = 0;
        if (over && px !== null && py !== null) {
          const dx = s.x - px;
          const dy = s.y - py;
          const d2 = dx * dx + dy * dy;
          if (d2 < cutoff) target = maxLift * Math.exp(-d2 / sigma2);
        }
        s.v += (target - s.lift) * s.k;
        s.v *= 0.76;
        s.lift += s.v;

        const a = Math.min(1, Math.max(0, s.lift / maxLift));
        const rx = cell.rx * s.sz;
        const ry = cell.ry * s.sz;

        // Cheap path: a scale lying flat on the surface.
        if (a < 0.012 && Math.abs(s.v) < 0.012) {
          ctx.beginPath();
          ctx.ellipse(s.x, s.y, rx, ry, s.rot, 0, Math.PI * 2);
          ctx.fillStyle = `rgba(${tr},${tg},${tb},${baseFill})`;
          ctx.fill();
          ctx.strokeStyle = `rgba(${tr},${tg},${tb},${baseStroke})`;
          ctx.stroke();
          continue;
        }

        restless = true;
        const bob = Math.sin(tick * 0.45 + s.ph) * 1.7 * a * wobble;
        const y = s.y - s.lift - bob;
        const grow = 1 + 0.24 * a;

        // Shadow it casts back down onto the panel.
        ctx.beginPath();
        ctx.ellipse(s.x, s.y + 2.5, rx * grow, ry * 0.9, s.rot, 0, Math.PI * 2);
        ctx.fillStyle = `rgba(0,0,0,${(0.28 * a).toFixed(3)})`;
        ctx.fill();

        // Soft halo.
        ctx.beginPath();
        ctx.ellipse(s.x, y, rx * grow * 1.8, ry * grow * 1.8, s.rot, 0, Math.PI * 2);
        ctx.fillStyle = `rgba(${tr},${tg},${tb},${(0.085 * a).toFixed(3)})`;
        ctx.fill();

        // Body.
        ctx.beginPath();
        ctx.ellipse(s.x, y, rx * grow, ry * grow, s.rot, 0, Math.PI * 2);
        ctx.fillStyle = `rgba(${tr},${tg},${tb},${(baseFill + 0.4 * a).toFixed(3)})`;
        ctx.fill();
        ctx.strokeStyle = `rgba(${tr},${tg},${tb},${(baseStroke + 0.6 * a).toFixed(3)})`;
        ctx.stroke();

        // Sheen along the raised edge.
        ctx.beginPath();
        ctx.ellipse(
          s.x,
          y,
          rx * grow * 0.72,
          ry * grow * 0.66,
          s.rot,
          Math.PI * 1.08,
          Math.PI * 1.92,
        );
        ctx.strokeStyle = `rgba(${hr},${hg},${hb},${(0.5 * a).toFixed(3)})`;
        ctx.lineWidth = 1.4;
        ctx.stroke();
        ctx.lineWidth = 1;
      }

      return restless || over || press > 0.01;
    };

    // -- loop ---------------------------------------------------------------
    // Idles completely once the field has settled and the pointer has left, so
    // a static panel costs nothing.

    let raf = 0;
    let visible = true;

    const loop = () => {
      raf = 0;
      if (!visible || document.hidden) return;
      if (frame()) raf = requestAnimationFrame(loop);
    };

    const wake = () => {
      if (!raf && visible && !document.hidden) raf = requestAnimationFrame(loop);
    };

    const repaint = () => {
      readTheme();
      build();
      frame();
      wake();
    };

    // -- input --------------------------------------------------------------

    const onMove = (e: PointerEvent) => {
      const rect = host.getBoundingClientRect();
      targetX = e.clientX - rect.left;
      targetY = e.clientY - rect.top;
      over = true;
      wake();
    };
    const onLeave = () => {
      over = false;
      px = null;
      py = null;
      wake();
    };
    const onDown = () => {
      press = 1;
      wake();
    };

    repaint();

    const ro = new ResizeObserver(() => {
      build();
      wake();
    });
    ro.observe(host);

    const io = new IntersectionObserver(
      ([entry]) => {
        visible = entry.isIntersecting;
        if (visible) wake();
      },
      { threshold: 0 },
    );
    io.observe(host);

    // Re-read the palette when the theme class flips on <html>.
    const themeWatch = new MutationObserver(() => {
      readTheme();
      wake();
    });
    themeWatch.observe(document.documentElement, {
      attributes: true,
      attributeFilter: ["class"],
    });

    const onVisibility = () => wake();
    const onCalmChange = () => {
      if (calm.matches) {
        cancelAnimationFrame(raf);
        raf = 0;
        ctx.clearRect(0, 0, w, h);
        delete host.dataset.kmScales;
      } else {
        host.dataset.kmScales = "on";
        repaint();
      }
    };

    document.addEventListener("visibilitychange", onVisibility);
    host.addEventListener("pointermove", onMove);
    host.addEventListener("pointerleave", onLeave);
    host.addEventListener("pointercancel", onLeave);
    host.addEventListener("pointerdown", onDown);
    calm.addEventListener("change", onCalmChange);

    return () => {
      cancelAnimationFrame(raf);
      ro.disconnect();
      io.disconnect();
      themeWatch.disconnect();
      document.removeEventListener("visibilitychange", onVisibility);
      host.removeEventListener("pointermove", onMove);
      host.removeEventListener("pointerleave", onLeave);
      host.removeEventListener("pointercancel", onLeave);
      host.removeEventListener("pointerdown", onDown);
      calm.removeEventListener("change", onCalmChange);
      delete host.dataset.kmScales;
    };
  }, [radius, liftHeight, wobble]);

  return <canvas ref={canvasRef} aria-hidden className="km-scale-field" />;
}
