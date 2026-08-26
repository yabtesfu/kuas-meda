"use client";

// ---------------------------------------------------------------------------
// ScaleField - the matchboard's fish-scale texture, made physical.
//
// Touch devices (no hover) get an autonomous "ambient" mode - a virtual
// pointer wanders the panel while it is on screen, a finger drag steers the
// ripple directly, and a tap makes it burst from the tap point. Desktop
// pointer behavior is unchanged. The loop still idles completely when the
// panel is off-screen or the tab is hidden.
//
// The resting pattern is rasterised once into an offscreen cache; each frame
// repaints only the patch the ripple touches, and lifted scales are stamped
// from pre-baked sprites (punch / flat / glow / shadow) - zero path building
// in the hot loop. Physics run on fixed 60fps steps with catch-up, so a slow
// frame covers more ground instead of slow motion and 120Hz screens don't run
// double speed. Colours come from CSS custom properties on the parent panel
// and re-bake on a theme switch. Fully skipped under prefers-reduced-motion.
// ---------------------------------------------------------------------------

import { useEffect, useRef } from "react";

type Scale = {
  x: number;
  y: number;
  rot: number;
  cos: number;
  sin: number;
  sz: number;
  k: number;
  ph: number;
  lift: number;
  v: number;
};

type Cell = { w: number; h: number; rx: number; ry: number };

/** Bigger scales (so: fewer of them) on small screens, for cheaper frames. */
const cellFor = (width: number): Cell =>
  width < 640
    ? { w: 50, h: 38, rx: 16.6, ry: 11.2 }
    : { w: 40, h: 30, rx: 13.4, ry: 9 };

/** Phones don't need retina density for soft blobs - cheaper frames. */
const dprCap = (width: number) => (width < 520 ? 1.25 : 1.5);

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
  radius = 120,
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

    const cache = document.createElement("canvas");
    const cacheCtx = cache.getContext("2d");
    if (!cacheCtx) return;

    const calm = window.matchMedia("(prefers-reduced-motion: reduce)");
    if (calm.matches) return;

    // Touch / no-hover devices drive the ripple themselves.
    const ambient = window.matchMedia("(hover: none)").matches;

    host.dataset.kmScales = "on";
    // Let vertical scroll stay on the compositor while the ripple tracks a drag.
    host.style.touchAction = "pan-y";

    let w = 0;
    let h = 0;
    let dpr = 1;
    let cell = cellFor(0);
    let scales: Scale[] = [];
    const active: Scale[] = [];

    let over = false;
    let targetX = 0;
    let targetY = 0;
    let px: number | null = null;
    let py: number | null = null;
    let press = 0;
    /** Leftover time (ms) not yet consumed by a full physics step. */
    let accum = 0;
    /** Forces the next frame to re-blit the whole field (resize, theme). */
    let needFull = true;
    /** The patch the ripple painted last frame, so it can be restored. */
    let prevRect: { x: number; y: number; w: number; h: number } | null = null;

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
      dpr = Math.min(window.devicePixelRatio || 1, dprCap(rect.width));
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
          const rot = -0.3 + (Math.random() * 0.22 - 0.11);
          next.push({
            x:
              i * cell.w +
              (j % 2 ? cell.w / 2 : 0) -
              cell.w / 2 +
              (Math.random() * 4 - 2),
            y: j * cell.h - cell.h / 2 + (Math.random() * 3 - 1.5),
            rot,
            cos: Math.cos(rot),
            sin: Math.sin(rot),
            sz: 0.86 + Math.random() * 0.3,
            k: 0.6 + Math.random() * 0.15,
            ph: Math.random() * Math.PI * 2,
            lift: 0,
            v: 0,
          });
        }
      }
      scales = next;
    };

    // -- sprites -------------------------------------------------------------
    // A lifted scale is four stamps (punch-out, flat body, glow overlay,
    // shadow), each baked once at supersampled resolution and drawn with a
    // setTransform per stamp. Rebaked on resize and theme changes.

    const SS_BASE = 1.5;
    let SS = 2.25;
    const sprPunch = document.createElement("canvas");
    const sprFlat = document.createElement("canvas");
    const sprGlow = document.createElement("canvas");
    const sprShadow = document.createElement("canvas");

    const bakeSprites = () => {
      SS = dpr * SS_BASE;
      const rx = cell.rx;
      const ry = cell.ry;
      const [tr, tg, tb] = tint;
      const [hr, hg, hb] = hi;

      const prep = (cnv: HTMLCanvasElement, extX: number, extY: number) => {
        cnv.width = Math.ceil(extX * 2 * SS) + 4;
        cnv.height = Math.ceil(extY * 2 * SS) + 4;
        const c = cnv.getContext("2d");
        if (!c) return null;
        c.setTransform(SS, 0, 0, SS, cnv.width / 2, cnv.height / 2);
        return c;
      };

      let c = prep(sprPunch, rx + 2, ry + 2);
      if (c) {
        c.beginPath();
        c.ellipse(0, 0, rx + 1.5, ry + 1.5, 0, 0, Math.PI * 2);
        c.fillStyle = "#000";
        c.fill();
      }

      c = prep(sprFlat, rx + 1, ry + 1);
      if (c) {
        c.beginPath();
        c.ellipse(0, 0, rx, ry, 0, 0, Math.PI * 2);
        c.fillStyle = `rgba(${tr},${tg},${tb},${baseFill})`;
        c.fill();
        c.strokeStyle = `rgba(${tr},${tg},${tb},${baseStroke})`;
        c.lineWidth = 1;
        c.stroke();
      }

      c = prep(sprGlow, rx * 1.8 + 1, ry * 1.8 + 1);
      if (c) {
        c.beginPath();
        c.ellipse(0, 0, rx * 1.8, ry * 1.8, 0, 0, Math.PI * 2);
        c.fillStyle = `rgba(${tr},${tg},${tb},0.085)`;
        c.fill();
        c.beginPath();
        c.ellipse(0, 0, rx, ry, 0, 0, Math.PI * 2);
        c.fillStyle = `rgba(${tr},${tg},${tb},0.4)`;
        c.fill();
        c.strokeStyle = `rgba(${tr},${tg},${tb},0.6)`;
        c.lineWidth = 1;
        c.stroke();
        c.beginPath();
        c.ellipse(0, 0, rx * 0.72, ry * 0.66, 0, Math.PI * 1.08, Math.PI * 1.92);
        c.strokeStyle = `rgba(${hr},${hg},${hb},0.5)`;
        c.lineWidth = 1.4;
        c.stroke();
      }

      c = prep(sprShadow, rx + 1, ry);
      if (c) {
        c.beginPath();
        c.ellipse(0, 0, rx, ry * 0.9, 0, 0, Math.PI * 2);
        c.fillStyle = "rgba(0,0,0,0.28)";
        c.fill();
      }
    };

    const paintCache = () => {
      cache.width = canvas.width;
      cache.height = canvas.height;
      cacheCtx.setTransform(dpr, 0, 0, dpr, 0, 0);
      cacheCtx.lineWidth = 1;
      const [tr, tg, tb] = tint;
      cacheCtx.fillStyle = `rgba(${tr},${tg},${tb},${baseFill})`;
      cacheCtx.strokeStyle = `rgba(${tr},${tg},${tb},${baseStroke})`;
      for (const s of scales) {
        cacheCtx.beginPath();
        cacheCtx.ellipse(s.x, s.y, cell.rx * s.sz, cell.ry * s.sz, s.rot, 0, Math.PI * 2);
        cacheCtx.fill();
        cacheCtx.stroke();
      }
      bakeSprites();
    };

    /** The ambient wander path - a slow, organic sweep across the panel. */
    const wander = (now: number) => {
      targetX =
        w *
        (0.5 +
          0.36 * Math.sin(now * 0.00034) * Math.cos(now * 0.00014) +
          0.1 * Math.sin(now * 0.00075));
      targetY =
        h *
        (0.5 + 0.34 * Math.sin(now * 0.00021 + 1.7) + 0.08 * Math.cos(now * 0.00062));
    };

    /** One frame. Returns true while anything is still moving. */
    const frame = (dt: number, now: number) => {
      // In ambient mode the virtual pointer keeps moving on its own (a real
      // touch temporarily overrides it via targetX/targetY below).
      if (ambient) {
        over = true;
        if (now - lastTouch > 1200) wander(now);
      }

      // Fixed 60fps physics steps, banked against real elapsed time (capped).
      const steps = Math.min(3, Math.floor((accum + dt) / 16.7));
      accum = Math.min(16.7, Math.max(0, accum + dt - steps * 16.7));

      if (over && (px === null || py === null)) {
        px = targetX;
        py = targetY;
      }
      for (let n = 0; n < steps; n++) {
        if (over && px !== null && py !== null) {
          px += (targetX - px) * (ambient ? 0.22 : 0.8);
          py += (targetY - py) * (ambient ? 0.22 : 0.8);
        }
        press *= 0.9;
      }

      const reach = radius * (1 + press * 0.3);
      const maxLift = liftHeight * (1 + press * 0.8);
      const sigma2 = 2 * (reach / 2.2) ** 2;
      const cutoff = reach * reach * 4;

      active.length = 0;
      for (const s of scales) {
        let target = 0;
        if (over && px !== null && py !== null) {
          const dx = s.x - px;
          const dy = s.y - py;
          const d2 = dx * dx + dy * dy;
          if (d2 < cutoff) target = maxLift * Math.exp(-d2 / sigma2);
        }
        for (let n = 0; n < steps; n++) {
          s.v += (target - s.lift) * s.k;
          s.v *= 0.72;
          s.lift += s.v;
        }
        if (s.lift / maxLift >= 0.02 || Math.abs(s.v) >= 0.02) active.push(s);
      }

      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

      // Bounds of everything the ripple touches this frame, in CSS px.
      let curX0 = w;
      let curY0 = h;
      let curX1 = 0;
      let curY1 = 0;
      for (const s of active) {
        const mx = cell.rx * s.sz * 2.4;
        const top = cell.ry * s.sz * 2.4 + s.lift + 10;
        const bot = cell.ry * s.sz * 2.4 + 7;
        if (s.x - mx < curX0) curX0 = s.x - mx;
        if (s.x + mx > curX1) curX1 = s.x + mx;
        if (s.y - top < curY0) curY0 = s.y - top;
        if (s.y + bot > curY1) curY1 = s.y + bot;
      }

      // Repaint only the patch touched this frame or the last; everything
      // outside keeps its pixels.
      let x0 = curX0;
      let y0 = curY0;
      let x1 = curX1;
      let y1 = curY1;
      if (prevRect) {
        x0 = Math.min(x0, prevRect.x);
        y0 = Math.min(y0, prevRect.y);
        x1 = Math.max(x1, prevRect.x + prevRect.w);
        y1 = Math.max(y1, prevRect.y + prevRect.h);
      }
      if (needFull) {
        x0 = 0;
        y0 = 0;
        x1 = w;
        y1 = h;
        needFull = false;
      }
      const dx = Math.max(0, Math.floor(x0));
      const dy = Math.max(0, Math.floor(y0));
      const dw = Math.min(w, Math.ceil(x1)) - dx;
      const dh = Math.min(h, Math.ceil(y1)) - dy;
      if (dw > 0 && dh > 0) {
        ctx.clearRect(dx, dy, dw, dh);
        ctx.drawImage(cache, dx * dpr, dy * dpr, dw * dpr, dh * dpr, dx, dy, dw, dh);
      }
      prevRect = active.length
        ? { x: curX0, y: curY0, w: curX1 - curX0, h: curY1 - curY0 }
        : null;

      if (active.length) {
        // Punch each lifted scale's resting footprint out of the blit, then
        // stamp it at height. Two passes so the composite op flips only once.
        ctx.globalCompositeOperation = "destination-out";
        for (const s of active) {
          const k = (dpr * s.sz) / SS;
          const m11 = s.cos * k;
          const m12 = s.sin * k;
          ctx.setTransform(m11, m12, -m12, m11, s.x * dpr, s.y * dpr);
          ctx.drawImage(sprPunch, -sprPunch.width / 2, -sprPunch.height / 2);
        }
        ctx.globalCompositeOperation = "source-over";

        for (const s of active) {
          const a = Math.min(1, Math.max(0, s.lift / maxLift));
          const grow = 1 + 0.24 * a;
          const k = (dpr * s.sz * grow) / SS;
          const m11 = s.cos * k;
          const m12 = s.sin * k;
          const bob = Math.sin(now * 0.032 + s.ph) * 1.7 * a * wobble;
          const y = s.y - s.lift - bob;

          if (a > 0.02) {
            ctx.globalAlpha = a;
            ctx.setTransform(m11, m12, -m12, m11, s.x * dpr, (s.y + 2.5) * dpr);
            ctx.drawImage(sprShadow, -sprShadow.width / 2, -sprShadow.height / 2);
            ctx.globalAlpha = 1;
          }

          ctx.setTransform(m11, m12, -m12, m11, s.x * dpr, y * dpr);
          ctx.drawImage(sprFlat, -sprFlat.width / 2, -sprFlat.height / 2);
          if (a > 0.02) {
            ctx.globalAlpha = a;
            ctx.drawImage(sprGlow, -sprGlow.width / 2, -sprGlow.height / 2);
            ctx.globalAlpha = 1;
          }
        }
        ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      }

      // Ambient mode keeps the loop alive while the panel is visible.
      return active.length > 0 || press > 0.01 || ambient;
    };

    // -- loop ---------------------------------------------------------------

    let raf = 0;
    let visible = true;
    let last = 0;
    /** When the user last touched, so a tap holds the ripple briefly. */
    let lastTouch = -10000;

    const loop = (now: number) => {
      raf = 0;
      if (!visible || document.hidden) {
        last = 0;
        return;
      }
      const dt = last ? Math.min(64, now - last) : 16.7;
      last = now;
      if (frame(dt, now)) raf = requestAnimationFrame(loop);
      else last = 0;
    };

    const wake = () => {
      if (!raf && visible && !document.hidden) raf = requestAnimationFrame(loop);
    };

    const repaint = () => {
      readTheme();
      build();
      paintCache();
      needFull = true;
      frame(16.7, performance.now());
      wake();
    };

    // -- input --------------------------------------------------------------

    const onMove = (e: PointerEvent) => {
      const rect = host.getBoundingClientRect();
      targetX = e.clientX - rect.left;
      targetY = e.clientY - rect.top;
      over = true;
      if (ambient) lastTouch = performance.now();
      wake();
    };
    const onLeave = () => {
      // In ambient mode the wander resumes instead of stopping.
      if (ambient) {
        lastTouch = performance.now() - 900;
        return;
      }
      over = false;
      px = null;
      py = null;
      wake();
    };
    const onDown = (e: PointerEvent) => {
      press = 1;
      if (ambient) {
        // Burst from the tap point: snap the virtual pointer there.
        const rect = host.getBoundingClientRect();
        targetX = e.clientX - rect.left;
        targetY = e.clientY - rect.top;
        px = targetX;
        py = targetY;
        over = true;
        lastTouch = performance.now();
      }
      wake();
    };

    repaint();

    const ro = new ResizeObserver(() => {
      build();
      paintCache();
      needFull = true;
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

    // Re-read the palette when the theme class flips on <html>. Rebaking the
    // cache means ~900 ellipses plus four sprites, so it waits for the next
    // frame: doing it inside the observer would land in the very frame the
    // theme crossfade is starting.
    let themeRepaint = 0;
    const themeWatch = new MutationObserver(() => {
      if (themeRepaint) return;
      themeRepaint = requestAnimationFrame(() => {
        themeRepaint = 0;
        readTheme();
        paintCache();
        needFull = true;
        wake();
      });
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
        host.style.touchAction = "pan-y";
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
      if (themeRepaint) cancelAnimationFrame(themeRepaint);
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
