"use client";

import Image from "next/image";
import Link from "next/link";
import { type CSSProperties, useEffect, useRef, useState } from "react";
import { ArrowRight, CalendarDays, Clock, MapPin, ShieldCheck, Star, Users, type LucideIcon } from "lucide-react";
import type { LandingField } from "@/lib/landing-content";
import { useT } from "@/lib/i18n";
import { useEasedScroll } from "@/lib/use-eased-scroll";
import { cn } from "@/lib/utils";
import styles from "./landing.module.css";

// Badge hues come from the /fields filter pills (Location rose, Date sky, Time
// of day amber, Rating gold; blue and teal for joining and fair booking), as
// "r, g, b". Deep swaps the pastel face for a dark one, so the row alternates
// while each kind keeps its colour.
const ROSE = "225, 29, 72";
const BLUE = "59, 130, 246";
const AMBER = "245, 158, 11";
const SKY = "14, 165, 233";
const TEAL = "13, 148, 136";
const GOLD = "202, 138, 4";

const BADGES: [LucideIcon, string, boolean, string, string][] = [
  [MapPin, ROSE, false, "/fields?filter=area", "Filter fields by sub city"],
  [Users, BLUE, true, "/login", "Join Kuas Meda"],
  [Clock, AMBER, false, "/fields?filter=day", "Pick a time"],
  [CalendarDays, SKY, true, "/fields?filter=day", "Pick a day"],
  [ShieldCheck, TEAL, false, "/about#how-it-works", "How fair booking works"],
  [Star, GOLD, true, "/fields?filter=rating", "Filter fields by rating"],
  [MapPin, ROSE, true, "/fields?filter=area", "Filter fields by sub city"],
  [Users, BLUE, false, "/login", "Join Kuas Meda"],
  [Clock, AMBER, true, "/fields?filter=day", "Pick a time"],
  [CalendarDays, SKY, false, "/fields?filter=day", "Pick a day"],
  [ShieldCheck, TEAL, true, "/about#how-it-works", "How fair booking works"],
  [Star, GOLD, false, "/fields?filter=rating", "Filter fields by rating"],
];

/**
 * A row of field photos and badges that slides in under a green pill as you
 * scroll, each one rolling as it goes, then the Ready banner that runs into
 * the footer. Every photo opens its field and every badge its filter.
 */
export function LandingReady({ fields }: { fields: LandingField[] }) {
  const t = useT();
  const stripRef = useRef<HTMLDivElement>(null);
  const pillRef = useRef<HTMLAnchorElement>(null);
  const trackRef = useRef<HTMLDivElement>(null);
  const bannerRef = useRef<HTMLDivElement>(null);
  const [seen, setSeen] = useState(false);

  // p runs from 0 as the strip comes up from the bottom of the screen to 1
  // as it leaves the top, read from the eased scroll so the row glides. The
  // pill only moves (its square end sits off screen), and the track never
  // runs faster than 0.9 of the scroll.
  useEasedScroll(
    stripRef,
    (y) => {
      const strip = stripRef.current;
      const pill = pillRef.current;
      const track = trackRef.current;
      if (!strip || !pill || !track) return;
      // Every read comes before the writes, so the frame never forces layout.
      const vw = window.innerWidth;
      const vh = window.innerHeight;
      const rect = strip.getBoundingClientRect();
      const pillWidth = pill.offsetWidth;
      const trackWidth = track.scrollWidth;
      const dotWidth = (track.firstElementChild as HTMLElement | null)?.offsetWidth ?? 0;
      const top = rect.top + window.scrollY - y;
      const range = vh + rect.height;
      const p = Math.max(0, Math.min(1, (vh - top) / range));
      const shown = vw * (0.16 + p * 0.18);
      const start = vw * 0.22;
      const travel = Math.min(trackWidth - vw * 0.96 + start, range * 0.9);
      const x = start - travel * p;
      // Rolling: a turn for every circumference travelled.
      const turn = dotWidth ? ((x - start) / (Math.PI * dotWidth)) * 360 : 0;
      pill.style.transform = `translate3d(${(shown - pillWidth).toFixed(1)}px, 0, 0)`;
      track.style.transform = `translate3d(${x.toFixed(1)}px, 0, 0)`;
      track.style.setProperty("--roll", `${turn.toFixed(1)}deg`);
    },
    0.08,
  );

  const photos = Array.from({ length: BADGES.length }, (_, i) => fields[i % fields.length]);

  useEffect(() => {
    const banner = bannerRef.current;
    if (!banner) return;
    const io = new IntersectionObserver(
      ([entry]) => {
        if (!entry.isIntersecting) return;
        setSeen(true);
        io.disconnect();
      },
      { threshold: 0.25 },
    );
    io.observe(banner);
    return () => io.disconnect();
  }, []);

  return (
    <section className={styles.ready}>
      <div ref={stripRef} className={styles.strip}>
        <Link ref={pillRef} href="/fields" aria-label={t("Browse fields")} className={styles.stripPill}>
          <span>
            <ArrowRight aria-hidden />
          </span>
        </Link>
        <div ref={trackRef} className={styles.track}>
          {photos.map((field, i) => {
            const [Icon, hue, deep, href, label] = BADGES[i];
            return [
              <Link key={`field-${i}`} href={`/fields/${field.id}`} aria-label={field.name} className={styles.dot}>
                <Image src={field.image_url} alt="" fill sizes="7rem" className={styles.cover} />
              </Link>,
              <Link key={`badge-${i}`} href={href} aria-label={t(label)} className={cn(styles.dot, styles.badge, deep && styles.badgeDeep)} style={{ "--hue": hue } as CSSProperties}>
                <Icon aria-hidden />
              </Link>,
            ];
          })}
        </div>
      </div>

      <div ref={bannerRef} className={cn(styles.banner, seen && styles.bannerIn)}>
        <Image src="/landing/ready-cleats.webp" alt="" fill sizes="100vw" quality={90} className={cn(styles.cover, styles.bannerPhoto)} />
        <span aria-hidden className={styles.bannerShade} />
        <h2 className={cn(styles.display, styles.bannerTitle)}>
          <span className={styles.word}>{t("Ready to play")}</span>{" "}
          <span className={cn(styles.word, styles.bannerAccent)} style={{ "--i": 1 } as CSSProperties}>{t("more football?")}</span>
        </h2>
        <p className={cn(styles.word, styles.bannerText)} style={{ "--i": 2 } as CSSProperties}>
          {t("Join Kuas Meda, browse fields around Addis Ababa, and find your next game today.")}
        </p>
        <div className={styles.word} style={{ "--i": 3 } as CSSProperties}>
          <Link href="/signup" className={styles.readyBtn}>
            {t("Get started")} <span aria-hidden>→</span>
          </Link>
        </div>
      </div>
    </section>
  );
}
