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
 * frame, with the app phone sitting beside the way card, playing its own
 * scroll loop. No scroll-linked theatrics: the phone simply lives here.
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
        {/* The Kuas Meda way — the promise, first ------------------------ */}
        <Reveal className={`${styles.card} ${styles.way}`}>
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

        {/* The phone, floating beside the way card ----------------------- */}
        <div className={styles.slot}>
          <div aria-hidden className={styles.phoneGlow} />
          <div className={styles.phone}>
            <PhoneMock />
          </div>
        </div>

        {/* The problem — second, and offset to the lower right ---------- */}
        <Reveal className={`${styles.card} ${styles.problem}`}>
          <div className={styles.problemBody}>
            <div className={styles.clip}>
              <ProblemClip
                rate={1.6}
                ariaLabel={t(
                  "A crowd of players from both teams all chasing the same loose ball on a floodlit pitch",
                  "በብርሃን በተሞላ ሜዳ ላይ የሁለቱም ቡድን ተጫዋቾች በአንድ ላይ አንድን ኳስ ሲያሳድዱ",
                )}
              />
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
