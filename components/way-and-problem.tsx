"use client";

// ---------------------------------------------------------------------------
// "The problem" then "The Kuas Meda way", from the Landing Way Section
// template: the chaos card on top, a divider that hands over, and the answer
// below with the app phone beside it.
//
// The two halves are wired together. One index is active at a time: it lights
// a feature row on the right and flips the matching pain card above it from
// "the old way" to "solved", so the section argues with itself. The index
// advances on its own (the fill bar under the active row is the clock) and
// pauses while a pointer is inside either block.
// ---------------------------------------------------------------------------

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import {
  ArrowUpRight,
  CalendarClock,
  Check,
  ChevronDown,
  MapPin,
  Megaphone,
  ShieldCheck,
  Users,
  type LucideIcon,
} from "lucide-react";
import { DisplayTitle } from "@/components/display-title";
import { PhoneMock } from "@/components/phone-mock";
import { ProblemClip } from "@/components/problem-clip";
import { useT } from "@/lib/i18n";
import styles from "./way-and-problem.module.css";

/** Seconds each feature holds before the fill bar hands over to the next. */
const CYCLE_SECONDS = 5;

type Pain = { icon: LucideIcon; tint: string; text: string };
type Feature = { icon: LucideIcon; title: string; body: string };

export function WayAndProblem() {
  const t = useT();
  const [active, setActive] = useState(0);
  const [paused, setPaused] = useState(false);
  const [seenProblem, setSeenProblem] = useState(false);
  const [seenWay, setSeenWay] = useState(false);
  const problemRef = useRef<HTMLDivElement>(null);
  const wayRef = useRef<HTMLDivElement>(null);

  const pains: Pain[] = [
    {
      icon: MapPin,
      tint: "248, 113, 113",
      text: t(
        "You show up to the nearest field and it's already taken by other groups.",
        "ወደ ቅርብ ሜዳ ትሄዳለህ፣ ግን ቀድሞውኑ በሌሎች ቡድኖች ተይዟል።",
      ),
    },
    {
      icon: CalendarClock,
      tint: "251, 146, 60",
      text: t(
        "There's no digital schedule, so time is handed out first come, first shout.",
        "ዲጂታል መርሃ ግብር የለም፣ ስለዚህ ሰዓት ቀድሞ የመጣ፣ ቀድሞ የጮኸ በሚል ይሰጣል።",
      ),
    },
    {
      icon: Users,
      tint: "251, 113, 133",
      text: t(
        "If you don't have a full team, there's no easy way to find one.",
        "ሙሉ ቡድን ከሌለዎት፣ አንድ ለማግኘት ቀላል መንገድ የለም።",
      ),
    },
    {
      icon: Megaphone,
      tint: "251, 191, 36",
      text: t(
        "No fair queue means the loudest group plays, not the one who waited.",
        "ፍትሃዊ ወረፋ አለመኖሩ የጠበቀው ሳይሆን ጮክ ብሎ የተናገረው ቡድን እንዲጫወት ያደርጋል።",
      ),
    },
  ];

  const features: Feature[] = [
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

  // Each half rises once, the first time it comes into view.
  useEffect(() => {
    const blocks: [HTMLDivElement | null, (seen: boolean) => void][] = [
      [problemRef.current, setSeenProblem],
      [wayRef.current, setSeenWay],
    ];
    const io = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (!entry.isIntersecting) continue;
          const match = blocks.find(([el]) => el === entry.target);
          match?.[1](true);
          io.unobserve(entry.target);
        }
      },
      { threshold: 0.12 },
    );
    for (const [el] of blocks) if (el) io.observe(el);
    return () => io.disconnect();
  }, []);

  const hold = { onPointerEnter: () => setPaused(true), onPointerLeave: () => setPaused(false) };

  return (
    <section className={styles.band}>
      <div className={styles.inner}>
        <span aria-hidden className={styles.horizon} />
        {/* ---- the problem ---- */}
        <div
          ref={problemRef}
          {...hold}
          className={`${styles.problem} ${seenProblem ? styles.isIn : ""}`}
        >
          <div className={styles.clip}>
            <ProblemClip
              rate={1.6}
              ariaLabel={t(
                "A crowd of players from both teams all chasing the same loose ball on a floodlit pitch",
                "በብርሃን በተሞላ ሜዳ ላይ የሁለቱም ቡድን ተጫዋቾች በአንድ ላይ አንድን ኳስ ሲያሳድዱ",
              )}
            />
          </div>
          <span aria-hidden className={styles.clipScrim} />

          <div className={styles.problemBody}>
            <div className={styles.problemHead}>
              <div>
                <span className={`${styles.eyebrow} ${styles.eyebrowAlert}`}>
                  <span aria-hidden className={styles.ping}>
                    <span />
                    <span />
                  </span>
                  {t("The problem", "ችግሩ")}
                </span>
                <DisplayTitle
                  className={styles.title}
                  text={t("Great new pitches,", "ጥሩ አዳዲስ ሜዳዎች፣")}
                  accent={t("chaotic old system", "የተመሰቃቀለ የቆየ ስርዓት")}
                  accentClassName={styles.accentAlert}
                />
              </div>
              <p className={styles.lead}>
                {t(
                  "Addis Ababa is building pitches fast. Booking them still runs on whoever arrives or shouts first.",
                  "አዲስ አበባ ሜዳዎችን በፍጥነት እየገነባች ነው። ማስያዝ ግን አሁንም ቀድሞ በደረሰ ወይም በጮኸ ላይ የተመሰረተ ነው።",
                )}
              </p>
            </div>

            <ul className={styles.pains}>
              {pains.map((pain, i) => {
                const on = i === active;
                const Icon = on ? Check : pain.icon;
                return (
                  <li
                    key={pain.text}
                    onPointerEnter={() => setActive(i)}
                    style={
                      {
                        "--tint": pain.tint,
                        transitionDelay: seenProblem ? "0s" : `${0.15 + i * 0.08}s`,
                      } as React.CSSProperties
                    }
                    className={`${styles.pain} ${on ? styles.painOn : ""}`}
                  >
                    <span className={styles.painTop}>
                      <span className={styles.painChip}>
                        <Icon className={styles.icon18} />
                      </span>
                      <span className={styles.painNum}>0{i + 1}</span>
                    </span>
                    <p className={styles.painText}>{pain.text}</p>
                    <span className={styles.painTag}>
                      {on && <Check className={styles.icon13} />}
                      {on
                        ? `${t("Solved: ", "ተፈቷል፦ ")}${features[i].title}`
                        : t("The old way", "የቆየው መንገድ")}
                    </span>
                  </li>
                );
              })}
            </ul>
          </div>
        </div>

        {/* ---- the handover ---- */}
        <div className={`${styles.divider} ${seenWay ? styles.isIn : ""}`}>
          <span aria-hidden className={styles.rule} />
          <span className={styles.eyebrow}>
            <span aria-hidden className={styles.dot} />
            {t("The Kuas Meda way", "የኳስ ሜዳ መንገድ")}
            <ChevronDown aria-hidden className={`${styles.icon14} ${styles.nudge}`} />
          </span>
          <span aria-hidden className={`${styles.rule} ${styles.ruleEnd}`} />
        </div>

        {/* ---- the way ---- */}
        <div ref={wayRef} className={`${styles.way} ${seenWay ? styles.isIn : ""}`}>
          <div className={styles.stage}>
            <span aria-hidden className={styles.glow} />
            <div className={styles.phone}>
              <PhoneMock playing />
            </div>
            <span className={styles.floatChip}>
              <span aria-hidden className={styles.ping}>
                <span />
                <span />
              </span>
              {t("Fair queue · Live", "ፍትሃዊ ወረፋ · ቀጥታ")}
            </span>
          </div>

          <div {...hold}>
            <DisplayTitle
              className={styles.title}
              text={t("One app for slots, teams, and", "ለሰዓቶች፣ ለቡድኖች እና")}
              accent={t("bookings", "ለማስያዣዎች አንድ መተግበሪያ")}
            />
            <p className={styles.lead}>
              {t(
                "Every problem above, answered in one place. Booked fairly, played on time.",
                "ከላይ ያለው እያንዳንዱ ችግር፣ በአንድ ቦታ መልስ አግኝቷል። በፍትሃዊነት ተይዞ በሰዓቱ ይጫወቱ።",
              )}
            </p>

            <div className={styles.features}>
              {features.map((feature, i) => {
                const on = i === active;
                const Icon = feature.icon;
                return (
                  <button
                    key={feature.title}
                    type="button"
                    onPointerEnter={() => setActive(i)}
                    onFocus={() => setActive(i)}
                    onClick={() => setActive(i)}
                    className={`${styles.feature} ${on ? styles.featureOn : ""}`}
                  >
                    <span className={styles.featureChip}>
                      <Icon className={styles.icon18} />
                    </span>
                    <span className={styles.featureBody}>
                      <span className={styles.featureTop}>
                        <span className={styles.featureTitle}>{feature.title}</span>
                        <span className={styles.featureTag}>
                          {t("Fixes ", "ይፈታል ")}0{i + 1}
                        </span>
                      </span>
                      <span className={styles.featureText}>{feature.body}</span>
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
                );
              })}
            </div>

            <div className={styles.ctas}>
              <Link href="/fields" className="km-btn km-btn-split">
                {t("Browse fields", "ሜዳዎችን ይመልከቱ")}
                <span className="km-chip" aria-hidden>
                  <ArrowUpRight className={styles.icon16} />
                </span>
              </Link>
              <Link href="#how-it-works" className={styles.ctaGhost}>
                {t("See how it works", "እንዴት እንደሚሰራ ይመልከቱ")}
              </Link>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
