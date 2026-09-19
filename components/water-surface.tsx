"use client";

// A pane of "glass" over the hero with real water on it: beads cling to the
// surface, fat ones lose their grip and slide down leaving a wet trail, and
// stray droplets keep falling in and splashing. Click (or tap) anywhere and the
// water around the hit is blown outward, an expanding ripple, a spray of
// droplets thrown into the air, and beads knocked loose that arc away, land,
// and settle back onto the glass.
//
// Everything is one canvas. It never takes pointer events; the click listener
// lives on the parent section so the hero's buttons and links keep working.

import { useEffect, useRef } from "react";

type Bead = {
  x: number;
  y: number;
  r: number;
  vx: number;
  vy: number;
  /** rest = clinging, slide = running down the glass, fly = airborne */
  state: "rest" | "slide" | "fly";
  /** seconds airborne so far; used to stop a fly droplet re-settling instantly */
  age: number;
  wob: number;
  grip: number;
  /** seconds spent clinging since it last settled */
  restT: number;
  /** splash-born: evaporates shortly after settling, so a burst leaves no mark */
  temp?: boolean;
};
type Ripple = { x: number; y: number; r: number; max: number; speed: number; a: number; tint: boolean };
type Fall = { x: number; y: number; r: number; vy: number; landY: number };
type Trail = { x: number; y: number; r: number; a: number };

const MAX_BEADS = 150;
const GRAVITY = 900; // px/s^2 for airborne droplets
const SLIDE_GRAVITY = 240; // px/s^2 for beads running down the glass
const BURST_RADIUS = 210;

const rand = (a: number, b: number) => a + Math.random() * (b - a);

export function WaterSurface() {
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    const host = canvas?.parentElement;
    if (!canvas || !host) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    const calm = window.matchMedia("(prefers-reduced-motion: reduce)");
    let w = 0;
    let h = 0;
    let dpr = 1;

    // Beads are baked once into sprites (dark body, refracted green crescent,
    // rim, glint) and stamped with one scaled drawImage each - instead of
    // rebuilding four paths and a radial gradient per bead per frame.
    const SPRITE_R = 48;
    const bakeBead = (glint: boolean, rimRatio: number) => {
      const R = SPRITE_R;
      const pad = Math.ceil(R * rimRatio * 0.5) + 2;
      const sprite = document.createElement("canvas");
      sprite.width = sprite.height = (R + pad) * 2;
      const c = sprite.getContext("2d");
      if (!c) return null;
      c.translate(R + pad, R + pad);

      const g = c.createRadialGradient(-R * 0.3, -R * 0.34, R * 0.06, 0, 0, R);
      g.addColorStop(0, "rgba(198, 232, 252, 0.30)");
      g.addColorStop(0.42, "rgba(96, 150, 188, 0.16)");
      g.addColorStop(0.82, "rgba(38, 74, 104, 0.20)");
      g.addColorStop(1, "rgba(176, 224, 255, 0.34)");
      c.beginPath();
      c.arc(0, 0, R, 0, Math.PI * 2);
      c.fillStyle = g;
      c.fill();

      // Light bending through the bottom of the drop, tinted with pitch green.
      c.beginPath();
      c.ellipse(R * 0.16, R * 0.3, R * 0.62, R * 0.5, 0, 0, Math.PI * 2);
      c.fillStyle = "rgba(120, 220, 165, 0.14)";
      c.fill();

      // Rim.
      c.beginPath();
      c.arc(0, 0, R, 0, Math.PI * 2);
      c.strokeStyle = "rgba(186, 226, 255, 0.28)";
      c.lineWidth = R * rimRatio;
      c.stroke();

      // Specular glint.
      if (glint) {
        c.beginPath();
        c.ellipse(-R * 0.33, -R * 0.38, R * 0.26, R * 0.19, -0.5, 0, Math.PI * 2);
        c.fillStyle = "rgba(255, 255, 255, 0.7)";
        c.fill();
      }
      return sprite;
    };
    // Small beads get a proportionally chunkier rim - standing in for the old
    // absolute minimum line width that kept them visible.
    const beadSprite = bakeBead(true, 0.1);
    const beadSpriteSmall = bakeBead(false, 0.35);
    if (!beadSprite || !beadSpriteSmall) return;

    const beads: Bead[] = [];
    const ripples: Ripple[] = [];
    const falls: Fall[] = [];
    const trails: Trail[] = [];

    /** How many resting beads the surface wants, given its area. */
    const targetBeads = () => Math.min(MAX_BEADS, Math.round((w * h) / 13000));

    const makeBead = (x: number, y: number, r: number): Bead => ({
      x,
      y,
      r,
      vx: 0,
      vy: 0,
      state: "rest",
      age: 0,
      wob: rand(0, Math.PI * 2),
      grip: rand(0.4, 1),
      restT: 0,
    });

    const seed = () => {
      beads.length = 0;
      const n = targetBeads();
      for (let i = 0; i < n; i++) {
        beads.push(makeBead(rand(0, w), rand(0, h), Math.random() < 0.14 ? rand(4.5, 8) : rand(1.4, 4.2)));
      }
    };

    const resize = () => {
      const rect = host.getBoundingClientRect();
      dpr = Math.min(window.devicePixelRatio || 1, 2);
      const nw = Math.max(1, Math.round(rect.width));
      const nh = Math.max(1, Math.round(rect.height));
      const sx = w ? nw / w : 1;
      const sy = h ? nh / h : 1;
      w = nw;
      h = nh;
      canvas.width = Math.round(w * dpr);
      canvas.height = Math.round(h * dpr);
      canvas.style.width = `${w}px`;
      canvas.style.height = `${h}px`;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      if (!beads.length) seed();
      else
        for (const b of beads) {
          b.x *= sx;
          b.y *= sy;
        }
    };

    // -- painting ----------------------------------------------------------

    /** A bead of water: one scaled stamp of the pre-baked sprite. */
    const drawBead = (b: Bead) => {
      const wobble = b.state === "rest" ? Math.sin(b.wob) * 0.05 + 1 : 1;
      const speed = Math.hypot(b.vx, b.vy);
      // Airborne water stretches along its flight path.
      const stretch = b.state === "fly" ? Math.min(0.85, speed / 900) : 0;
      const rx = b.r * wobble * (1 - stretch * 0.4);
      const ry = b.r * wobble * (1 + stretch);
      const spr = b.r > 1.6 ? beadSprite : beadSpriteSmall;
      const hw = (spr.width / 2) * (rx / SPRITE_R);
      const hh = (spr.height / 2) * (ry / SPRITE_R);

      if (b.state === "fly" && speed > 12) {
        ctx.save();
        ctx.translate(b.x, b.y);
        ctx.rotate(Math.atan2(b.vy, b.vx) - Math.PI / 2);
        ctx.drawImage(spr, -hw, -hh, hw * 2, hh * 2);
        ctx.restore();
      } else {
        ctx.drawImage(spr, b.x - hw, b.y - hh, hw * 2, hh * 2);
      }
    };

    const drawRipple = (p: Ripple) => {
      const t = p.r / p.max; // 0 -> 1
      const fade = (1 - t) * p.a;
      if (fade <= 0.002) return;
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
      ctx.strokeStyle = p.tint
        ? `rgba(122, 231, 168, ${fade * 0.55})`
        : `rgba(206, 238, 255, ${fade * 0.75})`;
      ctx.lineWidth = Math.max(0.6, 2.6 * (1 - t) + 0.4);
      ctx.stroke();
      // Inner echo.
      if (p.r > 16) {
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.r * 0.72, 0, Math.PI * 2);
        ctx.strokeStyle = `rgba(190, 226, 250, ${fade * 0.3})`;
        ctx.lineWidth = 1;
        ctx.stroke();
      }
    };

    // -- events ------------------------------------------------------------

    /** Blow the water outward from a hit and throw a spray into the air. */
    const burst = (px: number, py: number) => {
      ripples.push({ x: px, y: py, r: 4, max: BURST_RADIUS, speed: 520, a: 1, tint: false });
      ripples.push({ x: px, y: py, r: 2, max: BURST_RADIUS * 0.62, speed: 330, a: 0.85, tint: true });
      if (calm.matches) return;

      for (const b of beads) {
        const dx = b.x - px;
        const dy = b.y - py;
        const d = Math.hypot(dx, dy) || 0.001;
        if (d > BURST_RADIUS) continue;
        const f = 1 - d / BURST_RADIUS;
        const push = rand(230, 520) * f;
        b.vx += (dx / d) * push;
        b.vy += (dy / d) * push - 130 * f; // a little pop upward
        b.state = "fly";
        b.age = 0;
      }

      const spray = Math.round(rand(14, 22));
      for (let i = 0; i < spray; i++) {
        if (beads.length >= MAX_BEADS + 40) break;
        const a = rand(0, Math.PI * 2);
        const sp = rand(120, 460);
        const b = makeBead(px + Math.cos(a) * rand(0, 8), py + Math.sin(a) * rand(0, 8), rand(1.2, 3.6));
        b.vx = Math.cos(a) * sp;
        b.vy = Math.sin(a) * sp - rand(60, 240);
        b.state = "fly";
        b.temp = true;
        beads.push(b);
      }
    };

    const onDown = (e: PointerEvent) => {
      const rect = host.getBoundingClientRect();
      burst(e.clientX - rect.left, e.clientY - rect.top);
    };

    // -- simulation --------------------------------------------------------

    let sinceFall = 0;

    const step = (dt: number) => {
      // New droplets arriving from above.
      if (!calm.matches) {
        sinceFall -= dt;
        if (sinceFall <= 0) {
          sinceFall = rand(0.18, 0.75);
          const r = Math.random() < 0.16 ? rand(4, 7) : rand(1.6, 3.8);
          falls.push({ x: rand(0, w), y: rand(-60, -10), r, vy: rand(260, 620), landY: rand(h * 0.1, h) });
        }
      }

      for (let i = falls.length - 1; i >= 0; i--) {
        const f = falls[i];
        f.vy += GRAVITY * 0.35 * dt;
        f.y += f.vy * dt;
        if (f.y >= f.landY) {
          // Landed: splash ring, a few satellites, and the drop stays as a bead.
          ripples.push({ x: f.x, y: f.landY, r: 1, max: 14 + f.r * 6, speed: 150, a: 0.8, tint: false });
          const bits = f.r > 3.6 ? 5 : 3;
          for (let k = 0; k < bits && beads.length < MAX_BEADS + 40; k++) {
            const a = rand(-Math.PI * 0.85, -Math.PI * 0.15);
            const sp = rand(40, 150) * (f.r / 4);
            const b = makeBead(f.x, f.landY, rand(0.9, 1.8));
            b.vx = Math.cos(a) * sp;
            b.vy = Math.sin(a) * sp;
            b.state = "fly";
            b.temp = true;
            beads.push(b);
          }
          if (beads.length < MAX_BEADS + 40) {
            const landed = makeBead(f.x, f.landY, f.r);
            // Once the surface is fully populated, rain stops accumulating.
            landed.temp = beads.length > targetBeads();
            beads.push(landed);
          }
          falls.splice(i, 1);
        }
      }

      for (let i = beads.length - 1; i >= 0; i--) {
        const b = beads[i];

        if (b.state === "fly") {
          b.age += dt;
          b.vy += GRAVITY * dt;
          b.vx *= Math.pow(0.62, dt);
          b.x += b.vx * dt;
          b.y += b.vy * dt;
          if (b.x < -30 || b.x > w + 30 || b.y > h + 40) {
            beads.splice(i, 1);
            continue;
          }
          // Slow enough and past its hang time? It sticks to the glass again.
          if (b.age > 0.16 && Math.hypot(b.vx, b.vy) < 130) {
            b.state = "rest";
            b.vx = 0;
            b.vy = 0;
            b.restT = 0;
          }
          continue;
        }

        if (b.state === "rest") {
          if (calm.matches) continue; // hold perfectly still
          b.wob += dt * 1.4;
          b.restT += dt;
          // Splash-born water soaks away after a beat (crowded surfaces shed
          // their extras too), so a burst never leaves a permanent mark.
          if (
            (b.temp && b.restT > 1.3) ||
            (b.restT > 7 && beads.length > targetBeads() * 1.2)
          ) {
            b.r *= 1 - dt * 1.6;
            if (b.r < 0.6) {
              beads.splice(i, 1);
              continue;
            }
          }
          // Heavy beads eventually lose their grip and start running down.
          if (b.r > 3.4 && Math.random() < dt * 0.09 * (b.r / 6) * (1 - b.grip * 0.6)) {
            b.state = "slide";
          }
          continue;
        }

        // slide
        b.vy += SLIDE_GRAVITY * dt;
        b.vy *= Math.pow(0.4, dt);
        b.y += b.vy * dt;
        b.x += Math.sin(b.y * 0.05) * 8 * dt; // wander around imperfections
        if (Math.random() < dt * 7) trails.push({ x: b.x, y: b.y, r: b.r * rand(0.2, 0.4), a: 0.5 });
        b.r *= 1 - dt * 0.16; // leaves mass behind in the trail
        if (b.y > h + 20 || b.r < 1.1) {
          beads.splice(i, 1);
          continue;
        }
        if (Math.random() < dt * 0.7) {
          b.state = "rest"; // snags and stops
          b.vy = 0;
          b.restT = 0;
        }
      }

      for (let i = trails.length - 1; i >= 0; i--) {
        trails[i].a -= dt * 0.32;
        if (trails[i].a <= 0) trails.splice(i, 1);
      }

      for (let i = ripples.length - 1; i >= 0; i--) {
        const p = ripples[i];
        p.r += p.speed * dt;
        // Time based decay: a per frame factor left slow rings alive forever
        // on high refresh displays, a splash that never disappeared.
        p.speed *= Math.pow(0.12, dt);
        if (p.r >= p.max || p.speed < 6) ripples.splice(i, 1);
      }

      // Keep the surface populated as beads slide off or are flung away.
      const want = targetBeads();
      if (beads.length < want && Math.random() < dt * 2.5) {
        beads.push(makeBead(rand(0, w), rand(0, h), Math.random() < 0.14 ? rand(4.5, 8) : rand(1.4, 4.2)));
      }
    };

    const paint = () => {
      ctx.clearRect(0, 0, w, h);
      for (const t of trails) {
        ctx.beginPath();
        ctx.arc(t.x, t.y, t.r, 0, Math.PI * 2);
        ctx.fillStyle = `rgba(170, 214, 245, ${t.a * 0.35})`;
        ctx.fill();
      }
      for (const p of ripples) drawRipple(p);
      for (const f of falls) {
        ctx.save();
        ctx.translate(f.x, f.y);
        ctx.beginPath();
        ctx.ellipse(0, 0, f.r * 0.62, f.r * 1.5, 0, 0, Math.PI * 2);
        ctx.fillStyle = "rgba(198, 232, 252, 0.34)";
        ctx.fill();
        ctx.strokeStyle = "rgba(206, 238, 255, 0.4)";
        ctx.lineWidth = 0.7;
        ctx.stroke();
        ctx.restore();
      }
      for (const b of beads) drawBead(b);
    };

    // -- loop --------------------------------------------------------------

    let raf = 0;
    let last = performance.now();
    let visible = true;

    const loop = (now: number) => {
      raf = 0;
      // Sleep entirely while the hero is off screen; the observers wake us.
      if (!visible || document.hidden) return;
      raf = requestAnimationFrame(loop);
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;
      step(dt);
      paint();
    };

    const wake = () => {
      if (raf || !visible || document.hidden) return;
      last = performance.now();
      raf = requestAnimationFrame(loop);
    };

    resize();
    paint();

    const ro = new ResizeObserver(resize);
    ro.observe(host);
    const io = new IntersectionObserver(
      ([entry]) => {
        visible = entry.isIntersecting;
        wake();
      },
      { threshold: 0 },
    );
    io.observe(host);
    const onVisibility = () => wake();
    document.addEventListener("visibilitychange", onVisibility);
    host.addEventListener("pointerdown", onDown);
    wake();

    return () => {
      cancelAnimationFrame(raf);
      ro.disconnect();
      io.disconnect();
      document.removeEventListener("visibilitychange", onVisibility);
      host.removeEventListener("pointerdown", onDown);
    };
  }, []);

  return <canvas ref={canvasRef} aria-hidden className="water-surface" />;
}
