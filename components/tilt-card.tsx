"use client";

// ---------------------------------------------------------------------------
// TiltCard - premium pointer-reactive motion wrapper.
//
// - Follows the cursor with a subtle 3D tilt (perspective + rotateX/Y).
// - `rest` gives the card a slightly "crooked" resting angle that straightens
//   as you hover, so a grid of them feels hand-placed rather than rigid.
// - A soft glare highlight tracks the pointer.
// - Lifts + scales a touch on hover; springs smoothly back on leave.
// - Fully disabled under prefers-reduced-motion (falls back to a plain lift).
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
  ...props
}: TiltCardProps) {
  const ref = React.useRef<HTMLDivElement>(null);
  const reduced = React.useRef(false);

  React.useEffect(() => {
    reduced.current = window.matchMedia(
      "(prefers-reduced-motion: reduce)",
    ).matches;
  }, []);

  const setVars = (vars: Record<string, string>) => {
    const el = ref.current;
    if (!el) return;
    for (const k in vars) el.style.setProperty(k, vars[k]);
  };

  const onMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (reduced.current) return;
    const el = ref.current;
    if (!el) return;
    const r = el.getBoundingClientRect();
    const px = (e.clientX - r.left) / r.width;
    const py = (e.clientY - r.top) / r.height;
    setVars({
      "--ry": `${(px - 0.5) * 2 * max}deg`,
      "--rx": `${-(py - 0.5) * 2 * max}deg`,
      "--mx": `${px * 100}%`,
      "--my": `${py * 100}%`,
    });
  };

  const onEnter = () => {
    if (reduced.current) return;
    ref.current?.classList.add("tilting");
    setVars({
      "--rest": "0deg",
      "--ty": `-${lift}px`,
      "--sc": `${scale}`,
    });
  };

  const onLeave = () => {
    ref.current?.classList.remove("tilting");
    setVars({
      "--rest": `${rest}deg`,
      "--rx": "0deg",
      "--ry": "0deg",
      "--ty": "0px",
      "--sc": "1",
    });
  };

  return (
    <div
      ref={ref}
      className={cn("tilt", className)}
      style={{ ...style, ["--rest" as string]: `${rest}deg` }}
      onPointerMove={onMove}
      onPointerEnter={onEnter}
      onPointerLeave={onLeave}
      {...props}
    >
      {children}
      {glare && <span aria-hidden className="tilt__glare" />}
    </div>
  );
}
