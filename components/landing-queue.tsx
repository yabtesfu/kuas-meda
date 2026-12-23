"use client";

import Image from "next/image";
import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { LandPlot, LayoutGrid, Moon, Sun, Sunrise } from "lucide-react";
import { SelectMenu } from "@/components/ui/select-menu";
import type { LandingField, LandingSlot } from "@/lib/landing-content";
import { useT } from "@/lib/i18n";
import { useEasedScroll } from "@/lib/use-eased-scroll";
import { cn, formatBirr, takesSize } from "@/lib/utils";
import styles from "./landing.module.css";
import { riseWithScroll, screenSpot } from "./landing-motion";

const weekday = (s: LandingSlot) => s.weekday >= 1 && s.weekday <= 5;
// Each hint states the window its `fits` test checks.
const WINDOWS = {
  evening: { label: "Weekday evening", hint: "Monday to Friday, from 17:00", icon: Moon, hue: "59, 130, 246", fits: (s: LandingSlot) => weekday(s) && s.start >= "17:00" },
  weekend: { label: "Weekend morning", hint: "Saturday and Sunday, before 12:00", icon: Sunrise, hue: "217, 119, 6", fits: (s: LandingSlot) => !weekday(s) && s.start < "12:00" },
  midday: { label: "Weekday midday", hint: "Monday to Friday, 11:00 to 15:00", icon: Sun, hue: "14, 165, 233", fits: (s: LandingSlot) => weekday(s) && s.start >= "11:00" && s.start < "15:00" },
};
type When = keyof typeof WINDOWS;

/**
 * Every field lined up by what each player pays for the group size, pitch and
 * time picked, cheapest first, with its next open hour in that window.
 */
export function LandingQueue({ fields }: { fields: LandingField[] }) {
  const t = useT();
  const sectionRef = useRef<HTMLElement>(null);
  const headRef = useRef<HTMLDivElement>(null);
  const bodyRef = useRef<HTMLDivElement>(null);
  const cardRef = useRef<HTMLDivElement>(null);
  const [players, setPlayers] = useState(10);
  const [size, setSize] = useState("any");
  const [when, setWhen] = useState<When>("evening");
  const [shown, setShown] = useState(false);

  useEffect(() => {
    const card = cardRef.current;
    if (!card) return;
    const io = new IntersectionObserver(
      ([entry]) => {
        if (!entry.isIntersecting) return;
        setShown(true);
        io.disconnect();
      },
      { threshold: 0.25 },
    );
    io.observe(card);
    return () => io.disconnect();
  }, []);

  // The title and the comparison card are one piece: they rise together,
  // timed by the title, and only a short way so the title stays close to the
  // cards above it.
  useEasedScroll(sectionRef, () => {
    const head = headRef.current;
    const body = bodyRef.current;
    if (!head || !body) return;
    riseWithScroll(body, screenSpot(head), 0, 0, 36);
  });

  const sizes = [...new Set(fields.map((f) => f.field_type))].sort((a, b) => parseInt(a) - parseInt(b));
  const rows = fields
    .filter((f) => size === "any" || takesSize(f, size))
    .map((f) => ({ f, each: Math.ceil(f.price_per_hour / players), slot: f.slots.find(WINDOWS[when].fits) }))
    .sort((a, b) => a.each - b.each)
    .slice(0, 6);
  const cheapest = rows[0]?.each ?? 1;

  const openText = (slot?: LandingSlot) => {
    if (!slot) return null;
    const day = slot.day === "Today" || slot.day === "Tomorrow" ? t(slot.day).toLowerCase() : t(slot.day);
    return `${t("open")} ${day} ${slot.start}`;
  };

  return (
    <section ref={sectionRef} id="fields" className={styles.queue}>
      <div className={styles.queuePanel}>
        <div aria-hidden className={styles.queueStage}>
          <span className={styles.queueStripes} />
          <span className={cn(styles.flow, styles.queueGlowA)} />
          <span className={cn(styles.flow, styles.queueGlowB)} />
          <span className={styles.queuePitch}>
            <span />
            <span />
            <span />
            <span />
          </span>
          <span className={styles.queueBall} />
        </div>
        <div ref={bodyRef} className={styles.queueBody}>
          <div ref={headRef} className={styles.queueHead}>
            <h2 className={cn(styles.display, styles.queueTitle)}>
              <span>{t("No more first come,")}</span>
              <span>{t("first shout")}</span>
            </h2>
            <p className={styles.queueLede}>
              {t("Pick your group, pitch and time. Every open field lines up by what each player pays.")}
            </p>
            <Link href="/fields" className={cn(styles.deepBtn, styles.queueBtn)}>
              {t("Book a slot")} <span aria-hidden>↗</span>
            </Link>
          </div>

          <div ref={cardRef} className={styles.compare}>
            <div className={styles.controls}>
              <div className={styles.control}>
                <span className={styles.label}>{t("Players")}</span>
                <div className={styles.bigStepper}>
                  <span className={styles.bigValue}>{players}</span>
                  <span className={styles.stepper}>
                    <button type="button" aria-label={t("Fewer players")} onClick={() => setPlayers((n) => Math.max(4, n - 1))} className={styles.softStep}>
                      −
                    </button>
                    <button type="button" aria-label={t("More players")} onClick={() => setPlayers((n) => Math.min(22, n + 1))} className={styles.softStep}>
                      +
                    </button>
                  </span>
                </div>
              </div>
              <div className={styles.control}>
                <span className={styles.label}>{t("Pitch")}</span>
                <SelectMenu
                  aria-label={t("Pitch")}
                  value={size}
                  onChange={setSize}
                  title={t("Pick a pitch size")}
                  menuMinWidth={240}
                  hintInTrigger={false}
                  options={[
                    { value: "any", label: t("Any size"), hint: t("Every listed pitch"), icon: LayoutGrid },
                    ...sizes.map((s) => ({ value: s, label: `${s} ${t("pitch")}`, hint: t(`${parseInt(s, 10) * 2} players`), icon: LandPlot })),
                  ]}
                  className={styles.pillSelect}
                />
              </div>
              <div className={styles.control}>
                <span className={styles.label}>{t("When")}</span>
                <SelectMenu
                  aria-label={t("When")}
                  value={when}
                  onChange={(v) => setWhen(v as When)}
                  title={t("When you play")}
                  menuMinWidth={270}
                  hintInTrigger={false}
                  options={Object.entries(WINDOWS).map(([value, w]) => ({ value, label: t(w.label), hint: t(w.hint), icon: w.icon, hue: w.hue }))}
                  className={styles.pillSelect}
                />
              </div>
            </div>

            <span className={cn(styles.label, styles.eachLabel)}>{t("Each player pays")}</span>
            <div className={styles.bars}>
              {rows.map(({ f, each, slot }, rank) => (
                <Link
                  key={f.id}
                  href={`/fields/${f.id}`}
                  className={cn(styles.bar, rank === 0 && styles.barTop)}
                  style={{ width: `${shown ? Math.max(58, Math.round((100 * cheapest) / each)) : 40}%` }}
                >
                  <span aria-hidden className={styles.barThumb}>
                    <Image src={f.image_url} alt="" fill sizes="3.6rem" className={styles.cover} />
                  </span>
                  <span className={styles.barText}>
                    <span className={styles.barName}>{f.name}</span>
                    <span className={styles.barSub}>{[f.sub_city, f.field_type, openText(slot)].filter(Boolean).join(" · ")}</span>
                  </span>
                  <span className={styles.barValue}>{formatBirr(each)}</span>
                </Link>
              ))}
              {rows.length === 0 && (
                <span className={styles.empty}>{t("No open fields for that size and time. Try another size.")}</span>
              )}
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
