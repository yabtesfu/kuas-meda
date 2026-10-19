"use client";

// ---------------------------------------------------------------------------
// "The Kuas Meda way": the app phone beside the four features.
//
// The feature rows advance on their own; the fill bar under the active row is
// the clock, and a pointer anywhere in the block pauses it. Each block plays
// its entrance once, the first time it comes into view.
// ---------------------------------------------------------------------------

import { useState } from "react";
import {
  CalendarClock,
  ChevronDown,
  MapPin,
  ShieldCheck,
  Users,
  type LucideIcon,
} from "lucide-react";
import { DisplayTitle } from "@/components/display-title";
import { PhoneMock } from "@/components/phone-mock";
import { Reveal } from "@/components/reveal";
import { useT } from "@/lib/i18n";
import styles from "./kuas-meda-way.module.css";

/** Seconds each feature holds before the fill bar hands over to the next. */
const CYCLE_SECONDS = 5;

type Row = { icon: LucideIcon; title: string; body: string };

export function KuasMedaWay() {
  const t = useT();
  const [active, setActive] = useState(0);
  const [paused, setPaused] = useState(false);

  const features: Row[] = [
    {
      icon: MapPin,
      title: t("Nearby fields", "በአቅራቢያ ያሉ ሜዳዎች"),
      body: t(
        "See pitches around you with type, price, and open slots.",
        "በአካባቢዎ ያሉ ሜዳዎችን ከዓይነት፣ ዋጋ እና ክፍት ሰዓቶች ጋር ይመልከቱ።",
      ),
    },
    {
      icon: CalendarClock,
      title: t("Clear time slots", "ግልጽ የሰዓት ክፍተቶች"),
      body: t(
        "Book a real time slot instead of racing to the gate.",
        "ወደ በሩ ከመሮጥ ይልቅ ትክክለኛ የሰዓት ክፍተት ያስይዙ።",
      ),
    },
    {
      icon: Users,
      title: t("Open groups", "ክፍት ቡድኖች"),
      body: t(
        "Join a group that matches your skill level and schedule.",
        "ከክህሎት ደረጃዎ እና ከሰዓትዎ ጋር የሚስማማ ቡድን ይቀላቀሉ።",
      ),
    },
    {
      icon: ShieldCheck,
      title: t("Fair and reliable", "ፍትሃዊ እና አስተማማኝ"),
      body: t(
        "Ratings and reliability keep games friendly and on time.",
        "ደረጃዎች እና አስተማማኝነት ጨዋታዎችን ወዳጃዊ እና በሰዓቱ ያደርጋሉ።",
      ),
    },
  ];

  return (
    <section className={styles.band}>
      <div className={styles.inner}>
        <Reveal className={styles.divider}>
          <span aria-hidden className={styles.rule} />
          <span className={`${styles.eyebrow} ${styles.eyebrowWay}`}>
            <span aria-hidden className={styles.dot} />
            {t("The Kuas Meda way", "የኳስ ሜዳ መንገድ")}
            <ChevronDown aria-hidden className={`${styles.icon14} ${styles.nudge}`} />
          </span>
          <span aria-hidden className={`${styles.rule} ${styles.ruleEnd}`} />
        </Reveal>

        <div className={styles.way}>
          <Reveal className={`${styles.stage} reveal-left`}>
            <span aria-hidden className={styles.glow} />
            <div className={styles.phone}>
              <PhoneMock playing />
            </div>
          </Reveal>

          <div
            onPointerEnter={() => setPaused(true)}
            onPointerLeave={() => setPaused(false)}
          >
            <Reveal>
              <DisplayTitle
                className={styles.title}
                text={t("One app for slots, teams, and", "ለሰዓቶች፣ ለቡድኖች እና")}
                accent={t("bookings", "ለማስያዣዎች አንድ መተግበሪያ")}
              />
              <p className={styles.lead}>
                {t("Booked fairly, played on time.", "በፍትሃዊነት ተይዞ በሰዓቱ ይጫወቱ።")}
              </p>
            </Reveal>

            <div className={styles.features}>
              {features.map((feature, i) => {
                const on = i === active;
                const Icon = feature.icon;
                return (
                  <Reveal key={feature.title} className="reveal-right" delay={(i + 1) * 80}>
                    <button
                      type="button"
                      onPointerEnter={() => setActive(i)}
                      onFocus={() => setActive(i)}
                      onClick={() => setActive(i)}
                      className={`${styles.feature} ${on ? styles.featureOn : ""}`}
                    >
                      <span className={styles.featureChip}>
                        <Icon className={styles.icon18} />
                      </span>
                      <span className={styles.rowBody}>
                        <span className={styles.rowTop}>
                          <span className={styles.rowTitle}>{feature.title}</span>
                          <span className={styles.featureTag}>0{i + 1}</span>
                        </span>
                        <span className={styles.rowText}>{feature.body}</span>
                      </span>
                      {on && (
                        <span
                          aria-hidden
                          onAnimationEnd={() => setActive((v) => (v + 1) % features.length)}
                          style={{
                            animationDuration: `${CYCLE_SECONDS}s`,
                            animationPlayState: paused ? "paused" : "running",
                          }}
                          className={styles.fill}
                        />
                      )}
                    </button>
                  </Reveal>
                );
              })}
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
