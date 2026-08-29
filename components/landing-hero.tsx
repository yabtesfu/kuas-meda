"use client";

import Image from "next/image";
import Link from "next/link";
import { useCallback, useEffect, useRef, useState } from "react";
import { LANDING_STATS } from "@/lib/landing-content";
import { PHONE_ORIGIN_ID } from "@/components/way-and-problem";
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
 * frames, with the copy, stats and scroll cue scrubbed away as you scroll. The
 * stage sticks for the first screen, so the band below arrives once the hero
 * has faded out.
 */
export function LandingHero() {
  const t = useT();
  const [active, setActive] = useState(0);
  const rootRef = useRef<HTMLDivElement>(null);
  const stageRef = useRef<HTMLDivElement>(null);
  const darkRef = useRef<HTMLDivElement>(null);
  const cueRef = useRef<HTMLSpanElement>(null);
  const timerRef = useRef<number | null>(null);
  // True once the hero has been scrubbed away; the slideshow holds its frame
  // so nothing blinks behind (or after) the handoff to the next section.
  const pausedRef = useRef(false);

  const stats = LANDING_STATS;

  // Auto-advance. Restarted on every manual pick so a tap gives a full dwell.
  const schedule = useCallback(() => {
    if (timerRef.current !== null) window.clearInterval(timerRef.current);
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    timerRef.current = window.setInterval(() => {
      if (pausedRef.current) return;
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
  // the page and this attribute is not. Releasing it hands the chrome back to
  // the theme, and the moment to do that is while the stage is whiting out
  // underneath: by then the surface is pale enough for dark nav ink to read,
  // and the theme's own scrim has nothing left to show up against.
  //
  // Deliberately its own listener rather than a branch of the rAF loop below:
  // that loop is gated on prefers-reduced-motion, and legible chrome is not a
  // motion preference. With reduced motion nothing whitens, so the release
  // waits for the stage itself to leave instead.
  useEffect(() => {
    const body = document.body;
    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    let released: boolean | null = null;

    const sync = () => {
      let next: boolean;
      if (reduced) {
        // No whiteout plays under reduced motion, so a scroll fraction would
        // swap the chrome while the photo is still beneath it. Geometry is the
        // honest test there: release only once the hero has scrolled out from
        // under the header.
        const hero = rootRef.current?.firstElementChild;
        const header = document.querySelector(".site-header");
        const headerBottom = header ? header.getBoundingClientRect().bottom : 96;
        next = hero ? hero.getBoundingClientRect().bottom <= headerBottom : true;
      } else {
        const y = window.scrollY || document.documentElement.scrollTop;
        // The same scrub span the loop below uses, so the two stay in step.
        const p = Math.min(1, Math.max(0, y / (window.innerHeight * 0.5)));
        // 0.66 lands the swap at roughly a 78% whiteout, where it cannot be
        // seen.
        next = p >= 0.66;
      }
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

  // Scroll scrub: the copy lifts and fades, the photo darkens, the stage eases
  // back. One rAF loop drives all of it, in both directions.
  useEffect(() => {
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const root = rootRef.current;
    if (!root) return;
    const awayEls = Array.from(root.querySelectorAll<HTMLElement>("[data-hero-away]"));
    let raf = 0;
    let lastE = -1;
    let hidden = false;

    // Symmetric slow-in slow-out: the fade takes its time at both ends and
    // plays identically scrolling down and back up.
    const easeInOut = (x: number) =>
      x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2;

    const tick = () => {
      const y = window.scrollY || document.documentElement.scrollTop;
      // The scrub spans the full sticky overlap (150vh - 100vh), so the
      // crossfade lasts the whole handoff instead of finishing early.
      const p = Math.min(1, Math.max(0, y / (window.innerHeight * 0.5)));
      const e = easeInOut(p);

      // Skip the style writes while nothing changed (idle, or fully handed
      // off): the compositor then has zero per-frame work from the hero.
      if (Math.abs(e - lastE) > 0.0004) {
        lastE = e;

        for (const el of awayEls) {
          el.style.opacity = `${1 - e}`;
          el.style.transform = `translate3d(0, ${-64 * e}px, 0)`;
        }
        // The photo lingers a beat behind the copy, then fades out fully:
        // the band's soft top edge crossfades over this in both themes.
        const d = easeInOut(Math.min(1, Math.max(0, (p - 0.1) / 0.9)));
        if (darkRef.current) darkRef.current.style.opacity = `${d}`;
        if (stageRef.current) {
          stageRef.current.style.transform = `scale(${1 - e * 0.018})`;
          // Freeze the slideshow only once the photo is essentially gone, so
          // crossing back up never resumes it mid-view with a jolt.
          const paused = p > 0.85;
          if (paused !== pausedRef.current) {
            pausedRef.current = paused;
            stageRef.current.classList.toggle(styles.stagePaused, paused);
          }
          // Fully handed off: drop the full-screen photo layers entirely.
          // Carrying them under the band is what made scrolling back feel
          // heavy; re-showing them is one class toggle on the way up.
          const shouldHide = p >= 0.999;
          if (shouldHide !== hidden) {
            hidden = shouldHide;
            stageRef.current.classList.toggle(styles.stageHidden, shouldHide);
          }
        }
      }
      if (cueRef.current && e < 0.98) {
        cueRef.current.style.transform = `translateY(${Math.sin(Date.now() / 400) * 3}px)`;
      }
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, []);

  const pick = (index: number) => {
    setActive(index);
    schedule();
  };

  return (
    <div ref={rootRef}>
      <section data-hero-stage className={styles.hero} aria-label={t("Kuas Meda", "ኳስ ሜዳ")}>
        <div ref={stageRef} className={styles.stage}>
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
          <div aria-hidden ref={darkRef} className={styles.dark} />
          {/* Where the app phone sits on load. Only an anchor; the phone
           * itself is rendered (and flown from here) by <WayAndProblem />. */}
          <div aria-hidden id={PHONE_ORIGIN_ID} className={styles.phoneOrigin} />

          <div className={styles.content}>
            <div className={styles.copy} data-hero-away>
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
                <Link href="/fields" className={`${styles.btn} ${styles.btnPrimary} kx-btn-glow kx-btn-wise`}>
                  {t("Browse fields", "ሜዳዎችን ይመልከቱ")} <span aria-hidden>↗</span>
                </Link>
                <Link href="/groups" className={`${styles.btn} ${styles.btnGhost} kx-btn-wise`}>
                  {t("Find an open group", "ክፍት ቡድን ያግኙ")} <span aria-hidden>→</span>
                </Link>
              </div>
            </div>
          </div>

          <div className={styles.bottom} data-hero-away>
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
              <span ref={cueRef} aria-hidden className={styles.cueArrow}>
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
