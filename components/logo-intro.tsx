"use client";

// Full-screen logo reveal that plays on the first full page load of a browser
// session, then stands down (sessionStorage flag, mirrored by the inline
// script in app/layout.tsx so repeat loads never hide the page). The pin
// draws itself in the centre over a solid (theme-aware) backdrop, then the
// whole lockup flies toward the top-left corner and fades, handing off to the
// real header logo underneath. The animation begins after two painted frames
// so a busy mobile browser cannot consume the opening beats before they are
// visible. CSS owns the sequence; this component only handles setup and
// cleanup.

import * as React from "react";

const DESKTOP_FALLBACK_MS = 4100;
const TOUCH_FALLBACK_MS = 4400;
const REDUCED_FALLBACK_MS = 3200;
const SEEN_KEY = "km-intro-seen";

export function LogoIntro() {
  const [done, setDone] = React.useState(false);
  const [started, setStarted] = React.useState(false);
  const [touchLike, setTouchLike] = React.useState(false);
  const timerRef = React.useRef<number | null>(null);
  const previousOverflow = React.useRef("");
  const finished = React.useRef(false);

  const finish = React.useCallback(() => {
    if (finished.current) return;
    finished.current = true;
    if (timerRef.current !== null) {
      window.clearTimeout(timerRef.current);
      timerRef.current = null;
    }
    document.body.style.overflow = previousOverflow.current;
    document.documentElement.classList.remove("km-intro-pending");
    document.documentElement.classList.add("km-intro-complete");
    window.dispatchEvent(new Event("kuas:intro-complete"));
    try {
      sessionStorage.setItem(SEEN_KEY, "1");
    } catch {
      // No storage: the intro simply plays again next load.
    }
    setDone(true);
  }, []);

  React.useEffect(() => {
    let seen = false;
    try {
      seen = sessionStorage.getItem(SEEN_KEY) === "1";
    } catch {}
    if (seen) {
      finish();
      return;
    }

    const reduced = window.matchMedia(
      "(prefers-reduced-motion: reduce)",
    ).matches;
    const touchDevice =
      window.matchMedia("(hover: none) and (pointer: coarse)").matches ||
      navigator.maxTouchPoints > 0;

    setTouchLike(touchDevice);
    document.documentElement.classList.add("km-intro-pending");
    document.documentElement.classList.remove("km-intro-complete");
    previousOverflow.current = document.body.style.overflow;
    document.body.style.overflow = "hidden";

    let firstFrame = 0;
    let secondFrame = 0;
    firstFrame = window.requestAnimationFrame(() => {
      secondFrame = window.requestAnimationFrame(() => {
        setStarted(true);
        timerRef.current = window.setTimeout(
          finish,
          reduced
            ? REDUCED_FALLBACK_MS
            : touchDevice
              ? TOUCH_FALLBACK_MS
              : DESKTOP_FALLBACK_MS,
        );
      });
    });

    return () => {
      window.cancelAnimationFrame(firstFrame);
      window.cancelAnimationFrame(secondFrame);
      if (timerRef.current !== null) window.clearTimeout(timerRef.current);
      document.body.style.overflow = previousOverflow.current;
      document.documentElement.classList.remove("km-intro-pending");
    };
  }, [finish]);

  if (done) return null;

  return (
    <div
      className={`km-intro${started ? " km-intro--playing" : ""}${
        touchLike ? " km-intro--touch" : ""
      }`}
      aria-hidden="true"
      onAnimationEnd={(event) => {
        if (event.currentTarget === event.target) finish();
      }}
    >
      <div className="km-intro__lockup">
        <svg className="km-intro__mark" width="150" height="150" viewBox="0 0 64 64" fill="none">
          <defs>
            <linearGradient id="km-intro-grad" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0" stopColor="#3cc177" />
              <stop offset="1" stopColor="#178a49" />
            </linearGradient>
            <clipPath id="km-intro-clip">
              <circle cx="32" cy="26" r="19" />
              <polygon points="17.5,37 46.5,37 32,58" />
            </clipPath>
          </defs>
          <g className="km-intro__pin">
            <circle cx="32" cy="26" r="19" fill="url(#km-intro-grad)" />
            <polygon points="17.5,37 46.5,37 32,58" fill="#178a49" />
            <g clipPath="url(#km-intro-clip)" fill="#ffffff" opacity="0.08">
              <rect x="13" y="0" width="6" height="64" />
              <rect x="25" y="0" width="6" height="64" />
              <rect x="37" y="0" width="6" height="64" />
            </g>
          </g>
          <rect className="km-intro__draw" x="19" y="16.5" width="26" height="19" rx="4.5" fill="none" stroke="#ffffff" strokeWidth="3.4" pathLength={100} strokeDasharray="100" />
          <line className="km-intro__draw" x1="32" y1="16.5" x2="32" y2="35.5" stroke="#ffffff" strokeWidth="3.4" pathLength={100} strokeDasharray="100" />
          <g className="km-intro__ball">
            <circle cx="32" cy="26" r="4.6" fill="#ffffff" />
            <circle cx="32" cy="26" r="1.8" fill="#06121c" />
          </g>
        </svg>
        <div className="km-intro__word">
          Kuas<span className="text-pitch">Meda</span>
        </div>
        <div className="km-intro__am font-ethiopic">ኳስ ሜዳ</div>
      </div>
    </div>
  );
}
