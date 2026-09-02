"use client";

import Image from "next/image";
import Link from "next/link";
import { useCallback, useEffect, useRef, useState } from "react";
import { LANDING_STATS } from "@/lib/landing-content";
import { useT } from "@/lib/i18n";
import styles from "./landing-hero.module.css";

const SLIDE_SECONDS = 6;

const SLIDES = [
  { src: "/Images/team1.jpg", en: "Night training session", am: "የሌሊት ልምምድ" },
  { src: "/Images/white.png", en: "Match on an overcast day", am: "በደመናማ ቀን ጨዋታ" },
  { src: "/Images/tegbared.png", en: "Team circle at night", am: "በሌሊት የቡድን ክብ" },
  { src: "/Images/team2.png", en: "Squad warming up", am: "ቡድኑ እያሟሟቀ" },
  { src: "/Images/friendship.png", en: "Caged pitch at golden hour", am: "በወርቃማው ሰዓት የታጠረ ሜዳ" },
  { src: "/Images/couch.png", en: "Coach talk on the pitch", am: "በሜዳ ላይ የአሰልጣኝ ንግግር" },
];

/**
 * The landing hero: a full-bleed photo slideshow that Ken-Burns-drifts between
 * frames, one screen tall, with the copy, stats and scroll cue over it. The
 * band below follows in normal flow.
 */
export function LandingHero() {
  const t = useT();
  const [active, setActive] = useState(0);
  const rootRef = useRef<HTMLDivElement>(null);
  const timerRef = useRef<number | null>(null);

  const stats = LANDING_STATS;

  // Auto-advance. Restarted on every manual pick so a tap gives a full dwell.
  const schedule = useCallback(() => {
    if (timerRef.current !== null) window.clearInterval(timerRef.current);
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    timerRef.current = window.setInterval(() => {
      setActive((index) => (index + 1) % SLIDES.length);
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
    let released: boolean | null = null;

    const sync = () => {
      const hero = rootRef.current?.firstElementChild;
      const header = document.querySelector(".site-header");
      const headerBottom = header ? header.getBoundingClientRect().bottom : 96;
      const next = hero ? hero.getBoundingClientRect().bottom <= headerBottom : true;
      if (next !== released) {
        released = next;
        body.toggleAttribute("data-chrome-released", next);
      }
    };

    sync();
    window.addEventListener("scroll", sync, { passive: true });
    window.addEventListener("resize", sync);
    return () => {
      window.removeEventListener("scroll", sync);
      window.removeEventListener("resize", sync);
      // Leaving the landing page takes the hero with it, so the attribute has to
      // go too, or the next route keeps chrome that is waiting on a stage.
      body.removeAttribute("data-chrome-released");
    };
  }, []);

  const pick = (index: number) => {
    setActive(index);
    schedule();
  };

  return (
    <div ref={rootRef}>
      <section data-hero-stage className={styles.hero} aria-label={t("Kuas Meda", "ኳስ ሜዳ")}>
        <div className={styles.stage}>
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
          <div aria-hidden className={styles.tint} />
          <div aria-hidden className={styles.scrim} />

          <div className={styles.content}>
            <div className={styles.copy}>
              <span className={styles.badge}>
                <span aria-hidden className={styles.badgeDot} />
                {t("LIVE IN ADDIS ABABA", "አሁን በአዲስ አበባ")}
              </span>
              <h1 className={styles.title}>
                {t("Your next game", "ቀጣዩ ጨዋታዎ")}
                <br />
                <span className={styles.titleAccent}>
                  {t("starts right here", "ከዚህ ይጀምራል")}
                </span>
              </h1>
              <p className={styles.lead}>
                {t(
                  "From finding an open pitch to meeting your team, Kuas Meda keeps every step simple, fair, and ready when you are.",
                  "ክፍት ሜዳ ከማግኘት እስከ ቡድንዎን ማግኘት ድረስ፣ Kuas Meda እያንዳንዱን ደረጃ ቀላል፣ ፍትሃዊ እና ዝግጁ ያደርገዋል።",
                )}
              </p>
              <div className={styles.ctas}>
                <Link href="/fields" className="km-btn km-btn-primary">
                  {t("Browse fields", "ሜዳዎችን ይመልከቱ")} <span aria-hidden>↗</span>
                </Link>
                <Link href="/groups" className="km-btn km-btn-link">
                  {t("Find an open group", "ክፍት ቡድን ያግኙ")} <span aria-hidden>→</span>
                </Link>
              </div>
            </div>
          </div>

          <div className={styles.bottom}>
            <dl className={styles.stats}>
              {[
                { label: t("Fields", "ሜዳዎች"), value: `${stats.fields}+` },
                { label: t("Open groups", "ክፍት ቡድኖች"), value: `${stats.openGroups}` },
                { label: t("Sub-cities", "ክፍለ ከተሞች"), value: "6" },
              ].map((stat) => (
                <div key={stat.label}>
                  <dt className={styles.statValue}>{stat.value}</dt>
                  <dd className={styles.statLabel}>{stat.label}</dd>
                </div>
              ))}
            </dl>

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

            <div className={styles.cue}>
              <span aria-hidden className={styles.cueArrow}>
                ↓
              </span>
              {t("SCROLL", "ወደታች")}
            </div>
          </div>
        </div>
      </section>

    </div>
  );
}
