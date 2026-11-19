"use client";

import Image from "next/image";
import Link from "next/link";
import { type CSSProperties, useEffect, useRef } from "react";
import { Users, Wallet } from "lucide-react";
import { useT } from "@/lib/i18n";
import { cn } from "@/lib/utils";
import styles from "./landing.module.css";

// left %, top %, z order, lean in degrees: five players fanned in an arc.
const PEOPLE = [
  [3, 30, 1, -28],
  [21, 13, 2, -12],
  [39, 5, 3, 0],
  [57, 13, 2, 12],
  [75, 30, 1, 28],
];

// Name bar width and share for each row of the dues ledger.
const DUES = [
  ["62%", "120"],
  ["48%", "120"],
  ["70%", "120"],
  ["54%", "120"],
];

/**
 * Three promises. The middle tile picks a group: a ring visits each player in
 * a random order, they turn green, shake and get a tick, then the five huddle
 * in. It loops only while the tile is on screen. The dues tile ticks each
 * player's share to paid, one after another.
 */
export function LandingPromises() {
  const t = useT();
  const stageRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const stage = stageRef.current;
    if (!stage) return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      stage.dataset.still = "true";
      return;
    }
    const people = [...stage.querySelectorAll<HTMLElement>("[data-person]")];
    const ring = stage.querySelector<HTMLElement>("[data-ring]")!;
    let run = 0;
    let timer = 0;
    const wait = (ms: number) => new Promise<void>((done) => (timer = window.setTimeout(done, ms)));

    const loop = async (id: number) => {
      while (id === run) {
        people.forEach((p) => {
          p.removeAttribute("data-state");
          p.style.translate = "";
        });
        await wait(900);
        for (const i of [0, 1, 2, 3, 4].sort(() => Math.random() - 0.5)) {
          if (id !== run) return;
          const box = stage.getBoundingClientRect();
          const head = people[i].querySelector("[data-head]")!.getBoundingClientRect();
          const d = head.width * 1.45;
          ring.style.width = `${d}px`;
          ring.style.transform = `translate(${(head.left + head.width / 2 - box.left - d / 2).toFixed(1)}px, ${(head.top + head.height / 2 - box.top - d / 2).toFixed(1)}px)`;
          ring.style.opacity = "1";
          await wait(440);
          people[i].dataset.state = "green";
          await wait(360);
          people[i].firstElementChild!.animate(
            ["0", "-9deg", "8deg", "-5deg", "3deg", "0"].map((r) => ({ rotate: r })),
            { duration: 480, easing: "ease-in-out" },
          );
          await wait(380);
          people[i].dataset.state = "done";
          await wait(420);
        }
        ring.style.opacity = "0";
        people.forEach((p, i) => (p.style.translate = `${(2 - i) * 13}% 5%`));
        await wait(3000);
      }
    };

    // A new run id strands the previous loop at its next await.
    const io = new IntersectionObserver(([entry]) => {
      run += 1;
      window.clearTimeout(timer);
      if (entry.isIntersecting) loop(run);
    });
    io.observe(stage);
    return () => {
      run += 1;
      window.clearTimeout(timer);
      io.disconnect();
    };
  }, []);

  return (
    <section className={styles.promises}>
      <div className={cn(styles.queueHead, styles.wideHead)}>
        <h2 className={cn(styles.display, styles.promisesTitle)}>{t("Booked fairly, played on time")}</h2>
        <p className={styles.promisesLede}>
          {t("Every slot, group and payment follows the same rules for everyone.")}
        </p>
        <Link href="/about#how-it-works" className={styles.deepBtn}>
          {t("See how booking works")} <span aria-hidden>↗</span>
        </Link>
      </div>

      <div className={styles.tiles}>
        <div className={styles.tileWrap}>
          <div className={cn(styles.tile, styles.tileSlots)}>
            <Image src="/landing/promise-slots-light.webp" alt={t("Calendar with a booked slot and a live clock")} fill sizes="(max-width: 860px) 100vw, 50vw" quality={90} className={cn(styles.cover, styles.lightOnly)} />
            <Image src="/landing/promise-slots.webp" alt={t("Calendar with a booked slot and a live clock")} fill sizes="(max-width: 860px) 100vw, 50vw" quality={90} className={cn(styles.cover, styles.darkOnly)} />
          </div>
          <h3 className={styles.tileTitle}>{t("Real time slots")}</h3>
          <p className={styles.tileText}>{t("See open hours live. No calls, no racing to the gate.")}</p>
        </div>

        <div className={styles.tileWrap}>
          <div className={cn(styles.tile, styles.tileGroups)}>
            <span className={styles.tileTag}>
              <Users aria-hidden />
              {t("Groups")}
            </span>
            <div ref={stageRef} aria-hidden className={styles.groupStage}>
              <span data-ring className={styles.groupRing} />
              {PEOPLE.map(([left, top, z, lean]) => (
                <div
                  key={left}
                  data-person
                  className={styles.person}
                  style={{ left: `${left}%`, top: `${top}%`, zIndex: z, rotate: `${lean}deg` }}
                >
                  <div className={styles.figure}>
                    <span data-head className={styles.head} />
                    <span className={styles.body} />
                    <span className={styles.green}>
                      <span className={styles.head} />
                      <span className={styles.body} />
                    </span>
                  </div>
                  <span className={styles.tick}>
                    <svg viewBox="0 0 24 24">
                      <path d="M5 12.5l4.5 4.5L19 7.5" />
                    </svg>
                  </span>
                </div>
              ))}
            </div>
          </div>
          <h3 className={styles.tileTitle}>{t("Groups that fit")}</h3>
          <p className={styles.tileText}>{t("Matched to your skill and your part of the city.")}</p>
        </div>

        <div className={styles.tileWrap}>
          <div className={cn(styles.tile, styles.tileDues)}>
            <span className={styles.tileTag}>
              <Wallet aria-hidden />
              {t("Dues")}
            </span>
            <div aria-hidden className={styles.ledger}>
              {DUES.map(([width, share], i) => (
                <div key={i} className={styles.ledgerRow} style={{ "--i": i } as CSSProperties}>
                  <span className={styles.ledgerAvatar} />
                  <span className={styles.ledgerName} style={{ width }} />
                  <span className={styles.ledgerShare}>
                    {share} {t("Br")}
                  </span>
                  <span className={styles.ledgerTick}>
                    <svg viewBox="0 0 24 24">
                      <path d="M5 12.5l4.5 4.5L19 7.5" />
                    </svg>
                  </span>
                </div>
              ))}
            </div>
          </div>
          <h3 className={styles.tileTitle}>{t("Dues per player")}</h3>
          <p className={styles.tileText}>{t("Your group pays together, each share tracked.")}</p>
        </div>
      </div>
    </section>
  );
}
