"use client";

import { useEffect, useRef, type PointerEvent as ReactPointerEvent, type ReactNode } from "react";
import Link from "next/link";
import { useT } from "@/lib/i18n";
import { DisplayTitle } from "@/components/display-title";
import { Reveal } from "@/components/reveal";

type Card = {
  key: string;
  wide?: boolean;
  /** Which way the corner artwork kicks on hover. */
  artTilt: "left" | "right";
  icon: ReactNode;
  art: ReactNode;
  tag: string;
  title: string;
  points: string[];
  cta: { href: string; label: string };
};

/** Base angles on the orbit: top, bottom-right, bottom-left. */
const BASE = [-Math.PI / 2, Math.PI / 6 + 0.09, Math.PI - Math.PI / 6 - 0.09];
/** Design canvas the layout was authored against; everything scales off it. */
const CANVAS_W = 1600;
const CANVAS_H = 950;
const ORBIT_RX = 576;
const ORBIT_RY = 280;
const FLOAT_AMOUNT = 9;
const TILT_STRENGTH = 14;

/**
 * "Built for everyone": three cards riding a slow ellipse around a centred
 * heading. Grab anywhere on the band and drag to spin the orbit; cards bob,
 * lean into the pointer, and lift their artwork on hover. Below 1024px the
 * orbit is dropped and the same three cards stack.
 */
export function BuiltForEveryone() {
  const t = useT();
  const sectionRef = useRef<HTMLElement>(null);
  const centerRef = useRef<HTMLDivElement>(null);
  const cardRefs = useRef<Array<HTMLDivElement | null>>([]);
  const innerRefs = useRef<Array<HTMLDivElement | null>>([]);
  // Per-card motion state, mutated by rAF and the pointer handlers alike.
  const motion = useRef(
    BASE.map((base, i) => ({
      base,
      phase: i * 2.1,
      rx: 0, // current rotateX
      ry: 0, // current rotateY
      scale: 1,
      tx: 0, // target rotateX factor
      ty: 0, // target rotateY factor
      tscale: 1,
    })),
  );

  const cards: Card[] = [
    {
      key: "players",
      wide: true,
      artTilt: "left",
      icon: (
        <>
          <circle cx="12" cy="8" r="4" />
          <path d="M4 21c0-4 3.5-7 8-7s8 3 8 7" />
        </>
      ),
      art: (
        <>
          <circle cx="138" cy="92" r="26" />
          <path d="M138 78 L151 88 L146 103 L130 103 L125 88 Z" />
          <path d="M138 78 L138 66 M151 88 L163 84 M146 103 L154 114 M130 103 L122 114 M125 88 L113 84" />
          <path d="M14 84 C20 66 36 60 52 55 C66 50 74 40 80 30 L90 40 C98 54 108 61 118 65" />
          <path d="M14 84 L14 94 L104 94 C110 94 112 89 110 85 C108 79 102 73 94 69" />
          <path d="M24 94 L24 104 M44 94 L44 104 M64 94 L64 104 M86 94 L86 104" />
          <path d="M58 54 L66 62 M68 48 L76 56 M78 40 L86 48" />
        </>
      ),
      tag: t("For players", "ለተጫዋቾች"),
      title: t("Just want to play?", "መጫወት ብቻ ይፈልጋሉ?"),
      points: [
        t("Browse nearby fields and open groups", "በአቅራቢያ ያሉ ሜዳዎችን እና ክፍት ቡድኖችን ይመልከቱ"),
        t("Filter by skill level and area", "በክህሎት ደረጃ እና በአካባቢ ያጣሩ"),
        t("Apply to join with one tap", "በአንድ ጠቅታ ለመቀላቀል ያመልክቱ"),
        t("Track your upcoming matches", "የሚመጡ ጨዋታዎችዎን ይከታተሉ"),
      ],
      cta: { href: "/groups", label: t("Find a game", "ጨዋታ ያግኙ") },
    },
    {
      key: "operators",
      artTilt: "right",
      icon: (
        <>
          <rect x="5" y="3" width="14" height="18" rx="2" />
          <path d="M9 7h2 M13 7h2 M9 11h2 M13 11h2 M9 15h2 M13 15h2" />
        </>
      ),
      art: (
        <>
          <path d="M28 118 L58 72 L166 72 L174 118 Z" />
          <path d="M99 72 L97 118" />
          <ellipse cx="98" cy="95" rx="15" ry="10" />
          <path d="M58 82 L44 82 M166 82 L178 82" opacity="0.6" />
          <path d="M120 10 C134 10 145 21 145 34 C145 50 120 68 120 68 C120 68 95 50 95 34 C95 21 106 10 120 10 Z" />
          <circle cx="120" cy="33" r="9" />
        </>
      ),
      tag: t("For field operators", "ለሜዳ አንቀሳቃሾች"),
      title: t("Manage a field?", "ሜዳ ያስተዳድራሉ?"),
      points: [
        t("List your field and availability", "ሜዳዎን እና ክፍትነቱን ያስመዝግቡ"),
        t("Manage bookings and time slots", "ማስያዣዎችን እና የሰዓት ክፍተቶችን ያስተዳድሩ"),
        t("Track usage and upcoming matches", "አጠቃቀምን እና የሚመጡ ጨዋታዎችን ይከታተሉ"),
        t("Reach more nearby players", "ተጨማሪ በአቅራቢያ ያሉ ተጫዋቾችን ያግኙ"),
      ],
      cta: { href: "/support", label: t("List your field", "ሜዳዎን ያስመዝግቡ") },
    },
    {
      key: "organizers",
      artTilt: "left",
      icon: (
        <>
          <circle cx="9" cy="8" r="3.5" />
          <path d="M2.5 20c0-3.5 3-6 6.5-6s6.5 2.5 6.5 6" />
          <circle cx="17" cy="9" r="3" />
          <path d="M16.5 14.5c2.8.3 5 2.6 5 5.5" />
        </>
      ),
      art: (
        <>
          <rect x="28" y="18" width="76" height="98" rx="8" />
          <rect x="50" y="10" width="32" height="14" rx="6" />
          <path d="M42 44 L48 50 L58 38 M66 46 L92 46" />
          <path d="M42 68 L48 74 L58 62 M66 70 L92 70" />
          <path d="M42 92 L48 98 L58 86 M66 94 L92 94" />
          <circle cx="126" cy="72" r="10" />
          <path d="M112 112 C112 98 118 90 126 90 C134 90 140 98 140 112" />
          <circle cx="154" cy="64" r="12" />
          <path d="M138 114 C138 96 145 86 154 86 C163 86 170 96 170 114" />
        </>
      ),
      tag: t("For group organizers", "ለቡድን አዘጋጆች"),
      title: t("Manage your group?", "ቡድንዎን ያስተዳድሩ?"),
      points: [
        t("Create and manage football groups", "የእግር ኳስ ቡድኖችን ይፍጠሩ እና ያስተዳድሩ"),
        t("Approve or reject join requests", "የመቀላቀል ጥያቄዎችን ይቀበሉ ወይም ያጥፉ"),
        t("Schedule matches and track attendance", "ጨዋታዎችን ያቅዱ እና መገኘትን ይከታተሉ"),
        t("Share updates with members", "ከአባላት ጋር ዝማኔዎችን ያጋሩ"),
      ],
      cta: { href: "/groups/create", label: t("Manage groups", "ቡድኖችን ያስተዳድሩ") },
    },
  ];

  useEffect(() => {
    const section = sectionRef.current;
    if (!section) return;
    const wide = window.matchMedia("(min-width: 1024px)");
    const calm = window.matchMedia("(prefers-reduced-motion: reduce)");

    let orbit = 0;
    let orbitTarget = 0;
    let dragAngle: number | null = null;
    let raf = 0;

    const clearInline = () => {
      section.removeAttribute("data-ready");
      cardRefs.current.forEach((el) => {
        if (el) {
          el.style.transform = "";
          el.style.zIndex = "";
        }
      });
      innerRefs.current.forEach((el) => el && (el.style.transform = ""));
      const center = centerRef.current;
      if (center) {
        center.style.top = "";
        center.style.transform = "";
      }
    };

    const frame = () => {
      raf = requestAnimationFrame(frame);
      if (!wide.matches) return;

      const r = section.getBoundingClientRect();
      const cx = r.width / 2;
      const cy = r.height * 0.55;
      const k = Math.min(1, r.width / CANVAS_W, r.height / CANVAS_H);
      const rx = ORBIT_RX * k;
      const ry = ORBIT_RY * k;

      const center = centerRef.current;
      if (center) {
        center.style.top = `calc(55% + ${142 * k}px)`;
        center.style.transform = `translate(-50%,-50%) scale(${k})`;
      }

      orbit += (orbitTarget - orbit) * 0.1;
      const time = calm.matches ? 0 : performance.now() / 1000;

      motion.current.forEach((c, i) => {
        const el = cardRefs.current[i];
        if (!el) return;
        const a = c.base + orbit;
        const bob = Math.sin(time * 1.25 + c.phase) * FLOAT_AMOUNT * k;
        const x = cx + rx * Math.cos(a);
        const y = cy + ry * Math.sin(a) + bob;
        const rot = Math.cos(a) * 7 + Math.sin(time * 0.8 + c.phase) * 1.3;
        el.style.transform = `translate(-50%,-50%) translate3d(${x}px,${y}px,0) rotate(${rot}deg) scale(${k})`;

        c.rx += (c.tx * TILT_STRENGTH - c.rx) * 0.14;
        c.ry += (c.ty * TILT_STRENGTH - c.ry) * 0.14;
        c.scale += (c.tscale - c.scale) * 0.14;
        const inner = innerRefs.current[i];
        if (inner) {
          inner.style.transform = `perspective(1100px) rotateX(${c.rx}deg) rotateY(${c.ry}deg) scale(${c.scale})`;
        }
      });

      if (!section.dataset.ready) section.dataset.ready = "1";
    };

    const angleAt = (e: PointerEvent) => {
      const r = section.getBoundingClientRect();
      return Math.atan2(e.clientY - (r.top + r.height * 0.55), e.clientX - (r.left + r.width / 2));
    };
    const onDown = (e: PointerEvent) => {
      if (!wide.matches) return;
      // CTAs still click, and the heading block stays selectable + hoverable.
      if ((e.target as Element | null)?.closest("a, button, .bfe-center")) return;
      dragAngle = angleAt(e);
      section.classList.add("bfe--dragging");
      section.setPointerCapture(e.pointerId);
    };
    const onMove = (e: PointerEvent) => {
      if (dragAngle === null) return;
      const a = angleAt(e);
      let d = a - dragAngle;
      if (d > Math.PI) d -= 2 * Math.PI;
      if (d < -Math.PI) d += 2 * Math.PI;
      orbitTarget += d;
      dragAngle = a;
    };
    const onUp = () => {
      dragAngle = null;
      section.classList.remove("bfe--dragging");
    };

    section.addEventListener("pointerdown", onDown);
    section.addEventListener("pointermove", onMove);
    section.addEventListener("pointerup", onUp);
    section.addEventListener("pointercancel", onUp);
    wide.addEventListener("change", clearInline);
    raf = requestAnimationFrame(frame);

    return () => {
      cancelAnimationFrame(raf);
      section.removeEventListener("pointerdown", onDown);
      section.removeEventListener("pointermove", onMove);
      section.removeEventListener("pointerup", onUp);
      section.removeEventListener("pointercancel", onUp);
      wide.removeEventListener("change", clearInline);
    };
  }, []);

  const onCardMove = (i: number) => (e: ReactPointerEvent<HTMLDivElement>) => {
    const c = motion.current[i];
    const b = e.currentTarget.getBoundingClientRect();
    c.ty = (e.clientX - b.left) / b.width - 0.5;
    c.tx = (0.5 - (e.clientY - b.top) / b.height) * 0.8;
  };
  const onCardEnter = (i: number) => () => {
    motion.current[i].tscale = 1.03;
    const el = cardRefs.current[i];
    if (el) el.style.zIndex = "5";
  };
  const onCardLeave = (i: number) => () => {
    const c = motion.current[i];
    c.tx = 0;
    c.ty = 0;
    c.tscale = 1;
    const el = cardRefs.current[i];
    if (el) el.style.zIndex = "2";
  };

  return (
    <section
      ref={sectionRef}
      id="built-for-everyone"
      className="bfe"
      aria-label={t("Built for everyone", "ለሁሉም የተሰራ")}
    >
      <div ref={centerRef} className="bfe-center">
        <Reveal className="reveal-pop">
          <span className="bfe-eyebrow">{t("For everyone", "ለሁሉም")}</span>
          <DisplayTitle
            className="bfe-title"
            text={t("Built for everyone on the", "በሜዳ ላይ ላለ ሁሉም ሰው")}
            accent={t("pitch", "የተሰራ")}
          />
          <p className="bfe-sub">
            {t(
              "Whether you play, organize, or run a field, Kuas Meda has a home for you.",
              "ይጫወቱ፣ ያደራጁ፣ ወይም ሜዳ ያንቀሳቅሱ፤ Kuas Meda ለእርስዎ ቦታ አለው",
            )}
          </p>
        </Reveal>
      </div>

      {cards.map((c, i) => (
        <div
          key={c.key}
          ref={(el) => {
            cardRefs.current[i] = el;
          }}
          className={`bfe-card${c.wide ? " bfe-card--wide" : ""}`}
          onPointerMove={onCardMove(i)}
          onPointerEnter={onCardEnter(i)}
          onPointerLeave={onCardLeave(i)}
        >
          <div
            ref={(el) => {
              innerRefs.current[i] = el;
            }}
            className="bfe-inner"
          >
            <div className="bfe-icon" aria-hidden>
              <svg
                width="24"
                height="24"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2.4"
                strokeLinecap="round"
                strokeLinejoin="round"
              >
                {c.icon}
              </svg>
            </div>

            <div className="bfe-body">
              <span className="bfe-tag">{c.tag}</span>
              <h3 className="bfe-card-title">{c.title}</h3>
              <ul className="bfe-points">
                {c.points.map((p) => (
                  <li key={p} className="bfe-point">
                    <span aria-hidden className="bfe-dot" />
                    <span>{p}</span>
                  </li>
                ))}
              </ul>
            </div>

            <div className={`bfe-art bfe-art--${c.artTilt}`} aria-hidden>
              <span className="bfe-art__glow" />
              <svg
                viewBox="0 0 180 130"
                fill="none"
                stroke="currentColor"
                strokeWidth="2.4"
                strokeLinecap="round"
                strokeLinejoin="round"
              >
                {c.art}
              </svg>
            </div>

            <Link href={c.cta.href} className="bfe-cta">
              {c.cta.label}
            </Link>
          </div>
        </div>
      ))}
    </section>
  );
}
