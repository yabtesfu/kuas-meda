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

import {
  useEffect,
  useRef,
  type PointerEvent as ReactPointerEvent,
  type ReactNode,
} from "react";
import Image from "next/image";
import runningPhoto from "@/public/Images/runningss.webp";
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
  /** "phone" stacks the same pieces around a portrait photo for narrow screens. */
  layout?: "desktop" | "phone";
};

/* Where each piece hangs off the photo, per layout. */
const PLACE = {
  desktop: {
    stage: "pb-[13%] pt-[14%]",
    photo: "aspect-[16/9]",
    calendar: "left-0 top-0 w-[clamp(206px,38%,254px)] [--kmx:-14%] [--kmy:-32%] min-[1360px]:[--kmx:-55%] min-[1360px]:[--kmy:-55%]",
    map: "bottom-[2%] right-[2%] w-[36%]",
    clock: "right-[-4%] top-[24%] h-[94px] w-[94px]",
    shield: "left-[38%] top-[-11%] h-[110px] w-[94px]",
    ball: "left-[-3%] top-[68%] h-[46px] w-[46px] min-[1360px]:top-[46%]",
    whistle: "right-[4%] top-[16%] h-[42px] w-[42px]",
    boots: "bottom-[-4%] left-[54%] h-[42px] w-[42px]",
  },
  phone: {
    stage: "pb-[10%] pt-[16%]",
    photo: "aspect-[4/5]",
    calendar: "left-0 top-0 w-[68%] [--kmx:-4%] [--kmy:-12%]",
    map: "bottom-[3%] right-[-2%] w-[48%]",
    clock: "right-[-4%] top-[34%] h-[76px] w-[76px]",
    shield: "right-[10%] top-[-10%] h-[92px] w-[80px]",
    ball: "left-[-3%] top-[64%] h-[42px] w-[42px]",
    whistle: "right-[6%] top-[62%] h-[38px] w-[38px]",
    boots: "bottom-[-4%] left-[26%] h-[38px] w-[38px]",
  },
} as const;

const SEGMENTS: { value: Segment; label: string; Icon: (() => ReactNode) | null }[] = [
  { value: "any", label: "Any", Icon: null },
  { value: "morning", label: "Morning", Icon: MorningIcon },
  { value: "afternoon", label: "Afternoon", Icon: AfternoonIcon },
  { value: "evening", label: "Evening", Icon: EveningIcon },
];

const WEEKDAY_INITIALS = ["Su", "Mo", "Tu", "We", "Th", "Fr", "Sa"];

/* The template's glossy green, shared by the selected day, the Any pill and
   the clock badge. */
const GLOSS_GREEN =
  "bg-[linear-gradient(180deg,rgba(255,255,255,.28),rgba(255,255,255,0)_46%),linear-gradient(180deg,#1db457,#15803d)]";

export function HeroCollage({
  dayIndex,
  segment,
  monthLabel,
  monthCells,
  onPickDay,
  onPickSegment,
  pin,
  layout = "desktop",
}: HeroCollageProps) {
  const stageRef = useRef<HTMLDivElement>(null);
  const at = PLACE[layout];
  // Below `lg` the carousel is the visible hero and this collage is
  // display:none - which never intersects, so the loop below never starts.
  const inView = useInView(stageRef);

  // "September 2026" -> block month plus year; the year takes the accent.
  const monthAt = monthLabel.lastIndexOf(" ");
  const monthName = monthAt > 0 ? monthLabel.slice(0, monthAt) : monthLabel;
  const monthYear = monthAt > 0 ? monthLabel.slice(monthAt + 1) : "";

  // The anchor photo tilts a few degrees toward the pointer with a glare that
  // follows it; both are CSS variables so nothing re-renders.
  const onTilt = (e: ReactPointerEvent<HTMLDivElement>) => {
    if (e.pointerType === "touch") return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const el = e.currentTarget;
    const b = el.getBoundingClientRect();
    const px = (e.clientX - b.left) / b.width - 0.5;
    const py = (e.clientY - b.top) / b.height - 0.5;
    el.style.setProperty("--ktx", `${(-py * 5).toFixed(2)}deg`);
    el.style.setProperty("--kty", `${(px * 6.5).toFixed(2)}deg`);
    el.style.setProperty("--kgx", `${((px + 0.5) * 100).toFixed(1)}%`);
    el.style.setProperty("--kgy", `${((py + 0.5) * 100).toFixed(1)}%`);
  };
  const offTilt = (e: ReactPointerEvent<HTMLDivElement>) => {
    e.currentTarget.style.setProperty("--ktx", "0deg");
    e.currentTarget.style.setProperty("--kty", "0deg");
  };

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

    // The orb list and each orb's static corner offset are read once (and on
    // resize, where the responsive offsets change). Per frame the loop writes
    // one inline transform per orb: no querySelectorAll, no custom property
    // invalidation, and quantized values so unchanged orbs write nothing.
    type Orb = { el: HTMLElement; s: OrbState; baseX: string; baseY: string; lastT: string };
    let orbs: Orb[] = [];
    const collectOrbs = () => {
      orbs = Array.from(stage.querySelectorAll<HTMLElement>(".km-orb")).map((el) => {
        el.style.transform = "";
        const cs = getComputedStyle(el);
        return {
          el,
          s: stateFor(el),
          baseX: cs.getPropertyValue("--kmx").trim() || "0px",
          baseY: cs.getPropertyValue("--kmy").trim() || "0px",
          lastT: "",
        };
      });
    };
    collectOrbs();
    window.addEventListener("resize", collectOrbs);

    const step = (now: number) => {
      raf = requestAnimationFrame(step);
      const t = (now - start) / 1000;
      for (const o of orbs) {
        const { el, s } = o;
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
        const x = Math.round(s.x * 10) / 10;
        const y = Math.round(s.y * 10) / 10;
        const r = Math.round((sway + lean) * 10) / 10;
        const tr = `translate(${o.baseX}, ${o.baseY}) translate(${x}px, ${y}px) rotate(${r}deg)`;
        if (tr !== o.lastT) {
          o.lastT = tr;
          el.style.transform = tr;
        }
      }
    };
    raf = requestAnimationFrame(step);

    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener("resize", collectOrbs);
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
      className={`km-stage km-fade-up relative w-full ${at.stage}`}
      style={{ animationDelay: "0.18s" }}
    >
      {/* The big photo defines the frame; everything else is positioned
          against its corners. 16/9 is the file's native ratio (1672x941), so
          object-cover has nothing to crop on desktop; the phone crops it to a
          portrait so the pieces have room around it. */}
      <div className={`relative w-full ${at.photo}`}>
      {/* 1 - the availability calendar; drives the whole directory. Styled to
          the glassy template card: ball mark and block month, bookable chip,
          raised day tiles with a glowing selected day, icon segment pills. */}
      <div className={`km-orb absolute z-[6] ${at.calendar}`} data-o="1">
        <div className="relative overflow-hidden rounded-[16px] border border-[#4ade80]/35 bg-[hsl(var(--kmf-panel))] p-[12px_13px] shadow-[0_0_34px_rgba(34,197,94,0.16),0_18px_44px_hsl(var(--kmf-shadow)/var(--kmf-shadow-a))]">
          {/* pitch corner lines, faint, top right like the template */}
          <svg
            viewBox="0 0 120 90"
            aria-hidden
            className="pointer-events-none absolute right-[-14px] top-[-10px] h-[72px] w-auto text-pitch opacity-[0.09] dark:text-[#4ade80] dark:opacity-[0.15]"
          >
            <g fill="none" stroke="currentColor" strokeWidth="1.3">
              <path d="M120 8H36v74" />
              <path d="M120 26H70v38h50" />
              <circle cx="36" cy="45" r="13" />
            </g>
          </svg>

          <div className="relative flex items-center gap-2">
            <BallMark />
            <p
              lang="tr"
              className="km-display m-0 whitespace-nowrap text-[15px] uppercase tracking-[0.03em] text-[hsl(var(--kmf-ink))]"
            >
              {monthName} <span className="dark:text-[#4ade80]">{monthYear}</span>
            </p>
          </div>
          <span className="relative mt-2 inline-flex items-center gap-1.5 rounded-full border border-pitch/45 px-2.5 py-[3px] text-[8.5px] font-bold uppercase tracking-[0.09em] text-pitch dark:border-[#4ade80]/40 dark:text-[#4ade80]">
            <CalendarCheckIcon className="h-[11px] w-[11px]" />
            Next 7 days bookable
          </span>

          <div className="relative mt-2.5 grid grid-cols-7 gap-[3px]">
            {WEEKDAY_INITIALS.map((d) => (
              <span
                key={d}
                className="text-center text-[8px] font-bold uppercase tracking-[0.08em] text-[hsl(var(--kmf-faint))]"
              >
                {d}
              </span>
            ))}
          </div>

          <div className="relative mt-[4px] grid grid-cols-7 gap-[3px]">
            {monthCells.map((cell, i) => {
              if (!cell) return <span key={`pad-${i}`} className="h-[21px]" />;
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
                    "h-[21px] rounded-[6px] border p-0 text-[10.5px] font-bold transition-colors",
                    selected
                      ? `border-white/40 ${GLOSS_GREEN} text-white shadow-[0_0_16px_rgba(34,197,94,.55),inset_0_1px_0_rgba(255,255,255,.4)]`
                      : isToday
                        ? "border-pitch/70 bg-transparent text-[hsl(var(--kmf-ink))]"
                        : bookable
                          ? "border-[hsl(var(--kmf-line))] bg-[hsl(var(--kmf-raise))] text-[hsl(var(--kmf-ink))] shadow-[0_2px_5px_hsl(var(--kmf-shadow)/0.10)] hover:border-pitch/60"
                          : "cursor-default border-transparent bg-transparent text-[hsl(var(--kmf-dim))]",
                  ].join(" ")}
                >
                  {cell.dayOfMonth}
                </button>
              );
            })}
          </div>

          <div className="relative mt-[10px] flex flex-wrap gap-[3px] border-t border-[hsl(var(--kmf-line-soft))] pt-[10px]">
            {SEGMENTS.map((s) => {
              const on = s.value === segment;
              return (
                <button
                  key={s.value}
                  type="button"
                  onClick={() => onPickSegment(s.value)}
                  aria-pressed={on}
                  className={[
                    "flex flex-1 items-center justify-center gap-[3px] whitespace-nowrap rounded-full border px-[3px] py-[5px] text-[8px] font-bold uppercase tracking-[0.05em] transition-colors",
                    on
                      ? `border-white/40 ${GLOSS_GREEN} text-white shadow-[0_0_12px_rgba(34,197,94,.5)]`
                      : "border-[hsl(var(--kmf-line))] bg-transparent text-[hsl(var(--kmf-muted))] hover:border-pitch/50",
                  ].join(" ")}
                >
                  {s.Icon ? <s.Icon /> : null}
                  {s.label}
                </button>
              );
            })}
          </div>
        </div>
      </div>

      {/* Players running - the anchor photo. It stays home, but leans toward
          the pointer with a glare while the picture breathes up a touch. */}
      <div
        className="group absolute inset-0 z-[1] [perspective:900px]"
        onPointerMove={onTilt}
        onPointerLeave={offTilt}
      >
        <div className="relative h-full w-full overflow-hidden rounded-[20px] border border-[hsl(var(--kmf-line))] shadow-[0_26px_60px_hsl(var(--kmf-shadow)/0.5)] transition-transform duration-300 ease-[cubic-bezier(0.16,1,0.3,1)] [transform:rotateX(var(--ktx,0deg))_rotateY(var(--kty,0deg))]">
          <Image
            src={runningPhoto}
            alt=""
            aria-hidden
            fill
            // Below `lg` this collage is display:none but the browser would still
            // fetch it. The 1px branch makes it pick the smallest candidate there
            // instead of a full-viewport rendition nobody ever sees.
            sizes={layout === "phone" ? "(max-width: 1023px) 92vw, 1px" : "(min-width: 1024px) 720px, 1px"}
            quality={82}
            placeholder="blur"
            draggable={false}
            className="object-cover transition-transform duration-700 ease-[cubic-bezier(0.16,1,0.3,1)] group-hover:scale-[1.045]"
            priority
          />
          <div
            aria-hidden
            className="pointer-events-none absolute inset-0 bg-[radial-gradient(300px_circle_at_var(--kgx,50%)_var(--kgy,40%),rgba(255,255,255,0.16),transparent_70%)] opacity-0 transition-opacity duration-300 group-hover:opacity-100"
          />
        </div>
      </div>

      {/* 4 - the field's location: a tilted satellite slab, read like a map
          laid on a table, with a standing pin bobbing over the spot */}
      <div className={`km-orb absolute z-[4] ${at.map}`} data-o="4">
        <div className="[perspective:640px]">
          <div className="relative aspect-[16/10] overflow-hidden rounded-[14px] border border-[hsl(var(--kmf-line))] shadow-[0_26px_44px_hsl(var(--kmf-shadow)/0.55)] [transform:rotateX(48deg)_rotateZ(-8deg)]">
            {pin ? <KmMap fields={[pin]} single mini ariaLabel="" /> : null}
            <span
              aria-hidden
              className="absolute left-1/2 top-1/2 h-[12px] w-[36px] -translate-x-1/2 -translate-y-1/2 rounded-full bg-black/45 blur-[3px]"
            />
          </div>
          <PinMark className="km-pin-3d absolute left-1/2 top-1/2 h-[56px] w-[45px] -translate-x-1/2 -translate-y-[86%] drop-shadow-[0_12px_10px_rgba(0,0,0,0.35)]" />
        </div>
      </div>

      {/* Status badges - block letters inside the shape of what they say:
          a ticking clock face and a shield. Same drift and grab as the rest. */}
      <div className={`km-orb absolute z-[7] ${at.clock}`} data-o="8">
        <div
          className={`relative grid h-full w-full place-items-center rounded-full border-2 border-white/70 ${GLOSS_GREEN} text-white shadow-[0_0_28px_rgba(34,197,94,.45),0_14px_30px_hsl(var(--kmf-shadow)/0.45),inset_0_1px_0_rgba(255,255,255,.4)]`}
        >
          <svg viewBox="0 0 96 96" aria-hidden className="absolute inset-0 h-full w-full opacity-70">
            {Array.from({ length: 12 }).map((_, i) => {
              const a = (i * Math.PI) / 6;
              // toFixed keeps server and client markup identical; raw sin/cos
              // differ in the last float digits and break hydration.
              return (
                <line
                  key={i}
                  x1={(48 + Math.sin(a) * 40).toFixed(2)}
                  y1={(48 - Math.cos(a) * 40).toFixed(2)}
                  x2={(48 + Math.sin(a) * 44).toFixed(2)}
                  y2={(48 - Math.cos(a) * 44).toFixed(2)}
                  stroke="rgba(255,255,255,.75)"
                  strokeWidth={i % 3 === 0 ? 2.6 : 1.4}
                  strokeLinecap="round"
                />
              );
            })}
            <line
              className="km-hand"
              x1="48"
              y1="48"
              x2="48"
              y2="14"
              stroke="rgba(255,255,255,.5)"
              strokeWidth="2.6"
              strokeLinecap="round"
            />
          </svg>
          <span
            lang="tr"
            className="km-display relative text-center text-[13.5px] uppercase leading-[1.05] tracking-[0.06em]"
          >
            Live
            <br />
            slots
          </span>
        </div>
      </div>
      <div className={`km-orb absolute z-[7] ${at.shield}`} data-o="9">
        <svg
          viewBox="0 0 96 112"
          aria-hidden
          className="absolute inset-0 h-full w-full drop-shadow-[0_0_18px_rgba(74,222,128,0.3)]"
        >
          <defs>
            <linearGradient id="km-shield-g" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0" stopColor="#17253f" />
              <stop offset="1" stopColor="#0b1220" />
            </linearGradient>
          </defs>
          <path
            d="M48 3 88 15v38c0 26-17 43-40 53C25 96 8 79 8 53V15z"
            fill="url(#km-shield-g)"
            stroke="#4ade80"
            strokeWidth="2.5"
            strokeLinejoin="round"
          />
        </svg>
        <div className="relative flex h-full w-full flex-col items-center justify-center gap-[5px] pb-2.5 text-white">
          <CheckIcon className="h-[22px] w-[22px] text-[#4ade80]" />
          <span
            lang="tr"
            className="km-display text-center text-[11.5px] uppercase leading-[1.12] tracking-[0.05em]"
          >
            Verified
            <br />
            pitches
          </span>
        </div>
      </div>

      {/* 5, 6, 7 - kit chips */}
      <IconOrb o={5} title="Match ball" className={at.ball}>
        <BallIcon />
      </IconOrb>
      <IconOrb o={6} title="Referee whistle" className={at.whistle}>
        <WhistleIcon />
      </IconOrb>
      <IconOrb o={7} title="Boots" className={at.boots}>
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

function CheckIcon({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" className={className} stroke="currentColor" {...stroke} strokeWidth={3} aria-hidden>
      <path d="m4.5 12.5 5 5L19.5 7" />
    </svg>
  );
}

function CalendarCheckIcon({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" className={className} stroke="currentColor" {...stroke} aria-hidden>
      <rect x="3" y="5" width="18" height="16" rx="2.5" />
      <path d="M8 3v4M16 3v4M3 10h18M9.5 15.5l2 2 3.5-4" />
    </svg>
  );
}

/** Glossy ball mark from the template's calendar header. */
function BallMark() {
  return (
    <svg width="26" height="26" viewBox="0 0 32 32" aria-hidden>
      <defs>
        <radialGradient id="km-cal-ball" cx="35%" cy="30%" r="75%">
          <stop offset="0" stopColor="#4ade80" />
          <stop offset="0.55" stopColor="#16a34a" />
          <stop offset="1" stopColor="#0c5227" />
        </radialGradient>
      </defs>
      <circle cx="16" cy="16" r="15" fill="url(#km-cal-ball)" />
      <circle cx="16" cy="16" r="14.4" fill="none" stroke="rgba(255,255,255,.3)" strokeWidth="1.1" />
      <path d="M16 9.5 11.5 13l1.7 5.4h5.6l1.7-5.4z" fill="#fff" opacity=".92" />
      <path
        d="M16 3.5v6M6.4 10.6l5.1 2.3M8 25l4-4.1M24 25l-4-4.1M25.6 10.6l-5.1 2.3"
        stroke="rgba(255,255,255,.7)"
        strokeWidth="1.4"
        fill="none"
        strokeLinecap="round"
      />
    </svg>
  );
}

/** A standing map pin with a lit face, for the tilted satellite slab. */
function PinMark({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 48 60" className={className} aria-hidden>
      <defs>
        <linearGradient id="km-pin-g" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#4ade80" />
          <stop offset="0.5" stopColor="#16a34a" />
          <stop offset="1" stopColor="#0e6b33" />
        </linearGradient>
      </defs>
      <path
        d="M24 2C12.4 2 3 11.2 3 22.6 3 38 24 58 24 58s21-20 21-35.4C45 11.2 35.6 2 24 2z"
        fill="url(#km-pin-g)"
        stroke="rgba(255,255,255,.55)"
        strokeWidth="1.6"
      />
      <circle cx="24" cy="21.5" r="8.6" fill="#fff" />
      <circle cx="24" cy="21.5" r="4" fill="#0b1220" />
      <ellipse cx="15.5" cy="11.5" rx="6" ry="3.2" fill="rgba(255,255,255,.35)" transform="rotate(-28 15.5 11.5)" />
    </svg>
  );
}

function MorningIcon() {
  return (
    <svg width="10" height="10" viewBox="0 0 24 24" fill="none" stroke="#f59e0b" strokeWidth={2.6} strokeLinecap="round" aria-hidden>
      <circle cx="12" cy="12" r="4" fill="#f59e0b" stroke="none" />
      <path d="M12 2.5v3M12 18.5v3M2.5 12h3M18.5 12h3M5 5l2.1 2.1M16.9 16.9 19 19M19 5l-2.1 2.1M7.1 16.9 5 19" />
    </svg>
  );
}

function AfternoonIcon() {
  return (
    <svg width="10" height="10" viewBox="0 0 24 24" fill="none" stroke="#f59e0b" strokeWidth={2.6} strokeLinecap="round" aria-hidden>
      <path d="M5 16a7 7 0 0 1 14 0z" fill="#f59e0b" stroke="none" />
      <path d="M2.5 16h19M12 3.5v3M4.6 7.6l2.1 2.1M19.4 7.6l-2.1 2.1" />
    </svg>
  );
}

function EveningIcon() {
  return (
    <svg width="10" height="10" viewBox="0 0 24 24" fill="currentColor" aria-hidden>
      <path d="M20.6 14.6A8.6 8.6 0 0 1 9.4 3.4a8.6 8.6 0 1 0 11.2 11.2z" />
      <path d="m17.5 3.5.8 2 2 .8-2 .8-.8 2-.8-2-2-.8 2-.8z" />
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
