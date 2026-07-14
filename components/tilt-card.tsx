"use client";

// ---------------------------------------------------------------------------
// TiltCard - premium pointer-reactive motion wrapper.
//
// - Follows a mouse/trackpad cursor with a subtle 3D tilt.
// - On touch screens, bends once as it enters view and responds to a press.
// - `rest` gives the card a slightly "crooked" resting angle that straightens
//   as you hover, so a grid of them feels hand-placed rather than rigid.
// - A soft glare highlight tracks the pointer.
// - Lifts + scales a touch on hover; springs smoothly back on leave.
// - Fully disabled under prefers-reduced-motion.
//
// All motion is driven through CSS custom properties (see .tilt in globals.css)
// so the browser compositor does the work - no per-frame React re-renders.
// ---------------------------------------------------------------------------

import * as React from "react";
import { cn } from "@/lib/utils";

type TiltCardProps = {
  children: React.ReactNode;
  className?: string;
  /** Max tilt in degrees. */
  max?: number;
  /** Resting rotation (the "crooked" look), in degrees. */
  rest?: number;
  /** Hover lift in px. */
  lift?: number;
  /** Hover scale. */
  scale?: number;
  /** Show the pointer-tracking glare. */
  glare?: boolean;
} & React.HTMLAttributes<HTMLDivElement>;

export function TiltCard({
  children,
  className,
  max = 9,
  rest = 0,
  lift = 8,
  scale = 1.02,
  glare = true,
  style,
  onPointerMove: providedOnPointerMove,
  onPointerEnter: providedOnPointerEnter,
  onPointerLeave: providedOnPointerLeave,
  onPointerDown: providedOnPointerDown,
  onPointerUp: providedOnPointerUp,
  onPointerCancel: providedOnPointerCancel,
  onLostPointerCapture: providedOnLostPointerCapture,
  ...props
}: TiltCardProps) {
  const ref = React.useRef<HTMLDivElement>(null);
  const reduced = React.useRef(false);
  const touchLike = React.useRef(false);
  const touchActive = React.useRef(false);
  const rect = React.useRef<DOMRect | null>(null);
  const frame = React.useRef<number | null>(null);
  const pendingPoint = React.useRef<{
    x: number;
    y: number;
    strength: number;
  } | null>(null);

  const setVars = React.useCallback((vars: Record<string, string>) => {
    const el = ref.current;
    if (!el) return;
    for (const k in vars) el.style.setProperty(k, vars[k]);
  }, []);

  const reset = React.useCallback(() => {
    if (frame.current !== null) {
      window.cancelAnimationFrame(frame.current);
      frame.current = null;
    }
    pendingPoint.current = null;
    rect.current = null;
    touchActive.current = false;
    ref.current?.classList.remove("tilting", "tilt-touch-active");
    setVars({
      "--rest": `${rest}deg`,
      "--rx": "0deg",
      "--ry": "0deg",
      "--ty": "0px",
      "--sc": "1",
    });
  }, [rest, setVars]);

  React.useEffect(() => {
    const el = ref.current;
    if (!el) return;

    const reducedQuery = window.matchMedia(
      "(prefers-reduced-motion: reduce)",
    );
    const touchQuery = window.matchMedia(
      "(hover: none) and (pointer: coarse)",
    );
    const syncPreferences = () => {
      reduced.current = reducedQuery.matches;
      touchLike.current = touchQuery.matches || navigator.maxTouchPoints > 0;
      el.classList.toggle(
        "tilt-touch",
        touchLike.current && !reduced.current,
      );
      if (reduced.current) {
        el.classList.remove("tilt-touch-reveal");
        reset();
      }
    };

    syncPreferences();
    const addQueryListener = (query: MediaQueryList) => {
      if (typeof query.addEventListener === "function") {
        query.addEventListener("change", syncPreferences);
      } else {
        query.addListener(syncPreferences);
      }
    };
    const removeQueryListener = (query: MediaQueryList) => {
      if (typeof query.removeEventListener === "function") {
        query.removeEventListener("change", syncPreferences);
      } else {
        query.removeListener(syncPreferences);
      }
    };
    addQueryListener(reducedQuery);
    addQueryListener(touchQuery);

    let revealStart = 0;
    let revealEnd = 0;
    let observer: IntersectionObserver | null = null;
    let waitingForIntro = false;

    const playTouchReveal = () => {
      waitingForIntro = false;
      revealStart = window.setTimeout(() => {
        if (reduced.current || touchActive.current) return;
        el.classList.add("tilt-touch-reveal");
        revealEnd = window.setTimeout(
          () => el.classList.remove("tilt-touch-reveal"),
          950,
        );
      }, 240);
    };

    if (
      !reduced.current &&
      touchLike.current &&
      "IntersectionObserver" in window
    ) {
      observer = new IntersectionObserver(
        ([entry]) => {
          if (!entry.isIntersecting) return;
          observer?.disconnect();
          if (
            document.documentElement.classList.contains("km-intro-pending")
          ) {
            waitingForIntro = true;
            window.addEventListener("kuas:intro-complete", playTouchReveal, {
              once: true,
            });
          } else {
            playTouchReveal();
          }
        },
        { threshold: 0.18, rootMargin: "0px 0px -6% 0px" },
      );
      observer.observe(el);
    }

    return () => {
      removeQueryListener(reducedQuery);
      removeQueryListener(touchQuery);
      if (waitingForIntro) {
        window.removeEventListener("kuas:intro-complete", playTouchReveal);
      }
      observer?.disconnect();
      window.clearTimeout(revealStart);
      window.clearTimeout(revealEnd);
      if (frame.current !== null) window.cancelAnimationFrame(frame.current);
    };
  }, [reset]);

  const scheduleTilt = React.useCallback(
    (clientX: number, clientY: number, strength: number) => {
      pendingPoint.current = { x: clientX, y: clientY, strength };
      if (frame.current !== null) return;

      frame.current = window.requestAnimationFrame(() => {
        frame.current = null;
        const point = pendingPoint.current;
        const el = ref.current;
        if (!point || !el) return;
        const bounds = rect.current ?? el.getBoundingClientRect();
        rect.current = bounds;
        const px = Math.max(0, Math.min(1, (point.x - bounds.left) / bounds.width));
        const py = Math.max(0, Math.min(1, (point.y - bounds.top) / bounds.height));
        setVars({
          "--ry": `${(px - 0.5) * 2 * max * point.strength}deg`,
          "--rx": `${-(py - 0.5) * 2 * max * point.strength}deg`,
          "--mx": `${px * 100}%`,
          "--my": `${py * 100}%`,
        });
      });
    },
    [max, setVars],
  );

  const startTilt = React.useCallback(
    (isTouch: boolean) => {
      if (reduced.current) return;
      const el = ref.current;
      if (!el) return;
      el.classList.remove("tilt-touch-reveal");
      el.classList.add("tilting");
      el.classList.toggle("tilt-touch-active", isTouch);
      rect.current = el.getBoundingClientRect();
      setVars({
        "--rest": "0deg",
        "--ty": `-${isTouch ? Math.max(3, lift * 0.55) : lift}px`,
        "--sc": `${isTouch ? 1 + (scale - 1) * 0.6 : scale}`,
      });
    },
    [lift, scale, setVars],
  );

  const onMove = (e: React.PointerEvent<HTMLDivElement>) => {
    providedOnPointerMove?.(e);
    if (reduced.current) return;
    if (e.pointerType === "touch") {
      if (!touchActive.current) return;
      scheduleTilt(e.clientX, e.clientY, 0.45);
      return;
    }
    scheduleTilt(e.clientX, e.clientY, 1);
  };

  const onEnter = (e: React.PointerEvent<HTMLDivElement>) => {
    providedOnPointerEnter?.(e);
    if (e.pointerType === "touch") return;
    startTilt(false);
  };

  const onLeave = (e: React.PointerEvent<HTMLDivElement>) => {
    providedOnPointerLeave?.(e);
    reset();
  };

  const onDown = (e: React.PointerEvent<HTMLDivElement>) => {
    providedOnPointerDown?.(e);
    if (e.pointerType !== "touch" || reduced.current) return;
    touchActive.current = true;
    startTilt(true);
    scheduleTilt(e.clientX, e.clientY, 0.45);
  };

  const onUp = (e: React.PointerEvent<HTMLDivElement>) => {
    providedOnPointerUp?.(e);
    if (e.pointerType === "touch" || touchActive.current) reset();
  };

  const onCancel = (e: React.PointerEvent<HTMLDivElement>) => {
    providedOnPointerCancel?.(e);
    reset();
  };

  const onLostCapture = (e: React.PointerEvent<HTMLDivElement>) => {
    providedOnLostPointerCapture?.(e);
    if (touchActive.current) reset();
  };

  return (
    <div
      ref={ref}
      className={cn("tilt", className)}
      style={{ ...style, ["--rest" as string]: `${rest}deg` }}
      onPointerMove={onMove}
      onPointerEnter={onEnter}
      onPointerLeave={onLeave}
      onPointerDown={onDown}
      onPointerUp={onUp}
      onPointerCancel={onCancel}
      onLostPointerCapture={onLostCapture}
      {...props}
    >
      {children}
      {glare && <span aria-hidden className="tilt__glare" />}
    </div>
  );
}
