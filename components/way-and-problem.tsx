"use client";

import { useEffect, useRef, useState } from "react";
import { MapPin, CalendarClock, Users, Megaphone, ShieldCheck } from "lucide-react";
import { DisplayTitle } from "@/components/display-title";
import { ProblemClip } from "@/components/problem-clip";
import { Reveal } from "@/components/reveal";
import { useT } from "@/lib/i18n";
import styles from "./way-and-problem.module.css";

/** Where the phone starts its journey — an empty anchor inside the hero. */
export const PHONE_ORIGIN_ID = "km-phone-origin";

const PHONE_STILL = "/landing-page-assets/kuas-meda-phone-still.webp";
const PHONE_ANIMATED = "/landing-page-assets/kuas-meda-phone-scroll.webp";

const easeInOut = (x: number) =>
  x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2;

/**
 * "The Kuas Meda way" (left) and "The problem" (right, lower) in a single
 * frame, with the app phone flying in from the hero.
 *
 * The phone renders in the hero on load — half over the photo, half over the
 * band below — as a still frame. Scrolling scrubs it along a path to the slot
 * beside the way card while it turns a full backflip; the moment it lands it
 * docks into the slot (no more scroll maths) and the screen recording starts.
 */
export function WayAndProblem() {
  const t = useT();
  const phoneRef = useRef<HTMLDivElement>(null);
  const slotRef = useRef<HTMLDivElement>(null);
  const [landed, setLanded] = useState(false);

  useEffect(() => {
    const phone = phoneRef.current;
    const slot = slotRef.current;
    if (!phone || !slot) return;

    const still = () =>
      window.matchMedia("(prefers-reduced-motion: reduce)").matches ||
      window.matchMedia("(max-width: 1023.98px)").matches;

    // Small screens and reduced-motion visitors get the phone already home.
    if (still()) {
      setLanded(true);
      return;
    }

    let raf = 0;
    let done = false;

    const tick = () => {
      const origin = document.getElementById(PHONE_ORIGIN_ID);
      const slotBox = slot.getBoundingClientRect();
      if (!origin) {
        raf = requestAnimationFrame(tick);
        return;
      }
      const originBox = origin.getBoundingClientRect();
      const y = window.scrollY || document.documentElement.scrollTop;

      // Journey ends when the slot is centred in the viewport.
      const slotDocTop = slotBox.top + y;
      const end = Math.max(1, slotDocTop - (window.innerHeight - slotBox.height) / 2);
      const p = Math.min(1, Math.max(0, y / end));
      const e = easeInOut(p);

      const lerp = (a: number, b: number) => a + (b - a) * e;
      const width = lerp(originBox.width, slotBox.width);
      const height = lerp(originBox.height, slotBox.height);
      phone.style.width = `${width}px`;
      phone.style.height = `${height}px`;
      phone.style.left = `${lerp(originBox.left, slotBox.left)}px`;
      phone.style.top = `${lerp(originBox.top, slotBox.top)}px`;
      // One full backflip on the way over, easing to dead flat on arrival.
      phone.style.transform = `perspective(1400px) rotateX(${-360 * e}deg)`;

      if (p >= 1) {
        // Landed: hand the phone to its slot and stop the scroll maths for good.
        done = true;
        phone.style.width = "";
        phone.style.height = "";
        phone.style.left = "";
        phone.style.top = "";
        phone.style.transform = "";
        setLanded(true);
        return;
      }
      raf = requestAnimationFrame(tick);
    };

    raf = requestAnimationFrame(tick);
    return () => {
      if (!done) cancelAnimationFrame(raf);
    };
  }, []);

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

        {/* The phone's landing slot ------------------------------------- */}
        <div ref={slotRef} className={styles.slot}>
          <div aria-hidden className={styles.phoneGlow} />
          <div
            ref={phoneRef}
            className={`${styles.phone} ${landed ? styles.phoneDocked : ""}`}
          >
            <div className={styles.phoneInner}>
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={landed ? PHONE_ANIMATED : PHONE_STILL}
                alt={t(
                  "The Kuas Meda app showing nearby fields, bookings, and open groups",
                  "የ Kuas Meda መተግበሪያ በአቅራቢያ ያሉ ሜዳዎችን፣ ማስያዣዎችን እና ክፍት ቡድኖችን ሲያሳይ",
                )}
                width={411}
                height={718}
                className={styles.phoneImg}
              />
            </div>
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
