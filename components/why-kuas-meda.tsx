"use client";

import Link from "next/link";
import { type CSSProperties, type ReactNode, useEffect, useRef, useState } from "react";
import {
  ArrowDown,
  ArrowRight,
  Check,
  ChevronRight,
  Clock,
  MapPin,
  Target,
  Ticket,
  Users,
} from "lucide-react";
import { TrustHandshake } from "@/components/trust-handshake";
import { useSession } from "@/lib/auth";
import { dashboardPathForRole } from "@/lib/auth/roles";
import { useT } from "@/lib/i18n";
import { cn, pageZoom } from "@/lib/utils";
import styles from "./why-kuas-meda.module.css";

const EASE = "cubic-bezier(0.16, 1, 0.3, 1)";
const TICK_MS = 1100;
// How long each of the community widget's 16 steps holds, in ms.
const COMMUNITY_MS = [900, 1000, 1700, 1300, 800, 700, 1000, 700, 1200, 1000, 700, 1200, 1000, 700, 1200, 1000];

// Each slot row carries its own hue, as the city matchboard's route does
// (sky, amber, violet, green), so the list reads in colour in both themes.
const HUES = ["56, 189, 248", "245, 158, 11", "167, 139, 250", "34, 197, 94"];
const SLOTS = [
  ["CMC Football Pitch", "Yeka · 18:00"],
  ["Friends Football Arena", "Bole · 19:00"],
  ["Japan Bole Football Court", "Bole · 19:30"],
  ["CMC Football Pitch", "Yeka · 20:00"],
  ["Friends Football Arena", "Bole · 21:00"],
  ["Japan Bole Football Court", "Bole · 21:30"],
];

const TICKETS = [
  { code: "SPOT-12", initials: "ST", color: "#16a34a" },
  { code: "SPOT-13", initials: "HA", color: "#0f766e" },
  { code: "SPOT-14", initials: "AG", color: "#334155" },
];

const FORMS = [
  { name: "Selam Tesfaye", l2: "Position", v2: "Midfielder", l3: "Plays from", v3: "Bole" },
  { name: "Henok Alemu", l2: "Position", v2: "Defender", l3: "Free on", v3: "Thursdays · 19:00" },
  { name: "Abel Girma", l2: "Position", v2: "Forward", l3: "Skill level", v3: "●●●●○" },
];

// Each photo is baked twice (bake-why.cjs in the backup folder): a faded warm
// grade for light and a deep cool one for dark.
function photo(name: string, theme: "light" | "dark") {
  const at = (w: number) => `/img/about/why/why-${name}-${theme}-${w}.webp`;
  return { src: at(1920), srcSet: `${at(1280)} 1280w, ${at(1920)} 1920w, ${at(2560)} 2560w` };
}

/** Height a fixed bottom bar covers (the guest tab bar or the player's), or 0. */
function bottomRoom() {
  let room = 0;
  document.querySelectorAll<HTMLElement>(".gtab-bar, .pk-bottomnav").forEach((bar) => {
    const box = bar.getBoundingClientRect();
    if (box.height) room = Math.max(room, window.innerHeight - box.top);
  });
  return room;
}

function avatar(size: number, color: string, fontSize: number): CSSProperties {
  return { width: size, height: size, background: color, fontSize };
}

/**
 * "Why Kuas Meda": three cards that pin one under another as the page
 * scrolls, the one beneath shrinking and dimming. The first two carry a
 * small looping scene on a photo, the third the trust handshake on a pitch;
 * only the card on top plays, from its first step each time it arrives.
 */
export function WhyKuasMeda() {
  const t = useT();
  const { user } = useSession();
  const sectionRef = useRef<HTMLElement>(null);
  const cardRefs = useRef<(HTMLElement | null)[]>([]);
  const dimRefs = useRef<(HTMLSpanElement | null)[]>([]);
  const [still, setStill] = useState(false);
  const [live, setLive] = useState([false, false, false]);
  const [ms, setMs] = useState(0);
  const [cp, setCp] = useState(0);

  // Stacking: each card pins a little lower than the one before; the one
  // underneath scales down and dims as the next slides over it.
  useEffect(() => {
    const section = sectionRef.current;
    if (!section) return;
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    setStill(reduce);
    const cards = cardRefs.current.filter((card): card is HTMLElement => !!card);
    const tops: number[] = [];
    let inView = false;
    let frame = 0;

    const update = () => {
      frame = 0;
      const boxes = cards.map((card) => card.getBoundingClientRect());
      const scrollable = document.documentElement.scrollHeight > window.innerHeight + 40;
      let active = 0;
      const z = pageZoom();
      boxes.forEach((box, i) => {
        if (box.top <= tops[i] * z + 2) active = i;
      });
      boxes.forEach((box, i) => {
        const next = boxes[i + 1];
        const p = next && scrollable ? Math.min(Math.max((box.bottom - next.top) / box.height, 0), 1) : 0;
        cards[i].style.transform = reduce || p === 0 ? "" : `scale(${(1 - 0.05 * p).toFixed(4)})`;
        const dim = dimRefs.current[i];
        if (dim) dim.style.opacity = reduce ? "0" : (0.4 * p).toFixed(3);
      });
      const now = cards.map((_, i) => inView && (!scrollable || i === active));
      setLive((was) => (was.every((on, i) => on === now[i]) ? was : now));
    };
    const schedule = () => {
      if (!frame) frame = requestAnimationFrame(update);
    };

    // A card taller than the room below its pin scrolls fully into view
    // before it pins.
    const layout = () => {
      const narrow = window.innerWidth < 860;
      const room = (window.innerHeight - bottomRoom()) / pageZoom();
      const heights = cards.map((card) => card.offsetHeight);
      cards.forEach((card, i) => {
        const base = (narrow ? 76 : 104) + i * (narrow ? 12 : 18);
        tops[i] = Math.round(Math.min(base, room - heights[i] - 12));
      });
      cards.forEach((card, i) => (card.style.top = `${tops[i]}px`));
      schedule();
    };

    const seen = new IntersectionObserver(([entry]) => {
      inView = entry.isIntersecting;
      schedule();
    });
    seen.observe(section);
    layout();
    window.addEventListener("scroll", schedule, { passive: true });
    window.addEventListener("resize", layout);
    document.fonts?.ready.then(layout);
    const images = Array.from(section.querySelectorAll("img"));
    images.forEach((img) => img.addEventListener("load", layout));
    return () => {
      cancelAnimationFrame(frame);
      seen.disconnect();
      window.removeEventListener("scroll", schedule);
      window.removeEventListener("resize", layout);
      images.forEach((img) => img.removeEventListener("load", layout));
    };
  }, []);

  const [missionLive, communityLive, trustLive] = live;

  // Mission steps every 1.1s while its card is on top, nine steps a loop,
  // and starts again from 0 each time it comes back.
  useEffect(() => {
    setMs(0);
    if (still || !missionLive) return;
    const timer = window.setInterval(() => setMs((step) => (step + 1) % 9), TICK_MS);
    return () => window.clearInterval(timer);
  }, [missionLive, still]);

  // Community runs its 16 steps on their own timings, looping 15 back to 1.
  useEffect(() => {
    if (!communityLive) setCp(0);
  }, [communityLive]);

  useEffect(() => {
    if (still || !communityLive) return;
    const timer = window.setTimeout(() => setCp((step) => (step >= 15 ? 1 : step + 1)), COMMUNITY_MS[cp] ?? 900);
    return () => window.clearTimeout(timer);
  }, [cp, communityLive, still]);

  const last = user
    ? { href: dashboardPathForRole(user.role), label: t("Open your dashboard") }
    : { href: "/signup", label: t("Get started") };

  const cards: {
    id: string;
    mint: boolean;
    /** A card's own colour family, in place of the mint or navy defaults. */
    tone?: string;
    /** Photo on the right from 860px, so the three cards alternate. */
    flip?: boolean;
    icon: ReactNode;
    title: string;
    body: string;
    photo: string;
    alt: string;
    position: string;
    shade: string;
    widget: ReactNode;
    cta: ReactNode;
  }[] = [
    {
      id: "why-mission",
      mint: false,
      tone: styles.missionCard,
      icon: <Target aria-hidden />,
      title: t("The mission."),
      body: t(
        "Make every pitch in the city easy to find and fair to book. We turn scattered fields and word-of-mouth bookings into one clear map, so no slot sits empty and no player is left standing at the gate.",
      ),
      photo: "mission",
      alt: t("A penalty kick in front of a packed crowd in Addis Ababa"),
      position: "0% 50%",
      shade: "linear-gradient(180deg, rgba(11,18,32,0) 55%, rgba(11,18,32,.28) 100%)",
      widget: <MissionWidget step={still ? 3 : ms} />,
      cta: (
        <Link href="/fields" className={cn(styles.cta, styles.ctaPrimary)}>
          {t("Browse fields")} <span aria-hidden>↗</span>
        </Link>
      ),
    },
    {
      id: "why-community",
      mint: false,
      flip: true,
      icon: <Users aria-hidden />,
      title: t("For the community."),
      body: t(
        "Help newcomers find a team from their very first week, and give organizers the tools to keep their weekly game alive. Kuas Meda is built for regulars and first-timers alike, so the football never stops rolling.",
      ),
      photo: "community",
      alt: t("A night game under floodlights, watched through the fence"),
      position: "75% 50%",
      shade: "linear-gradient(90deg, rgba(11,18,32,.35) 0%, rgba(11,18,32,0) 60%)",
      widget: <CommunityWidget step={still ? 3 : cp} />,
      cta: (
        <Link href="/groups" className={cn(styles.cta, styles.ctaGhost)}>
          {t("Find an open group")} <span aria-hidden>→</span>
        </Link>
      ),
    },
  ];

  const trustCta = (
    <Link href={last.href} className={cn(styles.cta, styles.ctaReady)}>
      {last.label} <ArrowRight aria-hidden />
    </Link>
  );

  return (
    <section ref={sectionRef} id="why" className={styles.section}>
      <div className={styles.wrap}>
        <h2 className={cn("kx-editorial about-walpay", styles.heading)}>
          {t("Put every pitch, team and payment")} <span>{t("in fair hands")}</span>
        </h2>

        <div>
          {cards.map((card, i) => (
            <article
              key={card.id}
              id={card.id}
              ref={(el) => {
                cardRefs.current[i] = el;
              }}
              className={cn(styles.card, card.mint && styles.mint, card.flip && styles.flip, card.tone)}
              style={{ "--i": i } as CSSProperties}
            >
              <div className={styles.grid}>
                <div className={styles.photo}>
                  {/* Plain img: next/image would recompress and soften the photos.
                      Each theme's copy loads only while it shows (lazy). */}
                  {(["light", "dark"] as const).map((theme) => (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img
                      key={theme}
                      {...photo(card.photo, theme)}
                      sizes="(max-width: 859px) 100vw, 50vw"
                      alt={card.alt}
                      loading="lazy"
                      decoding="async"
                      className={theme === "light" ? styles.lightOnly : styles.darkOnly}
                      style={{ objectPosition: card.position }}
                    />
                  ))}
                  {card.shade && <span aria-hidden className={styles.shade} style={{ background: card.shade }} />}
                  {card.widget}
                </div>
                <div className={styles.text}>
                  <div className={styles.eyebrow}>
                    <span className={styles.chip}>{card.icon}</span>
                  </div>
                  {/* Walpay has no İ, so the i stays a plain I here. */}
                  <h3 className={styles.title}>{card.title}</h3>
                  <p className={styles.body}>{card.body}</p>
                  <div>{card.cta}</div>
                </div>
              </div>
              <span
                aria-hidden
                ref={(el) => {
                  dimRefs.current[i] = el;
                }}
                className={styles.dim}
              />
            </article>
          ))}

          {/* 03: the user's Built on trust template, a pitch panel where two
              players dap and shake hands over the copy, in place of a photo. */}
          <article
            id="why-trust"
            ref={(el) => {
              cardRefs.current[2] = el;
            }}
            className={cn(styles.card, styles.mint, styles.stageCard)}
            style={{ "--i": 2 } as CSSProperties}
          >
            <div className={styles.pitchPanel}>
              <TrustHandshake
                live={trustLive && !still}
                label={t("Two football players dap up with a fist bump, then lock into a handshake")}
              />
            </div>
            <div className={styles.stageText}>
              <h3 className={styles.stageTitle}>
                <span>{t("Built on")}</span>
                <span>{t("trust.")}</span>
              </h3>
              <div className={styles.stageCopy}>
                <p className={styles.body}>
                  {t(
                    "Ratings and reliability scores keep every game friendly, punctual, and paid. When players and operators can see who shows up and settles up, trust becomes the default and the whole city plays better together.",
                  )}
                </p>
                <div>{trustCta}</div>
              </div>
            </div>
            <span
              aria-hidden
              ref={(el) => {
                dimRefs.current[2] = el;
              }}
              className={styles.dim}
            />
          </article>
        </div>
      </div>
    </section>
  );
}

/**
 * Tonight's slots fill up: the list rolls up a row a step and the tally
 * counts to 10. At the end of a loop the list rolls back down and the ring
 * unwinds, a little slower, instead of snapping to the start.
 */
function MissionWidget({ step }: { step: number }) {
  const off = Math.min(step, 3);
  const count = 7 + off;
  const ring = 2 * Math.PI * 15;
  const pace = step === 0 ? "1s" : ".7s";
  return (
    <div aria-hidden className={cn(styles.widget, styles.missionWidget)}>
      <div className={styles.slots}>
        <div className={styles.slotsHead}>
          <div className={styles.stack}>
            <span className={styles.strong}>Tonight in Addis</span>
            <span className={styles.muted}>Fair slots across the city</span>
          </div>
          <span className={styles.live}>Live</span>
        </div>
        <div className={styles.window}>
          <div
            style={{
              transform: `translateY(${-off * 58}px)`,
              transition: `transform ${pace} ${EASE}`,
            }}
          >
            {SLOTS.map(([name, meta], i) => {
              const booked = i < off + 2;
              return (
                <div
                  key={i}
                  className={cn(styles.slot, booked && styles.booked)}
                  style={{ "--row-hue": HUES[i % HUES.length] } as CSSProperties}
                >
                  <span className={styles.slotChip}>{booked ? <Check strokeWidth={2.4} /> : <Clock />}</span>
                  <div className={styles.slotName}>
                    <span className={styles.strong}>{name}</span>
                    <span className={styles.slotMeta}>{meta}</span>
                  </div>
                  <span className={styles.slotLabel}>{booked ? "Booked" : "Open"}</span>
                </div>
              );
            })}
          </div>
        </div>
        <div className={styles.tally}>
          <span className={styles.pin}>
            <MapPin />
          </span>
          <div className={styles.tallyText}>
            <span className={styles.count}>{count} of 10</span>
            <span className={styles.tallyLabel}>{count >= 10 ? "Fully booked tonight" : "Slots booked fairly"}</span>
          </div>
          <svg width="38" height="38" viewBox="0 0 38 38" style={{ flex: "none" }}>
            <defs>
              <linearGradient id="km-why-ring" x1="0" y1="0" x2="1" y2="1">
                <stop offset="0" stopColor="#38bdf8" />
                <stop offset="0.5" stopColor="#a78bfa" />
                <stop offset="1" stopColor="#22c55e" />
              </linearGradient>
            </defs>
            <circle cx="19" cy="19" r="15" fill="none" className={styles.ringTrack} strokeWidth="3.5" />
            <circle
              cx="19"
              cy="19"
              r="15"
              fill="none"
              stroke="url(#km-why-ring)"
              strokeWidth="3.5"
              strokeLinecap="round"
              transform="rotate(-90 19 19)"
              style={{
                strokeDasharray: ring.toFixed(2),
                strokeDashoffset: (ring * (1 - count / 10)).toFixed(2),
                transition: `stroke-dashoffset ${pace} ${EASE}`,
              }}
            />
            <path
              d="M13 19.5l4 4 8-8.5"
              fill="none"
              stroke="#22c55e"
              strokeWidth="2.6"
              strokeLinecap="round"
              strokeLinejoin="round"
              style={{ opacity: count >= 10 ? 1 : 0, transition: "opacity .3s ease" }}
            />
          </svg>
        </div>
      </div>
    </div>
  );
}

/**
 * Players join an open group, in 16 steps: the group card fills to 14 of 14
 * as its balance rolls 1,100 to 1,400 birr, the spots drop away, then a JOIN
 * A GAME pill, and each player's request is sent in turn and lands as a spot.
 */
function CommunityWidget({ step: cp }: { step: number }) {
  const groupOn = cp === 15 || cp <= 3;
  const full = cp >= 2 && cp <= 4;
  const gT = `transform .7s ${EASE}, opacity .45s ease`;
  const fi = cp <= 8 ? 0 : cp <= 11 ? 1 : 2;
  const form = FORMS[fi];
  const formOn = [6, 7, 9, 10, 12, 13].includes(cp);
  const pressed = [7, 10, 13].includes(cp);
  const pillOn = cp === 4 || cp === 5;
  const digits = (full ? 1400 : 1100).toLocaleString("en-US").split("");

  return (
    <div aria-hidden className={cn(styles.widget, styles.communityWidget, styles.stage)}>
      <div
        className={styles.groupHead}
        style={{ opacity: groupOn ? 1 : 0, transform: groupOn ? "translateY(0)" : "translateY(36px)", transition: gT }}
      >
        Thursday 7v7 · Friends Arena
        <MapPin strokeWidth={2.2} />
      </div>

      {TICKETS.map((ticket, k) => {
        const bigAt = [8, 11, 14][k];
        const state =
          cp === 15 || cp === 0 ? "pocket" : cp === 1 ? "drop" : cp < bigAt ? "gone" : cp === bigAt ? "big" : "tab";
        const look: CSSProperties = {
          pocket: {
            transform: `translate(72px, ${[92, 62, 32][k]}px) scale(.82)`,
            opacity: 1,
            zIndex: 4 - k,
            transition: `transform .8s ${EASE}, opacity .3s ease`,
          },
          drop: {
            transform: "translate(72px, 210px) scale(.82)",
            opacity: 0,
            zIndex: 4 - k,
            transition: `transform .9s ${EASE} ${(k * 0.08).toFixed(2)}s, opacity .25s ease ${(0.55 + k * 0.08).toFixed(2)}s`,
          },
          gone: { transform: "translate(50px, 158px) scale(.96)", opacity: 0, zIndex: 12, transition: "none" },
          big: {
            transform: "translate(50px, 150px) scale(1)",
            opacity: 1,
            zIndex: 12,
            transition: `transform .7s ${EASE}, opacity .4s ease .15s`,
          },
          tab: {
            transform: `translate(62px, ${18 + k * 34}px) scale(.9)`,
            opacity: 1,
            zIndex: 6 + k,
            transition: `transform .8s ${EASE}, opacity .3s ease`,
          },
        }[state];
        return (
          <div key={ticket.code} className={cn(styles.panel, styles.ticket)} style={look}>
            <div className={styles.ticketHead}>
              <Ticket />
              <span className={styles.ticketCode}>{ticket.code}</span>
              <span className={styles.avatar} style={avatar(24, ticket.color, 10)}>
                {ticket.initials}
              </span>
            </div>
            <div className={styles.ticketAmount}>
              <strong>100</strong>
              <span className={styles.birr}>birr</span>
            </div>
          </div>
        );
      })}

      <div
        className={cn(styles.panel, styles.groupBody)}
        style={{
          opacity: groupOn ? 1 : 0,
          transform: groupOn ? "translateY(0)" : "translateY(36px) scale(.98)",
          transition: gT,
        }}
      >
        <div className={styles.amount}>
          <span className={styles.balance}>
            {digits.map((ch, i) =>
              ch === "," ? (
                <span key={i}>,</span>
              ) : (
                <span key={i} className={styles.digit}>
                  <span
                    className={styles.digitCol}
                    style={{
                      transform: `translateY(-${ch}em)`,
                      transition: cp === 2 ? `transform 1.1s ${EASE} ${(i * 0.09).toFixed(2)}s` : "none",
                    }}
                  >
                    {"0\n1\n2\n3\n4\n5\n6\n7\n8\n9"}
                  </span>
                </span>
              ),
            )}
          </span>
          <span className={styles.birr}>birr</span>
        </div>
        <span className={styles.caption}>{full ? "14/14 players · Game on" : "11/14 players · 3 spots open"}</span>
        <div>
          {TICKETS.map((ticket, i) => {
            const delay = `${(0.35 + i * 0.18).toFixed(2)}s`;
            const move = cp === 2;
            const swap = (shown: boolean): CSSProperties => ({
              opacity: shown ? 1 : 0,
              transform: shown ? "translateY(0)" : `translateY(${full ? -8 : 8}px)`,
              transition: move ? `opacity .35s ease ${delay}, transform .35s ${EASE} ${delay}` : "none",
            });
            return (
              <div key={ticket.code} className={styles.payRow}>
                <span className={styles.avatar} style={avatar(28, ticket.color, 11)}>
                  {ticket.initials}
                </span>
                <span className={styles.payName}>{FORMS[i].name.split(" ")[0]}</span>
                <span className={styles.paySlot}>
                  <span style={{ color: "#5b6b62", ...swap(!full) }}>0</span>
                  <span style={{ color: "#0b1220", fontWeight: 600, ...swap(full) }}>100 birr</span>
                </span>
                <ChevronRight strokeWidth={2.2} />
              </div>
            );
          })}
        </div>
        <span className={styles.details}>
          <Users strokeWidth={2.2} />
          Group details
        </span>
      </div>

      <div
        className={cn(styles.panel, styles.joinPill)}
        style={{
          opacity: pillOn ? (cp === 5 ? 0.55 : 1) : 0,
          transform: pillOn ? (cp === 5 ? "scale(.95)" : "scale(1)") : "scale(.9)",
          transition: `transform .45s ${EASE}, opacity .35s ease`,
        }}
      >
        <span className={styles.joinArrow}>
          <ArrowDown />
        </span>
        <span className={styles.joinLabel}>JOIN A GAME</span>
      </div>

      <div
        className={cn(styles.panel, styles.form)}
        style={{
          opacity: formOn ? 1 : 0,
          transform: formOn ? "translateY(0) scale(1)" : "translateY(18px) scale(.97)",
          transition: `transform .6s ${EASE}, opacity .35s ease`,
        }}
      >
        <div className={styles.formRow}>
          <div className={styles.field}>
            <strong>Name</strong>
            <span>{form.name}</span>
          </div>
          <span className={styles.avatar} style={avatar(34, TICKETS[fi].color, 12)}>
            {TICKETS[fi].initials}
          </span>
        </div>
        <div className={styles.field}>
          <strong>{form.l2}</strong>
          <span>{form.v2}</span>
        </div>
        <div className={styles.field}>
          <strong>{form.l3}</strong>
          <span>{form.v3}</span>
        </div>
        <span className={styles.request} data-pressed={pressed ? "" : undefined}>
          Request to join
        </span>
      </div>
    </div>
  );
}
