"use client";

// Full-screen logo reveal that plays on every full page load. The pin draws
// itself in the centre over a solid (theme-aware) backdrop, then the whole
// lockup flies toward the top-left corner and fades - handing off to the real
// header logo underneath. Pure-CSS animation (globals.css) so it works before
// hydration; this only unmounts the node at the end and honours reduced motion.

import * as React from "react";

const FULL_MS = 2700;
const REDUCED_MS = 450;

export function LogoIntro() {
  const [done, setDone] = React.useState(false);

  React.useEffect(() => {
    const reduced =
      window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const timer = window.setTimeout(
      () => setDone(true),
      reduced ? REDUCED_MS : FULL_MS,
    );
    return () => {
      window.clearTimeout(timer);
      document.body.style.overflow = prevOverflow;
    };
  }, []);

  React.useEffect(() => {
    if (done) document.body.style.overflow = "";
  }, [done]);

  if (done) return null;

  return (
    <div className="km-intro" aria-hidden="true">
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
