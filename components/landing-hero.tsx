"use client";

import Image, { type ImageLoader } from "next/image";
import Link from "next/link";
import { useCallback, useEffect, useRef, useState } from "react";
import { Mail } from "lucide-react";
import { SocialIcon, SOCIAL_LINKS } from "@/components/social-links";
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

// Each photo has 640 and 1080 wide copies beside it (team1-640.webp), so the
// hero loads static files from the edge instead of waiting on the Worker's
// resizer.
const heroLoader: ImageLoader = ({ src, width }) => {
  if (width <= 640) return src.replace(/\.webp$/, "-640.webp");
  if (width <= 1080) return src.replace(/\.webp$/, "-1080.webp");
  return src;
};

/**
 * The landing hero: a full bleed photo slideshow that Ken Burns drifts between
 * frames, one screen tall, with the copy centred over it and the buttons and
 * social links on the floor. The band below follows in normal flow.
 */
export function LandingHero() {
  const t = useT();
  const [active, setActive] = useState(0);
  // Slides mount as they come up, the next one a full dwell early, so the
  // first paint fetches two photos instead of all six.
  const [mounted, setMounted] = useState(() => new Set([0, 1]));
  const upNext = (active + 1) % SLIDES.length;
  if (!mounted.has(active) || !mounted.has(upNext)) {
    setMounted(new Set(mounted).add(active).add(upNext));
  }
  const rootRef = useRef<HTMLDivElement>(null);
  const timerRef = useRef<number | null>(null);
  const onScreenRef = useRef(true);
  const photosRef = useRef<HTMLDivElement>(null);
  const titleRef = useRef<HTMLHeadingElement>(null);

  // Scroll parallax: the title lifts away and fades while the photography
  // sinks and grows a little behind it. Everything is scaled to the viewport
  // height, so a phone screen plays the same arc over its own height instead
  // of the desktop's pixel counts, and the zoom always covers the sink.
  useEasedScroll(rootRef, (y) => {
    const photos = photosRef.current;
    const title = titleRef.current;
    if (!photos || !title) return;
    const vh = window.innerHeight;
    const p = Math.min(y / vh, 1);
    title.style.translate = `0 ${(-p * vh * 0.16).toFixed(1)}px`;
    title.style.opacity = String(Math.max(0, 1 - p / 0.7));
    const scale = 1 + p * 0.22;
    const sink = Math.min(p * vh * 0.07, ((scale - 1) * vh) / 2);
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
                {mounted.has(index) && (
                  <Image
                    loader={heroLoader}
                    src={slide.src}
                    alt={t(slide.en, slide.am)}
                    fill
                    draggable={false}
                    priority={index === 0}
                    sizes="100vw"
                  />
                )}
              </div>
            ))}
          </div>
          <div aria-hidden className={styles.scrim} />

          <div className={styles.content}>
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
          </div>

          {/* The floor: buttons, then the social row and the slide picker. */}
          <div className={styles.floor}>
            <div className={styles.ctas}>
              <Link href="/fields" className={`km-btn ${styles.ctaSolid}`}>
                {t("Browse fields", "ሜዳዎችን ይመልከቱ")} <span aria-hidden>↗</span>
              </Link>
              <Link href="/groups" className={`km-btn ${styles.ctaOutline}`}>
                {t("Find an open group", "ክፍት ቡድን ያግኙ")} <span aria-hidden>→</span>
              </Link>
            </div>
            <ul className={styles.social} aria-label={t("Kuas Meda on social media", "ኳስ ሜዳ በማህበራዊ ሚዲያ")}>
              {SOCIAL_LINKS.map((link) => (
                <li key={link.key}>
                  <a
                    href={link.href}
                    target={link.key === "email" ? undefined : "_blank"}
                    rel={link.key === "email" ? undefined : "noopener noreferrer"}
                    aria-label={link.label}
                    title={link.label}
                    className={styles.socialLink}
                  >
                    {link.key === "email" ? <Mail className={styles.socialIcon} /> : <SocialIcon name={link.key} className={styles.socialIcon} />}
                  </a>
                </li>
              ))}
            </ul>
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
