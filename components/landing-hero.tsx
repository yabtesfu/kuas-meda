"use client";

import Image from "next/image";
import Link from "next/link";
import { useCallback, useEffect, useRef, useState } from "react";
import { LANDING_FIELDS } from "@/lib/landing-content";
import { useT } from "@/lib/i18n";
import { useEasedScroll } from "@/lib/use-eased-scroll";
import styles from "./landing-hero.module.css";

const SLIDE_SECONDS = 6;

// The photos carry the house wash in their pixels: saturate(0.72)
// brightness(0.8) contrast(1.08) plus a #1c7a44 soft light layer at 0.5, baked
// from the originals in public/Images. It stays out of CSS because a live
// filter and blend redraw the whole screen on every frame of the drift.
const SLIDES = [
  { src: "/Images/hero/team1.webp", en: "Night training session", am: "የሌሊት ልምምድ" },
  { src: "/Images/hero/white.webp", en: "Match on an overcast day", am: "በደመናማ ቀን ጨዋታ" },
  { src: "/Images/hero/tegbared.webp", en: "Team circle at night", am: "በሌሊት የቡድን ክብ" },
  { src: "/Images/hero/team2.webp", en: "Squad warming up", am: "ቡድኑ እያሟሟቀ" },
  { src: "/Images/hero/friendship.webp", en: "Caged pitch at golden hour", am: "በወርቃማው ሰዓት የታጠረ ሜዳ" },
  { src: "/Images/hero/couch.webp", en: "Coach talk on the pitch", am: "በሜዳ ላይ የአሰልጣኝ ንግግር" },
];

/**
 * The landing hero: a framed photo slideshow that Ken Burns drifts between
 * frames, one screen tall, with the copy centred over it. The band below
 * follows in normal flow.
 */
export function LandingHero() {
  const t = useT();
  const [active, setActive] = useState(0);
  const rootRef = useRef<HTMLDivElement>(null);
  const timerRef = useRef<number | null>(null);
  const onScreenRef = useRef(true);
  const photosRef = useRef<HTMLDivElement>(null);
  const badgeRef = useRef<HTMLSpanElement>(null);
  const titleRef = useRef<HTMLHeadingElement>(null);

  // Scroll parallax: the title lifts away and fades, the badge drifts up, and
  // the photography sinks and grows a little behind them. The zoom
  // always covers the sink, so the stage never shows an edge.
  useEasedScroll(rootRef, (y) => {
    const photos = photosRef.current;
    const badge = badgeRef.current;
    const title = titleRef.current;
    if (!photos || !badge || !title) return;
    const hy = Math.min(y, 1200);
    title.style.translate = `0 ${(-hy * 0.18).toFixed(1)}px`;
    title.style.opacity = String(Math.max(0, 1 - hy / 620));
    badge.style.translate = `0 ${(-hy * 0.1).toFixed(1)}px`;
    const scale = 1 + Math.min(hy, 900) / 3600;
    const sink = Math.min(hy * 0.08, ((scale - 1) * window.innerHeight) / 2);
    photos.style.transform = `translate3d(0, ${sink.toFixed(1)}px, 0) scale(${scale.toFixed(4)})`;
  });

  // Auto-advance while the stage is on screen. Restarted on every manual pick
  // so a tap gives a full dwell.
  const schedule = useCallback(() => {
    if (timerRef.current !== null) window.clearInterval(timerRef.current);
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    timerRef.current = window.setInterval(() => {
      if (onScreenRef.current) setActive((index) => (index + 1) % SLIDES.length);
    }, SLIDE_SECONDS * 1000);
  }, []);

  useEffect(() => {
    schedule();
    return () => {
      if (timerRef.current !== null) window.clearInterval(timerRef.current);
    };
  }, [schedule]);

  // The sticky chrome sits on this stage's photography, so globals.css gives it
  // the on-dark treatment in both themes for as long as [data-hero-stage] is on
  // the page and this attribute is not. Release it once the hero has scrolled
  // out from under the header and the chrome sits on the theme's own surface.
  useEffect(() => {
    const body = document.body;
    const hero = rootRef.current?.firstElementChild;
    if (!hero) return;
    let observer: IntersectionObserver | null = null;

    // The observer's top edge sits at the header's bottom, so it reports the
    // moment the stage has fully passed under the header.
    const watch = () => {
      observer?.disconnect();
      const header = document.querySelector(".site-header");
      const headerBottom = header ? Math.round(header.getBoundingClientRect().bottom) : 96;
      observer = new IntersectionObserver(
        ([entry]) => {
          onScreenRef.current = entry.isIntersecting;
          body.toggleAttribute("data-chrome-released", !entry.isIntersecting);
        },
        { rootMargin: `-${headerBottom}px 0px 0px 0px` },
      );
      observer.observe(hero);
    };

    watch();
    window.addEventListener("resize", watch);
    return () => {
      observer?.disconnect();
      window.removeEventListener("resize", watch);
      // Leaving the landing page takes the hero with it, so the attribute has to
      // go too, or the next route keeps chrome that is waiting on a stage.
      body.removeAttribute("data-chrome-released");
    };
  }, []);

  const fieldCount = LANDING_FIELDS.length;
  const subCityCount = new Set(LANDING_FIELDS.map((field) => field.sub_city)).size;

  const pick = (index: number) => {
    setActive(index);
    schedule();
  };

  return (
    <div ref={rootRef}>
      <section data-hero-stage className={styles.hero} aria-label={t("Kuas Meda", "ኳስ ሜዳ")}>
        <div className={styles.stage}>
          <div ref={photosRef} className={styles.photos}>
            {SLIDES.map((slide, index) => (
              <div
                key={slide.src}
                className={`${styles.slide} ${index === active ? styles.kenburns : ""}`}
                style={{ opacity: index === active ? 1 : 0 }}
                aria-hidden={index !== active}
              >
                <Image
                  src={slide.src}
                  alt={t(slide.en, slide.am)}
                  fill
                  priority={index === 0}
                  sizes="100vw"
                  quality={82}
                />
              </div>
            ))}
          </div>
          <div aria-hidden className={styles.scrim} />

          <div className={styles.content}>
            <span ref={badgeRef} className={styles.badge}>
              <span aria-hidden className={styles.badgeDot} />
              {t("LIVE IN ADDIS ABABA", "አሁን በአዲስ አበባ")}
            </span>
            {/* lang="tr" uppercases i to İ (RİGHT); the sr-only twin is what a
                screen reader hears. */}
            <h1 ref={titleRef} className={styles.title}>
              <span aria-hidden lang="tr">
                <span className={styles.titleTop}>{t("Your next game", "ቀጣዩ ጨዋታዎ")}</span>
                <span className={styles.titleAccent}>{t("starts right here", "ከዚህ ይጀምራል")}</span>
              </span>
              <span className="sr-only">
                {t("Your next game starts right here", "ቀጣዩ ጨዋታዎ ከዚህ ይጀምራል")}
              </span>
            </h1>
            <p className={styles.lead}>
              {t(
                "Find a pitch, join a group, play on time. Booked fairly across Addis Ababa.",
                "ሜዳ ያግኙ፣ ቡድን ይቀላቀሉ፣ በሰዓቱ ይጫወቱ። በመላው አዲስ አበባ በፍትሃዊነት ይያዛል።",
              )}
            </p>
            <div className={styles.ctas}>
              <Link href="/fields" className={`km-btn ${styles.ctaSolid}`}>
                {t("Browse fields", "ሜዳዎችን ይመልከቱ")} <span aria-hidden>↗</span>
              </Link>
              <Link href="/groups" className={`km-btn ${styles.ctaOutline}`}>
                {t("Find an open group", "ክፍት ቡድን ያግኙ")} <span aria-hidden>→</span>
              </Link>
            </div>
            <p className={styles.stats}>
              {t(
                `${fieldCount} fields · ${subCityCount} sub cities · 2 languages`,
                `${fieldCount} ሜዳዎች · ${subCityCount} ክፍለ ከተሞች · 2 ቋንቋዎች`,
              )}
            </p>
          </div>

          <div className={styles.bottom}>
            <div className={styles.dots}>
              {SLIDES.map((slide, index) => (
                <button
                  key={slide.src}
                  type="button"
                  onClick={() => pick(index)}
                  aria-label={t(`Slide ${index + 1}`, `ምስል ${index + 1}`)}
                  aria-current={index === active}
                  className={`${styles.dot} ${index === active ? styles.dotActive : ""}`}
                />
              ))}
            </div>
          </div>
        </div>
      </section>

    </div>
  );
}
