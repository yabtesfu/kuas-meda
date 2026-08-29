"use client";

import { useEffect, useRef, useState } from "react";
import { MapPin, CalendarClock, Users, Megaphone, ShieldCheck } from "lucide-react";
import { DisplayTitle } from "@/components/display-title";
import { PhoneMock } from "@/components/phone-mock";
import { ProblemClip } from "@/components/problem-clip";
import { useT } from "@/lib/i18n";
import styles from "./way-and-problem.module.css";

/** Where the phone starts its journey: an empty anchor inside the hero. */
export const PHONE_ORIGIN_ID = "km-phone-origin";

const clamp01 = (x: number) => (x < 0 ? 0 : x > 1 ? 1 : x);
/* Slow in, slow out. The phone holds its place in the hero for the first
 * beat, crosses under its own momentum, then settles rather than arriving;
 * the spin lands early so the last of the travel is dead flat. */
const easeInOutCubic = (x: number) =>
  x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2;

/**
 * "The Kuas Meda way" (left) and "The problem" (right, lower) in a single
 * frame, with the app phone flying in from the hero.
 *
 * The phone always lives in its slot: the flight is expressed purely as a
 * transform away from that home position (translate + scale + one rotateX
 * backflip), so nothing about it touches layout. Each frame reads two
 * rectangles and writes one composited transform. Once it lands, the loop
 * stops for good and the feed starts.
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

    // Small screens and reduced-motion visitors get the phone already home.
    if (
      window.matchMedia("(prefers-reduced-motion: reduce)").matches ||
      window.matchMedia("(max-width: 1023.98px)").matches
    ) {
      setLanded(true);
      return;
    }

    let raf = 0;
    let stopped = false;
    // The band carrying the slot climbs at twice the scroll speed where the
    // browser animates it (see .band in the module CSS) and at scroll speed
    // elsewhere, so progress is read off the slot's real position each frame
    // rather than the scroll offset: 0 where the slot rests with the page at
    // the top, 1 once it is centred in the viewport.
    let origin: HTMLElement | null = null;
    let restTop = 0;
    let centerTop = 0;
    let scaleFrom = 1;

    const measure = () => {
      origin = document.getElementById(PHONE_ORIGIN_ID);
      const slotBox = slot.getBoundingClientRect();
      if (!origin || !slotBox.width) return false;
      const y = window.scrollY || document.documentElement.scrollTop;
      scaleFrom = origin.getBoundingClientRect().width / slotBox.width;
      // Exact at the top of the page. Loaded part way down it assumes scroll
      // speed, which only shapes the curve; landing is still the centred slot.
      restTop = slotBox.top + y;
      centerTop = (window.innerHeight - slotBox.height) / 2;
      return true;
    };

    const frame = () => {
      const anchor = origin;
      if (!anchor) return;
      const slotBox = slot.getBoundingClientRect();
      const originBox = anchor.getBoundingClientRect();
      const p = clamp01((restTop - slotBox.top) / Math.max(1, restTop - centerTop));
      const move = easeInOutCubic(clamp01((p - 0.1) / 0.9));
      const spin = easeInOutCubic(clamp01((p - 0.06) / 0.82));

      // Offset from the phone's real position in the slot back to the hero.
      const dx = (1 - move) * (originBox.left - slotBox.left);
      const dy = (1 - move) * (originBox.top - slotBox.top);
      const scale = 1 + (1 - move) * (scaleFrom - 1);

      phone.style.transform =
        `translate3d(${dx.toFixed(2)}px, ${dy.toFixed(2)}px, 0) ` +
        `scale(${scale.toFixed(4)}) rotateX(${(-360 * spin).toFixed(2)}deg)`;

      // Land as soon as the spin is done and the remaining offset is under a
      // pixel: waiting for the exact end pixel would leave the phone hovering
      // undocked if the visitor stops scrolling just short of it.
      if (p >= 1 || (spin >= 1 && Math.abs(dx) < 1 && Math.abs(dy) < 1)) {
        // Landed: drop the transform and stop the loop for good.
        phone.style.transform = "";
        setLanded(true);
        stopped = true;
        return;
      }
      raf = requestAnimationFrame(frame);
    };

    const start = () => {
      if (!measure()) {
        raf = requestAnimationFrame(start);
        return;
      }
      frame();
    };

    const onResize = () => {
      if (!stopped) measure();
    };
    window.addEventListener("resize", onResize, { passive: true });
    raf = requestAnimationFrame(start);

    return () => {
      window.removeEventListener("resize", onResize);
      cancelAnimationFrame(raf);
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
        {/* The Kuas Meda way: the promise, first ------------------------ */}
        <div className={`${styles.card} ${styles.way}`}>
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
        </div>

        {/* The phone's landing slot -------------------------------------- */}
        <div ref={slotRef} className={styles.slot}>
          <div aria-hidden className={styles.phoneGlow} />
          <div
            ref={phoneRef}
            className={`${styles.phone} ${landed ? styles.phoneDocked : ""}`}
          >
            <div className={styles.phoneFace}>
              <PhoneMock playing={landed} />
            </div>
            <div aria-hidden className={styles.phoneBack}>
              <div className={styles.phoneBackBody}>
                <div className={styles.cameraModule}>
                  <span />
                  <span />
                  <span />
                  <span />
                </div>
                <span className={styles.backLogo} />
              </div>
            </div>
          </div>
        </div>

        {/* The problem: second, offset to the lower right ---------- */}
        <div className={`${styles.card} ${styles.problem}`}>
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
        </div>
      </div>
    </section>
  );
}
