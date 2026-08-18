"use client";

// ---------------------------------------------------------------------------
// ScaleField - the matchboard's fish-scale texture, made physical.
//
// The panel already carries a flat CSS scale pattern. This canvas replaces it
// with the same pattern rendered live, so the scales nearest the pointer lift
// off the surface on a spring, wobble, cast a shadow, and glow green - then
// settle back once the cursor moves on. A press pushes the whole ripple wider.
//
// The resting pattern is rasterised once into an offscreen cache and blitted
// each frame; only scales actually in motion are drawn by hand, so a frame
// costs one image copy plus the ripple - never the whole field. The spring
// physics run on a fixed 60fps step with catch-up, so a slow frame makes the
// ripple cover more ground instead of dropping into slow motion.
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
  /** cos/sin of that tilt, precomputed for the per-frame stamp matrices. */
  cos: number;
  sin: number;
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

    // The resting pattern, rasterised once; every frame starts as one blit.
    const cache = document.createElement("canvas");
    const cacheCtx = cache.getContext("2d");
    if (!cacheCtx) return;

    const calm = window.matchMedia("(prefers-reduced-motion: reduce)");
    if (calm.matches) return;

    // Tell the stylesheet to drop the static CSS pattern - we own it now.
    host.dataset.kmScales = "on";

    let w = 0;
    let h = 0;
    let dpr = 1;
    let cell = cellFor(0);
    let scales: Scale[] = [];
    /** Scales currently off the surface or still settling; rebuilt per frame. */
    const active: Scale[] = [];

    // Pointer state.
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
      // 1.5 is plenty for soft blobs this size, and cuts blit pixels ~44%
      // versus a 2x backing store.
      dpr = Math.min(window.devicePixelRatio || 1, 1.5);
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

    // -- sprites ------------------------------------------------------------
    // Everything a moving scale needs, pre-rendered once per theme/size: the
    // hot loop stamps these with drawImage instead of building and rasterising
    // ellipse paths, which is where nearly all the frame time used to go.
    // Baked slightly above the largest stamp scale so stamps only downscale.

    const SS_BASE = 1.5;
    let SS = 2.25; // dpr * SS_BASE, refreshed in bakeSprites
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

      // Punch: erases a scale's resting footprint out of the pattern blit.
      let c = prep(sprPunch, rx + 2, ry + 2);
      if (c) {
        c.beginPath();
        c.ellipse(0, 0, rx + 1.5, ry + 1.5, 0, 0, Math.PI * 2);
        c.fillStyle = "#000";
        c.fill();
      }

      // Flat body: identical to a cached resting scale.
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

      // Glow overlay, stamped at the lift amount: halo + body glow + sheen.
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

      // Shadow it casts back down onto the panel.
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

    /** One frame. Returns true while anything is still moving. */
    const frame = (dt: number, now: number) => {
      // Fixed 60fps physics steps, banked against real elapsed time (capped),
      // so a slow frame advances the motion further rather than dropping into
      // slow motion - and a 144Hz display doesn't run it double speed. Paint
      // still happens every display frame; the bob is time-based.
      const steps = Math.min(3, Math.floor((accum + dt) / 16.7));
      accum = Math.min(16.7, Math.max(0, accum + dt - steps * 16.7));

      if (over && (px === null || py === null)) {
        px = targetX;
        py = targetY;
      }
      for (let n = 0; n < steps; n++) {
        if (over && px !== null && py !== null) {
          px += (targetX - px) * 0.8;
          py += (targetY - py) * 0.8;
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
          s.v *= 0.74;
          s.lift += s.v;
        }
        // Meaningfully off the surface, or still settling? Drawn by hand.
        // Everything else is already in the blit.
        if (s.lift / maxLift >= 0.02 || Math.abs(s.v) >= 0.02) active.push(s);
      }

      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

      // Bounds of everything the ripple touches this frame, in CSS px. The
      // margins cover the halo (1.8x of a grown scale), lift + bob above, and
      // the drop shadow below.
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

      // Repaint only the patch touched this frame or the last (so trailing
      // pixels get restored); everything outside keeps its pixels. Full blits
      // are reserved for the first frame, resizes, and theme switches.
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
        // A lifted scale leaves its spot: punch its resting footprint out of
        // the blit. Scales never overlap at rest (the cell is wider than the
        // ellipse), so a punch can't bite a neighbour. Everything here is a
        // sprite stamp - zero path building or rasterisation in the hot loop.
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

          // Shadow it casts back down onto the panel.
          if (a > 0.02) {
            ctx.globalAlpha = a;
            ctx.setTransform(m11, m12, -m12, m11, s.x * dpr, (s.y + 2.5) * dpr);
            ctx.drawImage(sprShadow, -sprShadow.width / 2, -sprShadow.height / 2);
            ctx.globalAlpha = 1;
          }

          // Flat body at the lifted position, then the glow faded in by lift.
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

      return active.length > 0 || press > 0.01;
    };

    // -- loop ---------------------------------------------------------------
    // Idles completely once the field has settled, so a static panel costs
    // nothing; any pointer movement wakes it back up.

    let raf = 0;
    let visible = true;
    let last = 0;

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

    // Re-read the palette when the theme class flips on <html>.
    const themeWatch = new MutationObserver(() => {
      readTheme();
      paintCache();
      needFull = true;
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
