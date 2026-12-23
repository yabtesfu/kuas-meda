"use client";

import Link from "next/link";
import { type CSSProperties, type RefObject, useEffect, useRef, useState } from "react";
import { useT } from "@/lib/i18n";
import { useEasedScroll } from "@/lib/use-eased-scroll";
import { cn } from "@/lib/utils";
import styles from "./landing.module.css";

const SLIDE_SECONDS = 6;
// One set for both themes. The first stays first, so the server rendered
// slide is the one on screen; the rest are shuffled once the page loads.
// `aspect` is the desktop photo's own shape. team1 and tegbared have no
// people layer: nobody stands in front of their headline.
const PHOTOS = [
  { name: "team1", aspect: 3 / 2, people: false },
  { name: "couch", aspect: 16 / 9, people: true },
  { name: "team2", aspect: 3 / 2, people: true },
  { name: "tegbared", aspect: 16 / 9, people: false },
  { name: "running", aspect: 16 / 9, people: true },
  { name: "white", aspect: 16 / 9, people: true },
  { name: "day-throw", aspect: 7656 / 4480, people: true },
];
const NAMES = PHOTOS.map((photo) => photo.name);
const DIR = "/img/hero/layered/";
const DESKTOP_WIDTHS = [1280, 1920, 2560, 3840];

type Box = { w: number; h: number; dpr: number };

// Served straight from /public as CSS backgrounds, never through next/image,
// which recompresses and downsizes them. A tall hero gets the 9:16 phone crop;
// a photo always comes with the mask cut for the same crop.
function heroFiles({ name, aspect }: (typeof PHOTOS)[number], { w, h, dpr }: Box) {
  if (w / h < 0.8) {
    const need = Math.max(w, (h * 9) / 16) * dpr;
    return {
      photo: `${DIR}${name}-phone-${need <= 1080 ? 1080 : 1440}.webp`,
      mask: `${DIR}${name}-phone-people-1440.png`,
    };
  }
  const need = Math.max(w, h * aspect) * dpr;
  const width = DESKTOP_WIDTHS.find((size) => size >= need) ?? 3840;
  return {
    photo: `${DIR}${name}-${width}.webp`,
    mask: `${DIR}${name}-people-${width <= 1920 ? 1920 : 3840}.png`,
  };
}

function useHeroBox(ref: RefObject<HTMLElement | null>) {
  const [box, setBox] = useState<Box | null>(null);
  useEffect(() => {
    const measure = () => {
      const el = ref.current;
      if (!el) return;
      // The photo stage can run past the hero's box (landing.module.css).
      const stage = el.querySelector<HTMLElement>("[data-stage]") ?? el;
      const next = { w: stage.offsetWidth, h: stage.offsetHeight, dpr: Math.min(window.devicePixelRatio || 1, 3) };
      setBox((prev) => (prev && prev.w === next.w && prev.h === next.h && prev.dpr === next.dpr ? prev : next));
    };
    measure();
    window.addEventListener("resize", measure);
    window.addEventListener("orientationchange", measure);
    return () => {
      window.removeEventListener("resize", measure);
      window.removeEventListener("orientationchange", measure);
    };
  }, [ref]);
  return box;
}

/**
 * Full bleed photography, one slide every six seconds in a shuffled order,
 * with the copy centred over it and the buttons and slide dashes on the
 * floor. The headline sits between the photo and a masked copy of the same
 * photo that shows only its people, so the players stand in front of it.
 * Scrolling lifts the title away and sinks and grows the photos behind it.
 */
export function LandingHero() {
  const t = useT();
  const [order, setOrder] = useState<string[]>(NAMES);
  const [active, setActive] = useState(0);
  const [fading, setFading] = useState<string | null>(null);

  useEffect(() => {
    const rest = NAMES.slice(1);
    for (let i = rest.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [rest[i], rest[j]] = [rest[j], rest[i]];
    }
    setOrder([NAMES[0], ...rest]);
  }, []);

  // Only the current and next slides carry their photo and mask URLs, plus the
  // one fading out for the length of its crossfade. Nothing loads until the
  // hero has been measured.
  const current = order[active];
  const lastRef = useRef(current);
  useEffect(() => {
    const last = lastRef.current;
    lastRef.current = current;
    if (last === current) return;
    setFading(last);
    const timer = window.setTimeout(() => setFading(null), 1700);
    return () => window.clearTimeout(timer);
  }, [current]);
  const live = new Set([current, order[(active + 1) % order.length], fading]);

  const rootRef = useRef<HTMLElement>(null);
  const box = useHeroBox(rootRef);
  const slideStyle = (photo: (typeof PHOTOS)[number], withMask: boolean) => {
    if (!box || !live.has(photo.name)) return undefined;
    const files = heroFiles(photo, box);
    return {
      "--photo": `url(${files.photo})`,
      ...(withMask && { "--mask": `url(${files.mask})` }),
    } as CSSProperties;
  };
  const photosRef = useRef<HTMLDivElement>(null);
  const peopleRef = useRef<HTMLDivElement>(null);
  const titleRef = useRef<HTMLHeadingElement>(null);

  useEasedScroll(rootRef, (y) => {
    const photos = photosRef.current;
    const people = peopleRef.current;
    const title = titleRef.current;
    if (!photos || !people || !title) return;
    const vh = window.innerHeight;
    const p = Math.min(Math.max(y, 0) / vh, 1);
    title.style.translate = `0 ${(-p * vh * 0.16).toFixed(1)}px`;
    title.style.opacity = String(Math.max(0, 1 - p / 0.7));
    const scale = 1 + p * 0.22;
    const sink = Math.min(p * vh * 0.07, ((scale - 1) * vh) / 2);
    // The people layer moves with the photos in the same frame, or the two
    // drift apart.
    const transform = `translate3d(0, ${sink.toFixed(1)}px, 0) scale(${scale.toFixed(4)})`;
    photos.style.transform = transform;
    people.style.transform = transform;
  });

  // Restarts on every change, so a picked slide gets a full dwell.
  useEffect(() => {
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const timer = window.setInterval(() => {
      if (window.scrollY < window.innerHeight && !document.hidden) setActive((i) => (i + 1) % NAMES.length);
    }, SLIDE_SECONDS * 1000);
    return () => window.clearInterval(timer);
  }, [active]);

  // globals.css gives the sticky site header its on-dark look while a
  // [data-hero-stage] is on the page; hand it back to the theme once the hero
  // has scrolled out from under it.
  useEffect(() => {
    const hero = rootRef.current;
    if (!hero) return;
    const body = document.body;
    let observer: IntersectionObserver | null = null;
    const watch = () => {
      observer?.disconnect();
      const header = document.querySelector(".site-header");
      const headerBottom = header ? Math.round(header.getBoundingClientRect().bottom) : 96;
      observer = new IntersectionObserver(
        ([entry]) => body.toggleAttribute("data-chrome-released", !entry.isIntersecting),
        { rootMargin: `-${headerBottom}px 0px 0px 0px` },
      );
      observer.observe(hero);
    };
    watch();
    window.addEventListener("resize", watch);
    return () => {
      observer?.disconnect();
      window.removeEventListener("resize", watch);
      body.removeAttribute("data-chrome-released");
    };
  }, []);

  // On a phone the site header leaves on the way down and comes back on the
  // way up (globals.css slides it on body[data-nav-hidden]); it stays while
  // its menu is open.
  useEffect(() => {
    const body = document.body;
    const phone = window.matchMedia("(max-width: 959px)");
    let last = window.scrollY;
    let frame = 0;
    const onScroll = () => {
      if (frame) return;
      frame = requestAnimationFrame(() => {
        frame = 0;
        const y = window.scrollY;
        const dy = y - last;
        if (Math.abs(dy) < 6) return;
        last = y;
        const menuOpen = document.querySelector(".site-nav-menu-button[aria-expanded='true']");
        body.toggleAttribute("data-nav-hidden", phone.matches && dy > 0 && y > 120 && !menuOpen);
      });
    };
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => {
      cancelAnimationFrame(frame);
      window.removeEventListener("scroll", onScroll);
      body.removeAttribute("data-nav-hidden");
    };
  }, []);

  // Ken Burns on the slide that just came up and on its people copy, pinned to
  // one start time so they stay in step.
  useEffect(() => {
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const start = document.timeline.currentTime;
    const drift = [
      photosRef.current?.querySelector<HTMLElement>(`[data-slide="${current}"]`),
      peopleRef.current?.querySelector<HTMLElement>(`[data-slide="${current}"]`),
    ].map((el) => {
      const animation = el?.animate(
        [{ transform: "scale(1.14) translateX(1.5%)" }, { transform: "scale(1.02) translateX(0)" }],
        { duration: 9000, easing: "ease-out", fill: "both" },
      );
      if (animation) animation.startTime = start;
      return animation;
    });
    // The outgoing slide keeps its zoom until its crossfade is over;
    // cancelling at once snapped it back to full size mid fade.
    return () => {
      window.setTimeout(() => drift.forEach((animation) => animation?.cancel()), 1700);
    };
  }, [current]);

  return (
    <section ref={rootRef} data-hero-stage className={styles.hero}>
      {/* team1 leads and has no people layer, so only its photo is preloaded,
          picked by srcset to match heroFiles closely. */}
      <link
        rel="preload"
        as="image"
        media="(max-aspect-ratio: 4/5)"
        imageSrcSet={`${DIR}team1-phone-1080.webp 1080w, ${DIR}team1-phone-1440.webp 1440w`}
        imageSizes="(max-aspect-ratio: 9/16) 56.25vh, 100vw"
        fetchPriority="high"
      />
      <link
        rel="preload"
        as="image"
        media="not all and (max-aspect-ratio: 4/5)"
        imageSrcSet={DESKTOP_WIDTHS.map((size) => `${DIR}team1-${size}.webp ${size}w`).join(", ")}
        imageSizes="max(100vw, 150vh, 60rem)"
        fetchPriority="high"
      />
      <div aria-hidden data-stage className={styles.heroStage}>
        <div ref={photosRef} className={styles.heroPhotos}>
          {PHOTOS.map((photo) => (
            <div
              key={photo.name}
              data-slide={photo.name}
              data-on={photo.name === current ? "true" : undefined}
              className={styles.heroSlide}
              style={slideStyle(photo, false)}
            />
          ))}
        </div>
      </div>

      <div className={styles.heroCopy}>
        {/* lang="tr" uppercases i to İ (RİGHT); the sr-only twin is what a
            screen reader hears. */}
        <h1 ref={titleRef} className={styles.heroTitle}>
          <span aria-hidden lang="tr">
            <span>{t("Your next game")}</span>{" "}
            <span>{t("starts right here")}</span>
          </span>
          <span className="sr-only">{t("Your next game starts right here")}</span>
        </h1>
        <p className={styles.heroSub}>
          {t("Find a pitch, join a group, play on time. Booked fairly across Addis Ababa.")}
        </p>
      </div>

      <div aria-hidden className={styles.heroPeople}>
        <div ref={peopleRef} className={styles.heroPhotos}>
          {PHOTOS.map((photo) => (
            <div
              key={photo.name}
              data-slide={photo.name}
              data-on={photo.name === current ? "true" : undefined}
              data-mask={photo.people && box && live.has(photo.name) ? "" : undefined}
              className={cn(styles.heroSlide, styles.heroPerson)}
              style={photo.people ? slideStyle(photo, true) : undefined}
            />
          ))}
        </div>
      </div>

      <div className={styles.heroFloor}>
        <div className={styles.heroBtns}>
          <Link href="/fields" className={styles.heroPrimary}>
            {t("Browse fields")} <span aria-hidden>↗</span>
          </Link>
          <Link href="/groups" className={styles.heroGhost}>
            {t("Find an open group")} <span aria-hidden>→</span>
          </Link>
        </div>
        <div className={styles.heroDots}>
          {order.map((name, i) => (
            <button
              key={name}
              type="button"
              aria-label={t(`Slide ${i + 1}`)}
              aria-current={i === active}
              onClick={() => setActive(i)}
              className={styles.heroDot}
            />
          ))}
        </div>
      </div>
    </section>
  );
}
