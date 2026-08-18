"use client";

// The fields hero ships two layouts - the draggable collage for desktop and the
// swipe carousel for phones - and CSS decides which one is shown. Both stay
// mounted, so each needs to know whether it is actually on screen: a
// `display: none` element never intersects, which makes IntersectionObserver a
// reliable "am I the visible layout?" signal as well as a scroll check.
//
// The collage uses it to park its rAF loop; the carousel uses it to avoid
// building a Leaflet map inside a zero-size container.

import { useEffect, useState, type RefObject } from "react";

export function useInView(ref: RefObject<Element | null>): boolean {
  const [inView, setInView] = useState(false);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;

    // Nothing to gate on without the API; assume visible rather than dead.
    if (typeof IntersectionObserver === "undefined") {
      setInView(true);
      return;
    }

    const observer = new IntersectionObserver(
      (entries) => setInView(entries[entries.length - 1].isIntersecting),
    );
    observer.observe(el);
    return () => observer.disconnect();
  }, [ref]);

  return inView;
}
