"use client";

import { type RefObject, useEffect, useRef } from "react";

/**
 * Calls `apply` with an eased copy of the page scroll, so scroll linked motion
 * glides toward the real position instead of stepping with each wheel notch.
 * Runs only while `ref` is on screen, stops once settled, and never runs under
 * reduced motion. `ease` is the share of the gap closed per 60fps frame,
 * scaled by frame time so a slow device trails no further behind.
 */
export function useEasedScroll(
  ref: RefObject<HTMLElement | null>,
  apply: (y: number) => void,
  ease = 0.1,
) {
  const applyRef = useRef(apply);
  useEffect(() => {
    applyRef.current = apply;
  });

  useEffect(() => {
    const el = ref.current;
    if (!el || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;

    let raf = 0;
    let last = 0;
    let y = window.scrollY;
    const tick = (now: number) => {
      const target = window.scrollY;
      const dt = last ? Math.min(now - last, 100) : 16.7;
      last = now;
      y += (target - y) * (1 - Math.pow(1 - ease, dt / 16.7));
      if (Math.abs(target - y) < 0.25) y = target;
      applyRef.current(y);
      raf = y === target ? 0 : requestAnimationFrame(tick);
    };
    const start = () => {
      if (raf) return;
      last = 0;
      raf = requestAnimationFrame(tick);
    };
    const stop = () => {
      cancelAnimationFrame(raf);
      raf = 0;
    };

    const view = new IntersectionObserver(([entry]) => {
      if (entry.isIntersecting) {
        // Pick up where the page is now, not where the loop stopped off screen.
        y = window.scrollY;
        applyRef.current(y);
        window.addEventListener("scroll", start, { passive: true });
      } else {
        window.removeEventListener("scroll", start);
        stop();
      }
    });
    view.observe(el);

    return () => {
      view.disconnect();
      window.removeEventListener("scroll", start);
      stop();
    };
  }, [ref, ease]);
}
