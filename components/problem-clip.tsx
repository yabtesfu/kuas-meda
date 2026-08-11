"use client";

import { useEffect, useRef } from "react";

/**
 * The problem-section cinemagraph. It's a real <video> (webm/mp4) so playback
 * stays hardware-accelerated and smooth; we only reach for a ref to bump the
 * playback rate, which can't be set declaratively on the element.
 */
export function ProblemClip({
  ariaLabel,
  rate = 1.6,
}: {
  ariaLabel: string;
  rate?: number;
}) {
  const ref = useRef<HTMLVideoElement>(null);

  useEffect(() => {
    const video = ref.current;
    if (!video) return;
    video.playbackRate = rate;
    // Some browsers reset playbackRate when the source (re)loads.
    const apply = () => {
      video.playbackRate = rate;
    };
    video.addEventListener("loadeddata", apply);
    return () => video.removeEventListener("loadeddata", apply);
  }, [rate]);

  return (
    // eslint-disable-next-line jsx-a11y/media-has-caption
    <video
      ref={ref}
      className="problem-visual__media"
      poster="/landing-page-assets/dagnaw-clip-poster.webp"
      aria-label={ariaLabel}
      autoPlay
      muted
      loop
      playsInline
      preload="metadata"
    >
      <source src="/landing-page-assets/dagnaw-clip.webm" type="video/webm" />
      <source src="/landing-page-assets/dagnaw-clip.mp4" type="video/mp4" />
    </video>
  );
}
