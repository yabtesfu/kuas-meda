"use client";

// ---------------------------------------------------------------------------
// PointerGlow - a container that tells its children where the pointer is.
//
// One delegated listener writes `--mx` / `--my` onto whichever `[data-glow]`
// child is under the cursor, so CSS can paint a spotlight that tracks it. The
// children stay server-rendered; only this wrapper is a client component.
//
// Does nothing under prefers-reduced-motion - the fallback is simply a static
// hover state.
// ---------------------------------------------------------------------------

import * as React from "react";

type PointerGlowProps = {
  children: React.ReactNode;
  className?: string;
  /** Which descendants receive the pointer position. */
  selector?: string;
};

export function PointerGlow({
  children,
  className,
  selector = "[data-glow]",
}: PointerGlowProps) {
  const ref = React.useRef<HTMLDivElement>(null);

  React.useEffect(() => {
    const host = ref.current;
    if (!host) return;

    const calm = window.matchMedia("(prefers-reduced-motion: reduce)");
    let frame = 0;
    let pending: { el: HTMLElement; x: number; y: number } | null = null;
    let active: HTMLElement | null = null;

    const clear = (el: HTMLElement | null) => {
      el?.style.removeProperty("--mx");
      el?.style.removeProperty("--my");
    };

    const onMove = (e: PointerEvent) => {
      if (calm.matches) return;
      const target = (e.target as Element | null)?.closest?.(selector);
      if (!(target instanceof HTMLElement) || !host.contains(target)) {
        if (active) {
          clear(active);
          active = null;
        }
        return;
      }
      if (active && active !== target) clear(active);
      active = target;

      const rect = target.getBoundingClientRect();
      pending = {
        el: target,
        x: ((e.clientX - rect.left) / rect.width) * 100,
        y: ((e.clientY - rect.top) / rect.height) * 100,
      };
      if (frame) return;
      frame = window.requestAnimationFrame(() => {
        frame = 0;
        const next = pending;
        if (!next) return;
        next.el.style.setProperty("--mx", `${next.x.toFixed(2)}%`);
        next.el.style.setProperty("--my", `${next.y.toFixed(2)}%`);
      });
    };

    const onLeave = () => {
      if (frame) {
        window.cancelAnimationFrame(frame);
        frame = 0;
      }
      pending = null;
      clear(active);
      active = null;
    };

    host.addEventListener("pointermove", onMove);
    host.addEventListener("pointerleave", onLeave);
    host.addEventListener("pointercancel", onLeave);

    return () => {
      if (frame) window.cancelAnimationFrame(frame);
      clear(active);
      host.removeEventListener("pointermove", onMove);
      host.removeEventListener("pointerleave", onLeave);
      host.removeEventListener("pointercancel", onLeave);
    };
  }, [selector]);

  return (
    <div ref={ref} className={className}>
      {children}
    </div>
  );
}
