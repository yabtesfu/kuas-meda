"use client";

// ---------------------------------------------------------------------------
// HeroCollage - the draggable pile of pieces in the fields hero.
//
// Seven pieces (a live calendar, two photos, a satellite square, three icon
// chips) drift on their own sine paths. Grab any of them and it follows the
// pointer with smoothing and tilts into the direction of travel; let go and its
// leftover velocity plus a soft spring send it looping back to its home point.
//
// One rAF loop drives every piece by writing CSS custom properties, so React
// re-renders exactly never while a piece is moving. The only React state here
// is the calendar's, which belongs to the browser above.
//
// A drag must not fire the click underneath: the pointer has to travel 6px
// before it counts as a drag, and a real drag swallows the click that follows.
// ---------------------------------------------------------------------------

import { useEffect, useRef, type CSSProperties, type ReactNode } from "react";
import Image from "next/image";
import runningPhoto from "@/public/Images/runningss.webp";
import pushingPhoto from "@/public/Images/pushing.webp";
import dynamic from "next/dynamic";
import type { MapField } from "./km-map";
import { useInView } from "./use-in-view";
import type { Segment } from "@/lib/fields/availability";

const KmMap = dynamic(() => import("./km-map").then((m) => m.KmMap), {
  ssr: false,
});

type OrbState = {
  o: number;
  x: number;
  y: number;
  vx: number;
  vy: number;
  tx: number;
  ty: number;
  drag: boolean;
};

type HeroCollageProps = {
  dayIndex: number;
  segment: Segment;
  monthLabel: string;
  /** Month-grid cells; nulls are the blank leading days. */
  monthCells: ({ dayOfMonth: number; index: number | null } | null)[];
  onPickDay: (index: number) => void;
  onPickSegment: (segment: Segment) => void;
  pin: MapField | null;
};

const SEGMENTS: { value: Segment; label: string }[] = [
  { value: "any", label: "Any" },
  { value: "morning", label: "Morning" },
  { value: "afternoon", label: "Afternoon" },
  { value: "evening", label: "Evening" },
];

const WEEKDAY_INITIALS = ["Su", "Mo", "Tu", "We", "Th", "Fr", "Sa"];

export function HeroCollage({
  dayIndex,
  segment,
  monthLabel,
  monthCells,
  onPickDay,
  onPickSegment,
  pin,
}: HeroCollageProps) {
  const stageRef = useRef<HTMLDivElement>(null);
  // Below `lg` the carousel is the visible hero and this collage is
  // display:none - which never intersects, so the loop below never starts.
  const inView = useInView(stageRef);

  useEffect(() => {
    const stage = stageRef.current;
    if (!stage || !inView) return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;

    const states = new WeakMap<Element, OrbState>();
    const stateFor = (el: Element): OrbState => {
      let s = states.get(el);
      if (!s) {
        s = {
          o: Number(el.getAttribute("data-o")) || 1,
          x: 0, y: 0, vx: 0, vy: 0, tx: 0, ty: 0, drag: false,
        };
        states.set(el, s);
      }
      return s;
    };

    let grab:
      | { el: Element; s: OrbState; sx: number; sy: number; gx: number; gy: number; on: boolean; pid: number }
      | null = null;
    let swallowClick = false;

    const onDown = (e: PointerEvent) => {
      const el = (e.target as Element | null)?.closest?.(".km-orb");
      if (!el || !stage.contains(el) || e.button > 0) return;
      const s = stateFor(el);
      grab = { el, s, sx: e.clientX, sy: e.clientY, gx: s.x, gy: s.y, on: false, pid: e.pointerId };
    };

    const onMove = (e: PointerEvent) => {
      if (!grab || e.pointerId !== grab.pid) return;
      const dx = e.clientX - grab.sx;
      const dy = e.clientY - grab.sy;
      // 6px of travel before it becomes a drag, so buttons inside a piece
      // (the calendar days) still click normally.
      if (!grab.on) {
        if (dx * dx + dy * dy < 36) return;
        grab.on = true;
        grab.s.drag = true;
        grab.el.setAttribute("data-drag", "1");
        try {
          (grab.el as HTMLElement).setPointerCapture(grab.pid);
        } catch {
          /* capture is best-effort */
        }
      }
      grab.s.tx = grab.gx + dx;
      grab.s.ty = grab.gy + dy;
      e.preventDefault();
    };

    const onUp = (e: PointerEvent) => {
      if (!grab || e.pointerId !== grab.pid) return;
      if (grab.on) {
        grab.s.drag = false;
        grab.el.removeAttribute("data-drag");
        swallowClick = true;
        window.setTimeout(() => {
          swallowClick = false;
        }, 0);
      }
      grab = null;
    };

    const onClickCapture = (e: MouseEvent) => {
      if (!swallowClick) return;
      e.stopPropagation();
      e.preventDefault();
    };

    window.addEventListener("pointerdown", onDown, true);
    window.addEventListener("pointermove", onMove);
    window.addEventListener("pointerup", onUp);
    window.addEventListener("pointercancel", onUp);
    document.addEventListener("click", onClickCapture, true);

    const start = performance.now();
    let raf = 0;
    const step = (now: number) => {
      raf = requestAnimationFrame(step);
      const t = (now - start) / 1000;
      for (const el of Array.from(stage.querySelectorAll(".km-orb"))) {
        const s = stateFor(el);
        // Where this piece wants to be right now, on its own slow orbit.
        // Amplitudes are deliberately small - this should read as barely-there
        // drift, not a bob. Raise DRIFT_X / DRIFT_Y to make it livelier.
        const hx = Math.sin(t * (0.30 + s.o * 0.05) + s.o * 2.1) * (1.2 + (s.o % 3) * 0.6);
        const hy = Math.cos(t * (0.25 + s.o * 0.04) + s.o * 1.3) * (1.4 + (s.o % 2) * 0.7);

        if (s.drag) {
          const nx = s.x + (s.tx - s.x) * 0.32;
          const ny = s.y + (s.ty - s.y) * 0.32;
          s.vx = nx - s.x;
          s.vy = ny - s.y;
          s.x = nx;
          s.y = ny;
        } else {
          // Soft spring home, lightly damped, so a thrown piece circles the
          // home point a couple of times before it settles.
          s.vx += (hx - s.x) * 0.012;
          s.vy += (hy - s.y) * 0.012;
          s.vx *= 0.982;
          s.vy *= 0.982;
          s.x += s.vx;
          s.y += s.vy;
        }

        const sway = Math.sin(t * (0.33 + s.o * 0.035) + s.o) * (s.o > 4 ? 0.55 : 0.22);
        const lean = Math.max(-13, Math.min(13, s.vx * 0.55));
        const style = (el as HTMLElement).style;
        style.setProperty("--kdx", `${s.x.toFixed(2)}px`);
        style.setProperty("--kdy", `${s.y.toFixed(2)}px`);
        style.setProperty("--kdr", `${(sway + lean).toFixed(2)}deg`);
      }
    };
    raf = requestAnimationFrame(step);

    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener("pointerdown", onDown, true);
      window.removeEventListener("pointermove", onMove);
      window.removeEventListener("pointerup", onUp);
      window.removeEventListener("pointercancel", onUp);
      document.removeEventListener("click", onClickCapture, true);
    };
  }, [inView]);

  return (
    <div
      ref={stageRef}
      className="km-stage km-fade-up relative w-full pb-[13%] pt-[14%]"
      style={{ animationDelay: "0.18s" }}
    >
      {/* The big photo defines the frame; everything else is positioned
          against its corners. 16/9 is the file's native ratio (1672x941), so
          object-cover has nothing to crop. */}
      <div className="relative aspect-[16/9] w-full">
      {/* 1 - the availability calendar; drives the whole directory */}
      <div
        className="km-orb absolute left-0 top-0 z-[6] w-[min(215px,34%)]"
        data-o="1"
        style={{ "--kmx": "-55%", "--kmy": "-55%" } as CSSProperties}
      >
        <div className="rounded-[15px] border border-[hsl(var(--kmf-line))] bg-[hsl(var(--kmf-panel))] p-[10px_11px] shadow-[0_18px_44px_hsl(var(--kmf-shadow)/var(--kmf-shadow-a))]">
          <div className="flex items-baseline justify-between gap-2.5">
            <p className="m-0 whitespace-nowrap text-[12px] font-bold">{monthLabel}</p>
            <span className="whitespace-nowrap text-[9.5px] font-bold text-pitch dark:text-[#4ade80]">
              Next 7 days bookable
            </span>
          </div>

          <div className="mt-2 grid grid-cols-7 gap-[2px]">
            {WEEKDAY_INITIALS.map((d) => (
              <span
                key={d}
                className="text-center text-[8.5px] font-bold text-[hsl(var(--kmf-faint))]"
              >
                {d}
              </span>
            ))}
          </div>

          <div className="mt-[3px] grid grid-cols-7 gap-[2px]">
            {monthCells.map((cell, i) => {
              if (!cell) return <span key={`pad-${i}`} className="h-[18px]" />;
              const bookable = cell.index !== null;
              const selected = cell.index === dayIndex;
              const isToday = cell.index === 0;
              return (
                <button
                  key={`d-${cell.dayOfMonth}`}
                  type="button"
                  disabled={!bookable}
                  onClick={() => bookable && onPickDay(cell.index as number)}
                  aria-label={`${monthLabel} ${cell.dayOfMonth}`}
                  aria-pressed={selected}
                  className={[
                    "h-[18px] rounded-[5px] border p-0 text-[10px] font-semibold transition-colors",
                    selected
                      ? "border-pitch bg-pitch text-white"
                      : isToday
                        ? "border-pitch/70 bg-transparent text-[hsl(var(--kmf-ink))]"
                        : bookable
                          ? "border-[hsl(var(--kmf-line))] bg-[hsl(var(--kmf-raise))] text-[hsl(var(--kmf-ink))] hover:border-pitch/60"
                          : "cursor-default border-transparent bg-transparent text-[hsl(var(--kmf-dim))]",
                  ].join(" ")}
                >
                  {cell.dayOfMonth}
                </button>
              );
            })}
          </div>

          <div className="mt-[9px] flex gap-[2px] border-t border-[hsl(var(--kmf-line-soft))] pt-[9px]">
            {SEGMENTS.map((s) => {
              const on = s.value === segment;
              return (
                <button
                  key={s.value}
                  type="button"
                  onClick={() => onPickSegment(s.value)}
                  aria-pressed={on}
                  className={[
                    "flex-1 whitespace-nowrap rounded-full border px-[2px] py-[4px] text-[9.5px] font-semibold transition-colors",
                    on
                      ? "border-pitch bg-pitch text-white"
                      : "border-[hsl(var(--kmf-line))] bg-transparent text-[hsl(var(--kmf-muted))] hover:border-pitch/50",
                  ].join(" ")}
                >
                  {s.label}
                </button>
              );
            })}
          </div>
        </div>
      </div>

      {/* Players running - the anchor photo. Static by design. */}
      <div className="absolute inset-0 z-[1] overflow-hidden rounded-[20px] border border-[hsl(var(--kmf-line))] shadow-[0_26px_60px_hsl(var(--kmf-shadow)/0.5)]">
        <Image
          src={runningPhoto}
          alt=""
          aria-hidden
          fill
          // Below `lg` this collage is display:none but the browser would still
          // fetch it. The 1px branch makes it pick the smallest candidate there
          // instead of a full-viewport rendition nobody ever sees.
          sizes="(min-width: 1024px) 720px, 1px"
          quality={90}
          placeholder="blur"
          className="object-cover"
          priority
        />
      </div>

      {/* Training drill - sits on the big photo's bottom-left corner and
          covers roughly a third of it. Static, like the photo behind it. */}
      <div className="absolute bottom-0 left-0 z-[4] aspect-[4/3] w-[50%] translate-x-[-41%] translate-y-[41%]">
        <div className="absolute inset-0 overflow-hidden rounded-[16px] border-2 border-[hsl(var(--kmf-panel))] shadow-[0_22px_50px_hsl(var(--kmf-shadow)/0.55)]">
          <Image
            src={pushingPhoto}
            alt=""
            aria-hidden
            fill
            sizes="(min-width: 1024px) 360px, 1px"
            quality={90}
            placeholder="blur"
            className="object-cover"
          />
        </div>
      </div>

      {/* 4 - satellite square */}
      <div
        className="km-orb absolute bottom-[5%] right-[3%] z-[4] h-[24%] w-[34%]"
        data-o="4"
        style={{ translate: "calc(var(--ksy,0) * 0.09px) calc(var(--ksy,0) * 0.07px)" }}
      >
        <div className="absolute inset-0 overflow-hidden rounded-[14px] border border-[hsl(var(--kmf-line))] shadow-[0_18px_40px_hsl(var(--kmf-shadow)/0.5)]">
          {pin ? <KmMap fields={[pin]} single mini ariaLabel="" /> : null}
        </div>
      </div>

      {/* Status chips - same drift and grab behaviour as the other pieces */}
      <span
        className="km-orb absolute right-[-3%] top-[30%] z-[7] flex items-center gap-[7px] whitespace-nowrap rounded-full border-[1.5px] border-white/85 bg-pitch px-4 py-[9px] text-[12.5px] font-bold text-white shadow-[0_12px_28px_hsl(var(--kmf-shadow)/0.45)]"
        data-o="8"
      >
        <ClockIcon className="h-3.5 w-3.5" />
        Live slots
      </span>
      <span
        className="km-orb absolute left-[40%] top-[-5%] z-[7] flex items-center gap-[7px] whitespace-nowrap rounded-full border border-[#4ade80]/50 bg-navy px-4 py-[9px] text-[12.5px] font-bold text-[#4ade80] shadow-[0_12px_28px_hsl(var(--kmf-shadow)/0.45)]"
        data-o="9"
      >
        <ShieldIcon className="h-3.5 w-3.5" />
        Verified pitches
      </span>

      {/* 5, 6, 7 - kit chips */}
      <IconOrb o={5} title="Match ball" className="left-[-3%] top-[46%] h-[46px] w-[46px]">
        <BallIcon />
      </IconOrb>
      <IconOrb o={6} title="Referee whistle" className="right-[4%] top-[16%] h-[42px] w-[42px]">
        <WhistleIcon />
      </IconOrb>
      <IconOrb o={7} title="Boots" className="bottom-[-4%] left-[54%] h-[42px] w-[42px]">
        <BootsIcon />
      </IconOrb>
      </div>
    </div>
  );
}

function IconOrb({
  o,
  title,
  className,
  children,
}: {
  o: number;
  title: string;
  className: string;
  children: ReactNode;
}) {
  return (
    <div className={`km-orb absolute z-[6] ${className}`} data-o={o} title={title}>
      <div className="grid h-full w-full place-items-center rounded-full border border-[hsl(var(--kmf-line))] bg-[hsl(var(--kmf-card))] shadow-[0_10px_26px_hsl(var(--kmf-shadow)/0.5)]">
        {children}
      </div>
    </div>
  );
}

/* Inline icons - lucide shapes at the design's stroke weights. */
const stroke = {
  fill: "none",
  strokeWidth: 2.4,
  strokeLinecap: "round" as const,
  strokeLinejoin: "round" as const,
};

function ClockIcon({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" className={className} stroke="currentColor" {...stroke} aria-hidden>
      <circle cx="12" cy="12" r="10" />
      <polyline points="12 6 12 12 16 14" />
    </svg>
  );
}

function ShieldIcon({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" className={className} stroke="currentColor" {...stroke} aria-hidden>
      <path d="M20 13c0 5-3.5 7.5-7.66 8.95a1 1 0 0 1-.67-.01C7.5 20.5 4 18 4 13V6a1 1 0 0 1 1-1c2 0 4.5-1.2 6.24-2.72a1.17 1.17 0 0 1 1.52 0C14.51 3.81 17 5 19 5a1 1 0 0 1 1 1z" />
      <path d="m9 12 2 2 4-4" />
    </svg>
  );
}

function BallIcon() {
  return (
    <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="#22c55e" strokeWidth={1.7} strokeLinejoin="round" aria-hidden>
      <circle cx="12" cy="12" r="9.3" />
      <path d="M12 7.4 8.6 9.9l1.3 4h4.2l1.3-4z" fill="#22c55e" stroke="none" />
      <path d="M12 2.7v4.7M4.7 8.4l3.9 1.5M6.4 19l3.5-3.1M17.6 19l-3.5-3.1M19.3 8.4l-3.9 1.5" />
    </svg>
  );
}

function WhistleIcon() {
  return (
    <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="#fbbf24" strokeWidth={1.7} strokeLinecap="round" strokeLinejoin="round" aria-hidden>
      <path d="M13.5 8.5H20a1 1 0 0 1 1 1v1.8l-5.6 1.4" />
      <circle cx="9.5" cy="13.5" r="5.5" />
      <circle cx="9.5" cy="13.5" r="1.3" fill="#fbbf24" stroke="none" />
    </svg>
  );
}

function BootsIcon() {
  return (
    <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="#cbd5e1" strokeWidth={1.7} strokeLinecap="round" strokeLinejoin="round" aria-hidden>
      <path d="M3 15.5c3.8 0 6.3-2.2 7.3-5l2.4 1.7c1.8 1.3 4.2 2 6.8 2.1a1.5 1.5 0 0 1 1.5 1.5v1.7H3z" />
      <path d="M5.5 17.5v2M9.5 17.5v2M13.5 17.5v2M17.5 17.5v2" />
    </svg>
  );
}
