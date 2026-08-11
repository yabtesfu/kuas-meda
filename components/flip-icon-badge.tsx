"use client";

import { useRef, useState, type ReactNode, type PointerEvent } from "react";
import { cn } from "@/lib/utils";

/**
 * Icon badge whose icon flips horizontally in the direction the pointer is
 * travelling: sweep across it left-to-right and the icon flips to the right;
 * sweep right-to-left and it flips to the left. Smooth, and it resets when the
 * pointer leaves. Touch users get the flip on tap.
 */
export function FlipIconBadge({
  className,
  children,
}: {
  className?: string;
  children: ReactNode;
}) {
  const ref = useRef<HTMLSpanElement>(null);
  const [deg, setDeg] = useState(0);

  function flipFrom(clientX: number) {
    const el = ref.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    const cameFromLeft = clientX < rect.left + rect.width / 2;
    // entered from the left -> moving right -> spin right; else spin left.
    setDeg(cameFromLeft ? 180 : -180);
  }

  function handleEnter(e: PointerEvent<HTMLSpanElement>) {
    flipFrom(e.clientX);
  }
  function handleLeave() {
    setDeg(0);
  }

  return (
    <span
      ref={ref}
      onPointerEnter={handleEnter}
      onPointerLeave={handleLeave}
      className={className}
    >
      <span
        className={cn(
          "inline-flex transition-transform duration-500 ease-out",
          "motion-reduce:transition-none",
        )}
        style={{ transform: `rotateY(${deg}deg)` }}
      >
        {children}
      </span>
    </span>
  );
}
