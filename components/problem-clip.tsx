"use client";

import { useEffect, useRef } from "react";

/**
 * The problem-section cinemagraph. It's a real <video> (webm/mp4) so playback
 * stays hardware-accelerated and smooth. It has to read as a looping gif,
 * never as a player: no controls, no play button, no picture in picture.
 *
 * React writes `muted` as a property and not as an attribute, so a phone can
 * see a video that is not marked muted and refuse to autoplay it, which on
 * iOS surfaces the big play overlay. The effect marks it muted itself, asks
 * for playback, and if the phone still declines (low power mode, data saver)
 * asks again on the first touch or scroll, which counts as the gesture it
 * wants.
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
    video.muted = true;
    video.defaultMuted = true;
    video.playbackRate = rate;

    const gestures = ["touchstart", "pointerdown", "scroll", "keydown"] as const;
    const stopListening = () => {
      for (const name of gestures) window.removeEventListener(name, onGesture);
    };
    const tryPlay = () => {
      const attempt = video.play();
      if (!attempt) return;
      attempt.then(stopListening).catch(() => {
        // Declined without a gesture: the next touch or scroll asks again.
      });
    };
    const onGesture = () => tryPlay();

    // Some browsers reset playbackRate when the source (re)loads.
    const apply = () => {
      video.playbackRate = rate;
      tryPlay();
    };
    video.addEventListener("loadeddata", apply);
    for (const name of gestures) {
      window.addEventListener(name, onGesture, { passive: true });
    }
    tryPlay();
    return () => {
      video.removeEventListener("loadeddata", apply);
      stopListening();
    };
  }, [rate]);

  return (
    // eslint-disable-next-line jsx-a11y/media-has-caption
    <video
      ref={ref}
      poster="/landing-page-assets/dagnaw-clip-poster.webp"
      aria-label={ariaLabel}
      autoPlay
      muted
      loop
      playsInline
      controls={false}
      disablePictureInPicture
      disableRemotePlayback
      preload="auto"
    >
      <source src="/landing-page-assets/dagnaw-clip.webm" type="video/webm" />
      <source src="/landing-page-assets/dagnaw-clip.mp4" type="video/mp4" />
    </video>
  );
}
