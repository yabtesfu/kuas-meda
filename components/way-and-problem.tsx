"use client";

import { MapPin, CalendarClock, Users, Megaphone, ShieldCheck } from "lucide-react";
import { DisplayTitle } from "@/components/display-title";
import { PhoneMock } from "@/components/phone-mock";
import { ProblemClip } from "@/components/problem-clip";
import { Reveal } from "@/components/reveal";
import { useT } from "@/lib/i18n";
import styles from "./way-and-problem.module.css";

/**
 * "The Kuas Meda way" (left) and "The problem" (right, lower) in a single
 * frame, with the app phone resting in the gap between them.
 */
export function WayAndProblem() {
  const t = useT();

  const wayRows = [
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
      title: t("Fair & reliable", "ፍትሃዊ እና አስተማማኝ"),
      body: t(
        "Ratings and reliability keep games friendly and on-time.",
        "ደረጃዎች እና አስተማማኝነት ጨዋታዎችን ወዳጃዊ እና በሰዓቱ ያደርጋሉ።",
      ),
    },
  ];

  const problemRows = [
    {
      icon: MapPin,
      text: t(
        "You show up to the nearest field and it's already taken by other groups.",
        "ወደ ቅርብ ሜዳ ትሄዳለህ፣ ግን ቀድሞውኑ በሌሎች ቡድኖች ተይዟል",
      ),
    },
    {
      icon: CalendarClock,
      text: t(
        "There's no digital schedule, so time is handed out first-come, first-shout.",
        "ዲጂታል መርሃ ግብር የለም፣ ስለዚህ ሰዓት 'ቀድሞ የመጣ፣ ቀድሞ የጮኸ' በሚል ይሰጣል",
      ),
    },
    {
      icon: Megaphone,
      text: t(
        "No fair queue means the loudest group plays, not the one who waited.",
        "ፍትሃዊ ወረፋ አለመኖሩ የጠበቀው ሳይሆን ጮክ ብሎ የተናገረው ቡድን እንዲጫወት ያደርጋል",
      ),
    },
    {
      icon: Users,
      text: t(
        "If you don't have a full team, there's no easy way to find one.",
        "ሙሉ ቡድን ከሌለዎት፣ አንድ ለማግኘት ቀላል መንገድ የለም",
      ),
    },
  ];

  return (
    <section className={styles.band}>
      <div className={styles.frame}>
        {/* The Kuas Meda way: the promise, first ------------------------ */}
        <Reveal className={`${styles.card} ${styles.way} reveal-left`}>
          <WayMark />
          <span className={styles.eyebrow}>
            <span aria-hidden className={styles.eyebrowDot} />
            {t("The Kuas Meda way", "የ Kuas Meda መንገድ")}
          </span>
          <DisplayTitle
            className={styles.title}
            text={t("One app for slots, teams, and bookings", "ለሰዓት ክፍተቶች፣ ቡድኖች እና ማስያዣዎች አንድ መተግበሪያ")}
          />
          <ul className="kmw-list">
            {wayRows.map((row) => (
              <li key={row.title} className="kmw-item" tabIndex={0}>
                <span aria-hidden className="kmw-item__icon">
                  <row.icon />
                </span>
                <div className="min-w-0">
                  <p className="kmw-item__title">{row.title}</p>
                  <p className="kmw-item__body">{row.body}</p>
                </div>
              </li>
            ))}
          </ul>
        </Reveal>

        {/* The phone, beside the way card -------------------------------- */}
        <Reveal className={`${styles.slot} reveal-zoom`} delay={120}>
          <div aria-hidden className={styles.phoneGlow} />
          <div className={styles.phone}>
            <PhoneMock playing />
          </div>
        </Reveal>

        {/* The problem: second, offset to the lower right ---------- */}
        <Reveal className={`${styles.card} ${styles.problem} reveal-right`}>
          <ProblemMark />
          <div className={styles.problemBody}>
            <div className={styles.tv}>
              <div className={styles.clip}>
                <ProblemClip
                  rate={1.6}
                  ariaLabel={t(
                    "A crowd of players from both teams all chasing the same loose ball on a floodlit pitch",
                    "በብርሃን በተሞላ ሜዳ ላይ የሁለቱም ቡድን ተጫዋቾች በአንድ ላይ አንድን ኳስ ሲያሳድዱ",
                  )}
                />
              </div>
              <span aria-hidden className={styles.tvNeck} />
              <span aria-hidden className={styles.tvFoot} />
            </div>

            <div>
              <span className={`${styles.eyebrow} ${styles.alert}`}>
                <span aria-hidden className={styles.eyebrowDot} />
                {t("The problem", "ችግሩ")}
              </span>
              <DisplayTitle
                id="problem-title"
                className={styles.title}
                text={t("Great new pitches, chaotic old system", "ጥሩ አዳዲስ ሜዳዎች፣ የተመሰቃቀለ የቆየ ስርዓት")}
              />
              <ul className="problem-list" aria-labelledby="problem-title">
                {problemRows.map((row) => (
                  <li key={row.text} className="problem-item" tabIndex={0}>
                    <span className="problem-item__icon" aria-hidden>
                      <row.icon />
                    </span>
                    <span className="problem-item__text">{row.text}</span>
                  </li>
                ))}
              </ul>
            </div>
          </div>
        </Reveal>
      </div>
    </section>
  );
}

/* Line art watermarks; currentColor keeps them faint in either theme. */
function WayMark() {
  return (
    <svg
      className={styles.mark}
      viewBox="0 0 220 160"
      fill="none"
      stroke="currentColor"
      strokeWidth="3"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden
    >
      <circle cx="168" cy="118" r="26" />
      <path d="M168 104l13 10-5 15h-16l-5-15z" />
      <path d="M168 104V92m13 22 12-4m-17 19 8 11m-24-11-8 11m3-26-12-4" />
      <path d="M22 64c20-6 36-12 44-24l12-18 16 12c8 14 22 26 38 32l6 4c8 4 10 14 4 20l-22 6H36c-8 0-14-8-14-18z" />
      <path d="M40 96v12m18-12v12m18-12v12m20-12v12m20-12v10" />
      <path d="m120 44 14-14m-6 26 18-12m-34-10 10-16" />
    </svg>
  );
}

function ProblemMark() {
  return (
    <svg
      className={`${styles.mark} ${styles.markProblem}`}
      viewBox="0 0 220 170"
      fill="none"
      stroke="currentColor"
      strokeWidth="3"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden
    >
      <path d="M18 128c22-8 48-12 70-10l44 4c12 2 18 10 16 18l-2 8H24c-8 0-12-8-10-14z" />
      <path d="M34 148v10m22-10v10m22-10v10m22-10v10m24-10v10" />
      <path d="m70 22 58 8c10 2 14 10 12 18l-6 24-52-8c-10-2-16-10-14-20z" />
      <path d="m84 40 10 2m10 1 10 2M80 54l10 2m10 1 10 2" />
      <path d="m60 92-14-8m30 4-6-14m34 16 4-14m18 20 14-8" />
    </svg>
  );
}
