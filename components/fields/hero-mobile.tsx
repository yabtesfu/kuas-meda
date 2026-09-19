"use client";

// ---------------------------------------------------------------------------
// HeroMobile - the phone layout of the fields hero.
//
// The desktop collage is a pile of absolutely-positioned pieces sized against
// a 16:9 photo; at phone widths it has nowhere to go and pushes the page
// sideways. Below `lg` this swipe carousel takes its place: three snap cards -
// a photo, the live availability calendar, and a photo with a satellite inset.
//
// It drives the SAME day and time-of-day state as the collage calendar, so
// whichever layout the reader gets, picking a day filters the same cards.
// ---------------------------------------------------------------------------

import { useMemo, useRef, useState } from "react";
import Image from "next/image";
import runningPhoto from "@/public/Images/runningss.webp";
import pushingPhoto from "@/public/Images/pushing.webp";
import dynamic from "next/dynamic";
import { useInView } from "./use-in-view";
import type { MapField } from "./km-map";
import type { DayCell, Segment } from "@/lib/fields/availability";

const KmMap = dynamic(() => import("./km-map").then((m) => m.KmMap), {
  ssr: false,
});

/** Card width + gap; the scroll offset divides by this to find the active dot. */
const CARD_STRIDE = 312;

const SEGMENTS: { value: Segment; label: string }[] = [
  { value: "any", label: "Any" },
  { value: "morning", label: "Morning" },
  { value: "afternoon", label: "Afternoon" },
  { value: "evening", label: "Evening" },
];

type HeroMobileProps = {
  week: DayCell[];
  dayIndex: number;
  segment: Segment;
  monthLabel: string;
  onPickDay: (index: number) => void;
  onPickSegment: (segment: Segment) => void;
  onBrowse: () => void;
  pin: MapField | null;
  /** "See open pitches" - already translated by the server component. */
  ctaLabel: string;
};

export function HeroMobile({
  week,
  dayIndex,
  segment,
  monthLabel,
  onPickDay,
  onPickSegment,
  onBrowse,
  pin,
  ctaLabel,
}: HeroMobileProps) {
  const [card, setCard] = useState(0);
  const rootRef = useRef<HTMLDivElement>(null);
  // False while the desktop collage is the visible layout, so no Leaflet map
  // is built inside a display:none container.
  const visible = useInView(rootRef);

  const selected = week[dayIndex] ?? week[0];
  const selectedLabel = useMemo(
    () => selected.label + (segment === "any" ? "" : `, ${segment}`),
    [selected.label, segment],
  );

  return (
    <div
      ref={rootRef}
      className="km-fade-up -mx-[clamp(16px,3vw,36px)] flex flex-col gap-1.5"
    >
      <p className="m-0 px-[clamp(16px,3vw,36px)] text-right text-[11px] font-semibold uppercase tracking-[0.04em] text-[hsl(var(--kmf-faint))]">
        Swipe →
      </p>

      <div
        onScroll={(e) => {
          const next = Math.max(
            0,
            Math.min(2, Math.round(e.currentTarget.scrollLeft / CARD_STRIDE)),
          );
          if (next !== card) setCard(next);
        }}
        className="km-noscroll flex snap-x snap-mandatory gap-3 overflow-x-auto px-[clamp(16px,3vw,36px)] pb-3.5 pt-1.5"
      >
        {/* 1 - players running, with the two status chips */}
        <article className="relative h-[400px] w-[300px] shrink-0 snap-center overflow-hidden rounded-[20px] shadow-[0_10px_26px_hsl(var(--kmf-shadow)/0.16)] transition-transform duration-300 active:scale-[0.98]">
          <Image
            src={runningPhoto}
            alt=""
            aria-hidden
            fill
            // Mirror of the collage: above `lg` this carousel is hidden, so
            // ask for the smallest candidate rather than a 300px rendition.
            sizes="(max-width: 1023px) 300px, 1px"
            quality={90}
            placeholder="blur"
            className="object-cover"
            priority
          />
          <span className="pointer-events-none absolute left-3 top-3 flex h-[34px] items-center gap-1.5 rounded-full bg-navy px-[13px] text-[12px] font-semibold text-white">
            <ShieldIcon className="h-3.5 w-3.5 text-[#2ee06a]" />
            Verified pitches
          </span>
          <span className="pointer-events-none absolute bottom-3 right-3 flex h-[34px] items-center gap-1.5 rounded-full bg-pitch px-[13px] text-[12px] font-semibold text-white shadow-[0_6px_16px_rgba(23,163,74,.4)]">
            <ClockIcon className="h-3.5 w-3.5" />
            Live slots
          </span>
        </article>

        {/* 2 - the live calendar; same state the cards below read */}
        <article className="flex h-[400px] w-[300px] shrink-0 snap-center flex-col gap-4 rounded-[20px] border border-[hsl(var(--kmf-line))] bg-[hsl(var(--kmf-card))] p-5 shadow-[0_10px_26px_hsl(var(--kmf-shadow)/0.12)] transition-transform duration-300 active:scale-[0.98]">
          <div className="flex items-baseline justify-between gap-2">
            <p className="m-0 text-[17px] font-bold">{monthLabel}</p>
            <p className="m-0 whitespace-nowrap text-[11px] font-semibold text-pitch dark:text-[#4ade80]">
              Next 7 days bookable
            </p>
          </div>

          <div className="grid grid-cols-7 gap-1.5">
            {week.map((day) => {
              const on = day.index === dayIndex;
              return (
                <button
                  key={day.iso}
                  type="button"
                  onClick={() => onPickDay(day.index)}
                  aria-pressed={on}
                  aria-label={day.label}
                  className={[
                    "flex flex-col items-center gap-[5px] rounded-xl py-[9px] transition-colors",
                    on ? "bg-pitch" : "bg-[hsl(var(--kmf-raise))]",
                  ].join(" ")}
                >
                  <span
                    className={[
                      "text-[10px] font-semibold uppercase tracking-[0.04em]",
                      on ? "text-white/85" : "text-[hsl(var(--kmf-faint))]",
                    ].join(" ")}
                  >
                    {day.short.slice(0, 2)}
                  </span>
                  <span
                    className={[
                      "text-[15px] font-bold",
                      on ? "text-white" : "text-[hsl(var(--kmf-ink))]",
                    ].join(" ")}
                  >
                    {day.dayOfMonth}
                  </span>
                </button>
              );
            })}
          </div>

          <div className="flex flex-wrap gap-2">
            {SEGMENTS.map((s) => {
              const on = s.value === segment;
              return (
                <button
                  key={s.value}
                  type="button"
                  onClick={() => onPickSegment(s.value)}
                  aria-pressed={on}
                  className={[
                    "flex h-[34px] items-center rounded-full border px-[15px] text-[12.5px] font-semibold transition-colors",
                    on
                      ? "border-pitch bg-pitch text-white"
                      : "border-[hsl(var(--kmf-line))] bg-[hsl(var(--kmf-card))] text-[hsl(var(--kmf-muted))]",
                  ].join(" ")}
                >
                  {s.label}
                </button>
              );
            })}
          </div>

          <button
            type="button"
            onClick={onBrowse}
            className="mt-auto flex h-[46px] items-center justify-center rounded-full bg-navy px-4 text-center text-[13.5px] font-semibold text-white"
          >
            {ctaLabel} · {selectedLabel}
          </button>
        </article>

        {/* 3 - a training drill, with the satellite inset */}
        <article className="relative h-[400px] w-[300px] shrink-0 snap-center overflow-hidden rounded-[20px] shadow-[0_10px_26px_hsl(var(--kmf-shadow)/0.16)] transition-transform duration-300 active:scale-[0.98]">
          <Image
            src={pushingPhoto}
            alt=""
            aria-hidden
            fill
            sizes="(max-width: 1023px) 300px, 1px"
            quality={90}
            placeholder="blur"
            className="object-cover"
          />
          <div className="absolute bottom-3 left-3 h-[72px] w-[112px] overflow-hidden rounded-xl border-2 border-white shadow-[0_6px_16px_rgba(0,0,0,.3)]">
            {visible && pin ? <KmMap fields={[pin]} single mini ariaLabel="" /> : null}
          </div>
        </article>
      </div>

      <div className="flex justify-center gap-1.5" aria-hidden>
        {[0, 1, 2].map((i) => (
          <span
            key={i}
            className={[
              "h-2 rounded-full transition-all duration-200",
              i === card ? "w-[22px] bg-pitch" : "w-2 bg-[hsl(var(--kmf-line))]",
            ].join(" ")}
          />
        ))}
      </div>
    </div>
  );
}

/* ---- icons ---- */
const stroke = {
  fill: "none",
  strokeWidth: 2.75,
  strokeLinecap: "round" as const,
  strokeLinejoin: "round" as const,
};

function ShieldIcon({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" className={className} stroke="currentColor" {...stroke} aria-hidden>
      <path d="M20 13c0 5-3.5 7.5-7.66 8.95a1 1 0 0 1-.67-.01C7.5 20.5 4 18 4 13V6a1 1 0 0 1 1-1c2 0 4.5-1.2 6.24-2.72a1.17 1.17 0 0 1 1.52 0C14.51 3.81 17 5 19 5a1 1 0 0 1 1 1z" />
      <path d="m9 12 2 2 4-4" />
    </svg>
  );
}

function ClockIcon({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" className={className} stroke="currentColor" {...stroke} aria-hidden>
      <circle cx="12" cy="12" r="10" />
      <polyline points="12 6 12 12 16 14" />
    </svg>
  );
}
