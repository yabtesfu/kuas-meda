"use client";

// ---------------------------------------------------------------------------
// Landing "Fields": the fields by the hour card between two fanned decks of
// pitch photos. Each deck's front card opens a real field; the photos behind
// it fan in toward the card and drift as the section passes mid screen.
// ---------------------------------------------------------------------------

import Image from "next/image";
import Link from "next/link";
import { useRef } from "react";
import { ArrowRight, ArrowUpRight } from "lucide-react";
import { Button } from "@/components/ui/button";
import { DisplayTitle } from "@/components/display-title";
import { Reveal } from "@/components/reveal";
import { LANDING_FIELDS, type ShowcaseField } from "@/lib/landing-content";
import { useT } from "@/lib/i18n";
import { useEasedScroll } from "@/lib/use-eased-scroll";
import { formatBirr } from "@/lib/utils";
import styles from "./landing-fields.module.css";

/** Photos behind a front card: src, rotation (deg), x and y (%), scale, brightness. Deepest first. */
type Scatter = [string, number, number, number, number, number];

// Each deck fans inward, toward the card in the middle: the photos behind the
// left front card sit to its right and lean right, the ones behind the right
// front card sit to its left and lean left, each against its front card's tilt.
const SCATTER_LEFT: Scatter[] = [
  ["/field-photos/cmc-football-pitch/3.webp", 30, 46, -30, 0.7, 0.5],
  ["/field-photos/friends-football-arena/3.webp", 24, 44, 30, 0.72, 0.55],
  ["/field-photos/cmc-football-pitch/4.webp", 18, 34, -14, 0.78, 0.62],
  ["/field-photos/japan-bole-football-court/2.webp", 12, 28, 16, 0.84, 0.7],
  ["/field-photos/cmc-football-pitch/2.webp", 7, 16, -4, 0.92, 0.8],
];
const SCATTER_RIGHT: Scatter[] = [
  ["/field-photos/friends-football-arena/4.webp", -30, -46, -30, 0.7, 0.5],
  ["/field-photos/japan-bole-football-court/1.webp", -24, -44, 30, 0.72, 0.55],
  ["/field-photos/friends-football-arena/2.webp", -18, -34, -14, 0.78, 0.62],
  ["/field-photos/cmc-football-pitch/1.webp", -12, -28, 16, 0.84, 0.7],
  ["/field-photos/friends-football-arena/3.webp", -7, -16, -4, 0.92, 0.8],
];

export function LandingFields() {
  const t = useT();
  const stageRef = useRef<HTMLDivElement>(null);
  const leftRef = useRef<HTMLDivElement>(null);
  const rightRef = useRef<HTMLDivElement>(null);
  const [board, left, right] = LANDING_FIELDS;
  const subCities = Array.from(new Set(LANDING_FIELDS.map((field) => field.sub_city))).join(" · ");

  // -1 while the stage is below the middle of the screen, 1 once above it.
  useEasedScroll(stageRef, (y) => {
    const stage = stageRef.current;
    if (!stage || !leftRef.current || !rightRef.current) return;
    const rect = stage.getBoundingClientRect();
    const vh = window.innerHeight;
    const center = rect.top + window.scrollY + rect.height / 2;
    const p = Math.max(-1, Math.min(1, (center - y - vh / 2) / vh));
    leftRef.current.style.transform = `translate3d(${(-p * 16).toFixed(1)}px, ${(p * 44).toFixed(1)}px, 0) rotate(${(p * 2.5).toFixed(2)}deg)`;
    rightRef.current.style.transform = `translate3d(${(p * 16).toFixed(1)}px, ${(p * 44).toFixed(1)}px, 0) rotate(${(-p * 2.5).toFixed(2)}deg)`;
  });

  const front = (field: ShowcaseField, className: string) => (
    <Link href={`/fields/${field.id}`} aria-label={field.name} className={`${styles.front} ${className}`}>
      <Image
        src={field.image_url ?? "/field-photos/cmc-football-pitch/card.webp"}
        alt=""
        fill
        sizes="(max-width: 900px) 42vw, 18rem"
        className={styles.cover}
      />
      <span aria-hidden className={styles.frontScrim} />
      <span className={styles.available}>
        <span aria-hidden className={styles.dot} />
        {t("Available", "ክፍት")}
      </span>
      <span className={styles.frontName}>
        {field.name}
        <ArrowUpRight aria-hidden className={styles.icon16} />
      </span>
    </Link>
  );

  const scatter = (items: Scatter[]) =>
    items.map(([src, rotate, x, y, scale, brightness]) => (
      <Image
        key={src + rotate}
        src={src}
        alt=""
        aria-hidden
        fill
        sizes="14rem"
        className={styles.scatter}
        style={{
          transform: `translate(${x}%, ${y}%) rotate(${rotate}deg) scale(${scale})`,
          filter: `saturate(0.6) brightness(${brightness})`,
        }}
      />
    ));

  return (
    <section className={`kx-section kx-landing-surface ${styles.section}`}>
      <div className="container">
        <Reveal className="mx-auto max-w-2xl text-center">
          <DisplayTitle text={t("Fields", "ሜዳዎች")} />
        </Reveal>

        <div ref={stageRef} className={styles.stage}>
          <Reveal className={`${styles.slot} ${styles.slotLeft}`}>
            <div ref={leftRef} className={styles.fan}>
              {scatter(SCATTER_LEFT)}
              {left && front(left, styles.frontLeft)}
            </div>
          </Reveal>

          <Reveal className={styles.boardSlot} delay={100}>
            <div className={`dark ${styles.board}`}>
              <h3 className={styles.boardTitle}>{t("Fields by the hour", "ሜዳዎች በሰዓት")}</h3>
              {board && (
                <div className={styles.boardPhoto}>
                  <Image
                    src={board.image_url ?? "/field-photos/cmc-football-pitch/card.webp"}
                    alt={board.name}
                    fill
                    sizes="(max-width: 900px) 92vw, 23rem"
                    className={styles.boardImg}
                  />
                  <span aria-hidden className={styles.boardLabel}>
                    {board.name}
                  </span>
                </div>
              )}
              <div className={styles.rows}>
                {LANDING_FIELDS.map((field) => (
                  <div key={field.id} className={styles.row}>
                    <span className={styles.rowName}>
                      <span
                        aria-hidden
                        className={field.status === "available" ? styles.dot : styles.dotBusy}
                      />
                      <span className={styles.ellipsis}>{field.name}</span>
                    </span>
                    <span className={styles.price}>{formatBirr(field.price_per_hour)}</span>
                  </div>
                ))}
                <div className={styles.rowsFoot}>
                  <span>{subCities}</span>
                  <span>{t("More fields listed weekly", "በየሳምንቱ አዳዲስ ሜዳዎች ይጨመራሉ")}</span>
                </div>
              </div>
              <Link href="/support" className={styles.note}>
                {t("How does booking work?", "ማስያዝ እንዴት ይሰራል?")}
              </Link>
              <Button asChild className={styles.boardCta}>
                <Link href="/fields">
                  {t("Find More Fields", "ተጨማሪ ሜዳዎች")}
                  <ArrowRight className="h-4 w-4" />
                </Link>
              </Button>
            </div>
          </Reveal>

          <Reveal className={`${styles.slot} ${styles.slotRight}`} delay={200}>
            <div ref={rightRef} className={styles.fan}>
              {scatter(SCATTER_RIGHT)}
              {right && front(right, styles.frontRight)}
            </div>
          </Reveal>
        </div>
      </div>
    </section>
  );
}
