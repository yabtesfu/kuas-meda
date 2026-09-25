"use client";

import { useEffect, useRef, useState } from "react";
import { Reveal } from "@/components/reveal";
import { useT } from "@/lib/i18n";

type Kind = "distance" | "skill" | "reliability" | "time";

type Signal = { kind: Kind; label: string; desc: string };

/** One hue per signal, the same set the matchboard rows use. */
const HUE: Record<Kind, string> = {
  distance: "56, 189, 248",
  skill: "167, 139, 250",
  reliability: "34, 197, 94",
  time: "245, 158, 11",
};

/**
 * The four matching signals. Each icon is an inline SVG animated with CSS
 * (styles: .sm-art / .sm-a-* in globals.css), nothing to download and nothing
 * to decode, so the cards cost no bandwidth and animate on the compositor.
 * The animations are paused until the card is hovered (or, on touch screens,
 * on screen), and honor prefers-reduced-motion.
 */
export function SmartMatchingSignals() {
  const t = useT();

  const signals: Signal[] = [
    {
      kind: "distance",
      label: t("Distance", "ርቀት"),
      desc: t(
        "Finds groups and fields closest to the player's current or selected location.",
        "ለተጫዋቹ የአሁኑ ወይም የተመረጠ ቦታ ቅርብ የሆኑ ቡድኖችን እና ሜዳዎችን ያገኛል።",
      ),
    },
    {
      kind: "skill",
      label: t("Skill match", "የክህሎት ተመሳሳይነት"),
      desc: t(
        "Recommends groups that fit the player's experience level and playing style.",
        "ከተጫዋቹ የልምድ ደረጃ እና የአጨዋወት ስልት ጋር የሚስማሙ ቡድኖችን ይመክራል።",
      ),
    },
    {
      kind: "reliability",
      label: t("Reliability", "ታማኝነት"),
      desc: t(
        "Prioritizes players with good attendance, payment history, and behavior.",
        "ጥሩ የመገኘት፣ የክፍያ ታሪክ እና ባህሪ ያላቸውን ተጫዋቾች ቅድሚያ ይሰጣል።",
      ),
    },
    {
      kind: "time",
      label: t("Time fit", "የሰዓት ተስማሚነት"),
      desc: t(
        "Matches players with games that fit their preferred date and playing time.",
        "ተጫዋቾችን ከሚመርጡት ቀን እና የመጫወቻ ሰዓት ጋር ከሚስማሙ ጨዋታዎች ጋር ያዛምዳል።",
      ),
    },
  ];

  return (
    <div className="kx-sd-stagger mt-10 grid gap-4 sm:grid-cols-2 lg:mt-12 lg:grid-cols-4">
      {signals.map((signal, index) => (
        <SignalCard key={signal.kind} signal={signal} index={index} />
      ))}
    </div>
  );
}

function SignalCard({ signal, index }: { signal: Signal; index: number }) {
  const [playing, setPlaying] = useState(false);
  const cardRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    // Play whenever the card is on screen; off screen the loops cost nothing.
    const card = cardRef.current;
    if (!card) return;
    const io = new IntersectionObserver(
      ([entry]) => setPlaying(entry.isIntersecting),
      { threshold: 0.25 },
    );
    io.observe(card);
    return () => io.disconnect();
  }, []);

  return (
    <Reveal delay={index * 90} className="kx-sd-pop">
      <div
        ref={cardRef}
        data-play={playing ? "1" : undefined}
        style={{ "--sm-hue": HUE[signal.kind] } as React.CSSProperties}
        className="sm-card flex h-full flex-col p-6"
      >
        <span className="sm-card__chip">
          <SignalArt kind={signal.kind} />
        </span>
        <span className="sm-card__index">0{index + 1}</span>
        <div className="mt-6 text-[0.98rem] font-semibold uppercase tracking-[0.06em] text-slate-900 dark:text-white">
          {signal.label}
        </div>
        <p className="mt-2.5 text-[0.9rem] leading-relaxed text-slate-600 dark:text-white/60">
          {signal.desc}
        </p>
      </div>
    </Reveal>
  );
}

const art = {
  fill: "none",
  stroke: "currentColor",
  strokeWidth: 5,
  strokeLinecap: "round" as const,
  strokeLinejoin: "round" as const,
};

function SignalArt({ kind }: { kind: Kind }) {
  const cls = "sm-art h-11 w-11";
  if (kind === "distance") {
    return (
      <svg viewBox="0 0 200 200" className={cls} {...art} aria-hidden>
        <g className="sm-a-bob">
          <path
            d="M52 52c-15 0-27 12-27 27 0 20 27 49 27 49s27-29 27-49c0-15-12-27-27-27z"
            fill="currentColor"
            fillOpacity="0.14"
          />
          <circle cx="52" cy="80" r="10" />
        </g>
        <path className="sm-a-dash" d="M58 152c32 20 52 20 84 0" strokeDasharray="12 14" />
        <g className="sm-a-bob sm-a-late">
          <path d="M148 34c-16 0-29 13-29 29 0 22 29 53 29 53s29-31 29-53c0-16-13-29-29-29z" />
          <circle cx="148" cy="64" r="11" fill="currentColor" fillOpacity="0.18" />
        </g>
      </svg>
    );
  }
  if (kind === "skill") {
    return (
      <svg viewBox="0 0 200 200" className={cls} {...art} aria-hidden>
        <circle cx="90" cy="102" r="56" />
        <circle className="sm-a-pulse" cx="90" cy="102" r="37" />
        <circle className="sm-a-pulse sm-a-late" cx="90" cy="102" r="19" />
        <circle cx="90" cy="102" r="5" fill="currentColor" stroke="none" />
        <g className="sm-a-arrow">
          <path d="M96 96 150 42" />
          <path d="M150 42l18-5-5 18z" fill="currentColor" fillOpacity="0.2" />
        </g>
        <path d="M60 178l30-22 30 22" />
      </svg>
    );
  }
  if (kind === "reliability") {
    return (
      <svg viewBox="0 0 200 200" className={cls} {...art} aria-hidden>
        <path
          className="sm-a-shield"
          d="M100 20 158 39v45c0 39-26 62-58 76-32-14-58-37-58-76V39z"
        />
        <circle cx="100" cy="78" r="15" />
        <path d="M74 122c4-17 14-25 26-25s22 8 26 25" />
        <path className="sm-a-draw" d="M80 146l14 13 28-28" strokeDasharray="62" />
      </svg>
    );
  }
  return (
    <svg viewBox="0 0 200 200" className={cls} {...art} aria-hidden>
      <circle cx="100" cy="100" r="62" />
      <path d="M100 46v10M100 144v10M46 100h10M144 100h10" strokeWidth="4" />
      <g className="sm-a-hour">
        <path d="M100 100V74" strokeWidth="6" />
      </g>
      <g className="sm-a-min">
        <path d="M100 100l25 14" />
      </g>
      <circle cx="100" cy="100" r="6" fill="currentColor" stroke="none" />
      <path className="sm-a-pulse" d="M100 14v10M162 38l-7 7M38 38l7 7" strokeWidth="4" />
    </svg>
  );
}
