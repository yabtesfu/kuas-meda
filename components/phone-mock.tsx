"use client";

import { useEffect, useRef } from "react";
import { Bell, Search, Home, CalendarDays, Users, User } from "lucide-react";
import { useT } from "@/lib/i18n";
import styles from "./phone-mock.module.css";

/** The template's grass thumbnails: a soft radial from light to deep green. */
const grass = (a: string, b: string) =>
  `radial-gradient(circle at 30% 25%, ${a}, ${b} 75%)`;

const easeInOut = (x: number) =>
  x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2;

/* The template's scroll score: hold at the top, glide to 55%, dwell, glide to
 * the bottom, hold, then loop (period 3.8s). */
const pos = (t: number) => {
  if (t < 0.2) return 0;
  if (t < 1.4) return 0.55 * easeInOut((t - 0.2) / 1.2);
  if (t < 1.7) return 0.55;
  if (t < 2.85) return 0.55 + 0.45 * easeInOut((t - 1.7) / 1.15);
  return 1;
};

/**
 * The Kuas Meda app in a hardware iPhone frame, from the "Phone Scroll"
 * template: side buttons, Dynamic Island, glass glare, pinned status and tab
 * bars, and a feed that auto-scrolls through the sections on a loop.
 *
 * Real DOM, not a recording, so it stays sharp at any size; the loop drives a
 * single composited transform and pauses whenever the phone is off screen.
 * While `playing` is false the screen holds its first frame: used during the
 * flight in from the hero, so the feed starts the moment the phone lands.
 */
export function PhoneMock({ playing = true }: { playing?: boolean }) {
  const t = useT();
  const rootRef = useRef<HTMLDivElement>(null);
  const paneRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const root = rootRef.current;
    const pane = paneRef.current;
    if (!root || !pane) return;
    if (!playing) return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;

    let raf = 0;
    let start: number | null = null;
    let running = false;

    const loop = (ts: number) => {
      if (start === null) start = ts;
      const t = ((ts - start) / 1000) % 3.8;
      const max = Math.max(
        0,
        pane.scrollHeight - (pane.parentElement?.clientHeight ?? 0),
      );
      pane.style.transform = `translate3d(0, ${(-pos(Math.min(t, 3)) * max).toFixed(2)}px, 0)`;
      raf = requestAnimationFrame(loop);
    };

    // Only animate while the phone is actually on screen.
    const io = new IntersectionObserver(([entry]) => {
      if (entry.isIntersecting && !running) {
        running = true;
        start = null; // restart the score from the top
        raf = requestAnimationFrame(loop);
      } else if (!entry.isIntersecting && running) {
        running = false;
        cancelAnimationFrame(raf);
      }
    });
    io.observe(root);

    return () => {
      io.disconnect();
      cancelAnimationFrame(raf);
    };
  }, [playing]);

  const fields = [
    {
      name: "Gerji Turf Ground",
      meta: t("5-a-side · 1,200 Br/hr", "5 ተጫዋች · 1,200 ብር/ሰዓት"),
      slots: t("2 slots open", "2 ክፍት ሰዓቶች"),
      img: grass("#7fa05a", "#3f5c33"),
    },
    {
      name: "Summit Football Hub",
      meta: t("7-a-side · 1,800 Br/hr", "7 ተጫዋች · 1,800 ብር/ሰዓት"),
      slots: t("3 slots open", "3 ክፍት ሰዓቶች"),
      img: grass("#8fae66", "#48653a"),
    },
    {
      name: "CMC Football Pitch",
      meta: t("11-a-side · 1,400 Br/hr", "11 ተጫዋች · 1,400 ብር/ሰዓት"),
      slots: t("1 slot open", "1 ክፍት ሰዓት"),
      img: grass("#74964f", "#36502c"),
    },
  ];

  const groups = [
    {
      name: "Weekend Warriors",
      meta: t("7-a-side · Mixed", "7 ተጫዋች · ድብልቅ"),
      time: t("Tomorrow · 5:00 PM", "ነገ · 5:00"),
      img: grass("#8fae66", "#48653a"),
    },
    {
      name: "Morning Kickers",
      meta: t("5-a-side · Casual", "5 ተጫዋች · ተራ"),
      time: t("Sat · 8:00 AM", "ቅዳሜ · 8:00"),
      img: grass("#7fa05a", "#3f5c33"),
    },
  ];

  const rated = [
    {
      name: "Meskel Flower Mini Pitch",
      meta: t("5-a-side · 1.2 km", "5 ተጫዋች · 1.2 ኪ.ሜ"),
      stars: "4.8",
      count: "(128)",
      img: grass("#7fa05a", "#3f5c33"),
    },
    {
      name: "Lideta Community Pitch",
      meta: t("7-a-side · 2.4 km", "7 ተጫዋች · 2.4 ኪ.ሜ"),
      stars: "4.7",
      count: "(96)",
      img: grass("#8fae66", "#48653a"),
    },
    {
      name: "Piassa Rooftop Court",
      meta: t("11-a-side · 3.1 km", "11 ተጫዋች · 3.1 ኪ.ሜ"),
      stars: "4.6",
      count: "(74)",
      img: grass("#74964f", "#36502c"),
    },
  ];

  const tabs = [
    { label: t("Home", "መነሻ"), icon: Home, on: true },
    { label: t("Bookings", "ማስያዣ"), icon: CalendarDays, on: false },
    { label: t("Groups", "ቡድኖች"), icon: Users, on: false },
    { label: t("Profile", "መገለጫ"), icon: User, on: false },
  ];

  return (
    <div ref={rootRef} className={styles.phone} aria-hidden>
      <span className={`${styles.btnLeft} ${styles.mute}`} />
      <span className={`${styles.btnLeft} ${styles.volUp}`} />
      <span className={`${styles.btnLeft} ${styles.volDown}`} />
      <span className={`${styles.btnRight} ${styles.power}`} />

      <div className={styles.body} />

      <div className={styles.screen}>
        <div className={styles.viewport}>
          <div ref={paneRef} className={styles.pane}>
            <div className={styles.hero}>
              <div className={styles.brandRow}>
                <span className={styles.brand}>Kuas Meda</span>
                <span className={styles.bell}>
                  <Bell strokeWidth={2} />
                </span>
              </div>
              <div className={styles.heroTitle}>
                {t("Play more.", "የበለጠ ይጫወቱ።")}
                <br />
                {t("Play together.", "አብረው ይጫወቱ።")}
              </div>
              <div className={styles.search}>
                <Search strokeWidth={2.4} />
                {t("Search fields, areas, or clubs", "ሜዳ፣ አካባቢ ወይም ክለብ ይፈልጉ")}
              </div>
            </div>

            <div className={styles.feedBody}>
              <div className={styles.sectionHead}>
                <span className={styles.sectionTitle}>
                  {t("Nearby fields", "ቅርብ ሜዳዎች")}
                </span>
                <span className={styles.seeAll}>{t("See all", "ሁሉንም")}</span>
              </div>
              <div className={styles.cardRow}>
                {fields.map((field) => (
                  <div key={field.name} className={styles.fieldCard}>
                    <div className={styles.fieldImg} style={{ background: field.img }} />
                    <div className={styles.fieldPad}>
                      <div className={styles.fieldName}>{field.name}</div>
                      <div className={styles.fieldMeta}>{field.meta}</div>
                      <div className={styles.fieldSlots}>{field.slots}</div>
                    </div>
                  </div>
                ))}
              </div>

              <div className={`${styles.sectionHead} ${styles.gap}`}>
                <span className={styles.sectionTitle}>
                  {t("Upcoming bookings", "የሚመጡ ማስያዣዎች")}
                </span>
                <span className={styles.seeAll}>{t("See all", "ሁሉንም")}</span>
              </div>
              <div className={styles.booking}>
                <div className={styles.date}>
                  <span className={styles.dateDay}>24</span>
                  <span className={styles.dateMonth}>{t("MAY", "ግንቦት")}</span>
                </div>
                <div className={styles.grow}>
                  <div className={styles.rowTitle}>Summit Football Hub</div>
                  <div className={styles.rowMeta}>
                    {t("7-a-side · 6:00 PM to 7:00 PM", "7 ተጫዋች · ከ6:00 እስከ 7:00")}
                  </div>
                  <div className={styles.avatars}>
                    <span />
                    <span />
                    <span />
                    <span>+2</span>
                  </div>
                </div>
                <span className={styles.pill}>{t("Confirmed", "ተረጋግጧል")}</span>
              </div>

              <div className={`${styles.sectionHead} ${styles.gap}`}>
                <span className={styles.sectionTitle}>
                  {t("Open groups", "ክፍት ቡድኖች")}
                </span>
                <span className={styles.seeAll}>{t("See all", "ሁሉንም")}</span>
              </div>
              <div className={styles.list}>
                {groups.map((group) => (
                  <div key={group.name} className={styles.row}>
                    <div className={styles.groupImg} style={{ background: group.img }} />
                    <div className={styles.grow}>
                      <div className={styles.rowTitle}>{group.name}</div>
                      <div className={styles.rowMeta}>{group.meta}</div>
                      <div className={styles.rowMeta}>{group.time}</div>
                    </div>
                    <span className={styles.join}>{t("Join", "ተቀላቀል")}</span>
                  </div>
                ))}
              </div>

              <div className={`${styles.sectionHead} ${styles.gap}`}>
                <span className={styles.sectionTitle}>{t("Top rated", "ከፍተኛ ደረጃ")}</span>
                <span className={styles.seeAll}>{t("See all", "ሁሉንም")}</span>
              </div>
              <div className={styles.list}>
                {rated.map((field) => (
                  <div key={field.name} className={styles.row}>
                    <div className={styles.ratedImg} style={{ background: field.img }} />
                    <div className={styles.grow}>
                      <div className={styles.rowTitle}>{field.name}</div>
                      <div className={styles.rowMeta}>{field.meta}</div>
                    </div>
                    <span className={styles.rating}>
                      <svg viewBox="0 0 24 24" aria-hidden>
                        <path d="M12 2l3.1 6.3 6.9 1-5 4.9 1.2 6.8L12 17.8 5.8 21l1.2-6.8-5-4.9 6.9-1z" />
                      </svg>
                      <span className={styles.stars}>{field.stars}</span>
                      <span className={styles.count}>{field.count}</span>
                    </span>
                  </div>
                ))}
              </div>

              <div className={styles.invite}>
                <div className={styles.inviteTitle}>{t("Bring your team", "ቡድንዎን ያምጡ")}</div>
                <div className={styles.inviteBody}>
                  {t(
                    "Invite friends and split the booking automatically.",
                    "ጓደኞችን ይጋብዙ እና ማስያዣውን በራስ ሰር ይከፋፈሉ።",
                  )}
                </div>
                <span className={styles.inviteBtn}>{t("Invite friends", "ጓደኞችን ይጋብዙ")}</span>
              </div>
            </div>
          </div>
        </div>

        <div className={styles.status}>
          <span className={styles.time}>9:41</span>
          <span className={styles.statusIcons}>
            <svg className={styles.signal} viewBox="0 0 16 11" fill="#fff">
              <rect x="0" y="7" width="3" height="4" rx="0.8" />
              <rect x="4" y="5" width="3" height="6" rx="0.8" />
              <rect x="8" y="2.5" width="3" height="8.5" rx="0.8" />
              <rect x="12" y="0" width="3" height="11" rx="0.8" opacity="0.4" />
            </svg>
            <svg className={styles.battery} viewBox="0 0 21 11">
              <rect x="0.5" y="0.5" width="17" height="10" rx="3" fill="none" stroke="#fff" opacity="0.5" />
              <rect x="2" y="2" width="12" height="7" rx="1.8" fill="#fff" />
              <path d="M19.5 3.5v4a2 2 0 0 0 0-4z" fill="#fff" opacity="0.5" />
            </svg>
          </span>
        </div>

        <div className={styles.tabs}>
          {tabs.map((tab) => (
            <span
              key={tab.label}
              className={`${styles.tab} ${tab.on ? styles.tabOn : ""}`}
            >
              <tab.icon strokeWidth={2.2} />
              {tab.label}
            </span>
          ))}
          <span className={styles.homeBar} />
        </div>
      </div>

      <div className={styles.bezel} />
      <div className={styles.glare} />

      <div className={styles.island}>
        <span className={styles.camera} />
      </div>
    </div>
  );
}
