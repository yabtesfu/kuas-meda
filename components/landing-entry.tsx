"use client";

import Image from "next/image";
import Link from "next/link";
import { type CSSProperties, Fragment, useEffect, useRef, useState } from "react";
import { ArrowUp, CalendarCheck, CalendarDays, ChevronRight, ClipboardList, Clock, MapPin, Minus, Plus, ShieldCheck, Zap } from "lucide-react";
import type { LandingField } from "@/lib/landing-content";
import { useT } from "@/lib/i18n";
import { useEasedScroll } from "@/lib/use-eased-scroll";
import { screenSpot } from "./landing-motion";
import { cn, formatBirr, pageZoom } from "@/lib/utils";
import styles from "./landing.module.css";

const TAGS = [
  "Open weekends",
  "Open weekdays",
  "Evening matches",
  "Booked matches",
  "Unbooked fields",
  "Morning matches",
  "Groups nearby",
  "Fields nearby",
];

// Positions on the players across the play card's globe (light) or at the
// foot of its photo (dark).
const PLAYERS = ["GK", "DF", "DF", "MF", "MF", "FW", "FW"];
// The fourth player, at the centre, is larger and stands in front.
const LEAD = 3;

// A large figure with a small "Birr" set right against it.
function Birr({ amount }: { amount: number }) {
  const t = useT();
  return (
    <>
      {formatBirr(amount).split(" ")[0]}
      <span className={styles.unit}>{t("Birr")}</span>
    </>
  );
}

/**
 * Three doors under the hero: playing, the fields near you (a working price
 * splitter over the real fields), and running a field. Once the row is in
 * view the fields card rises first and the two side cards follow; past that
 * the cards drift with the scroll.
 */
export function LandingEntry({ fields }: { fields: LandingField[] }) {
  const t = useT();
  const rowRef = useRef<HTMLDivElement>(null);
  const fillRef = useRef<HTMLSpanElement>(null);
  const [filled, setFilled] = useState(0);
  const [index, setIndex] = useState(0);
  const [open, setOpen] = useState(false);
  const [group, setGroup] = useState(true);
  const [players, setPlayers] = useState(10);
  const [tag, setTag] = useState(0);
  const [shown, setShown] = useState(false);

  const field = fields[index];
  const share = group ? Math.ceil(field.price_per_hour / players) : field.price_per_hour;
  const slot = field.slots[0];

  useEffect(() => {
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const timer = window.setInterval(() => setTag((i) => (i + 1) % TAGS.length), 2400);
    return () => window.clearInterval(timer);
  }, []);

  // The manage card's pitch fills up to ten once it comes into view.
  useEffect(() => {
    const pill = fillRef.current;
    if (!pill) return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      setFilled(10);
      return;
    }
    let timer = 0;
    const io = new IntersectionObserver(([entry]) => {
      if (!entry.isIntersecting) return;
      io.disconnect();
      let count = 0;
      const step = () => {
        count += 1;
        setFilled(count);
        if (count < 10) timer = window.setTimeout(step, 110);
      };
      timer = window.setTimeout(step, 500);
    }, { threshold: 0.6 });
    io.observe(pill);
    return () => {
      io.disconnect();
      window.clearTimeout(timer);
    };
  }, []);

  // The entrances wait for the row to come into view.
  useEffect(() => {
    const row = rowRef.current;
    if (!row) return;
    const io = new IntersectionObserver(
      ([entry]) => {
        if (!entry.isIntersecting) return;
        setShown(true);
        io.disconnect();
      },
      { rootMargin: "0px 0px -15% 0px" },
    );
    io.observe(row);
    return () => io.disconnect();
  }, []);

  useEffect(() => {
    if (!open) return;
    const onDown = (e: PointerEvent) => {
      if (!(e.target as Element).closest("[data-picker]")) setOpen(false);
    };
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    document.addEventListener("pointerdown", onDown);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("pointerdown", onDown);
      document.removeEventListener("keydown", onKey);
    };
  }, [open]);

  // The row follows its distance from the middle of the screen, both ways:
  // below it the side cards hang lower, smaller and fanned out from the
  // fields card, they gather into place at the middle, then lift and lean in
  // as the row leaves. The fields card drifts less, so the three read as
  // depth. The spot follows the eased scroll (scrollY is screen px), so the
  // row trails the wheel a little instead of snapping with it.
  useEasedScroll(rowRef, (y) => {
    const row = rowRef.current;
    if (!row) return;
    const cards = [...row.querySelectorAll<HTMLElement>("[data-card]")];
    // Below 960px the cards stack into the deck below instead.
    if (window.innerWidth < 960) {
      cards.forEach((card) => {
        card.style.translate = "";
        card.style.scale = "";
        card.style.rotate = "";
      });
      return;
    }
    const lag = (window.scrollY - y) / (window.innerHeight / 2);
    const spots = cards.map((card) => Math.max(-1, Math.min(1, screenSpot(card) + lag)));
    cards.forEach((card, i) => {
      const d = spots[i];
      const kind = card.dataset.card;
      if (kind === "mid") {
        card.style.translate = `0 ${(d * 30).toFixed(1)}px`;
        card.style.scale = (1 - Math.abs(d) * 0.02).toFixed(4);
        return;
      }
      const dir = kind === "play" ? -1 : 1;
      card.style.translate = `${(dir * Math.abs(d) * 34).toFixed(1)}px ${(d * 76).toFixed(1)}px`;
      card.style.rotate = `${(dir * d * 3).toFixed(2)}deg`;
      card.style.scale = (1 - Math.abs(d) * 0.07).toFixed(4);
    });
  });

  // On a phone the cards stack into a deck, the fields card first. Each one
  // sticks to the top just under the previous card's title once it has been
  // read, so the row collects itself and spreads out again on the way back
  // up. The sticky offsets come from the measured titles and card heights.
  useEffect(() => {
    const row = rowRef.current;
    if (!row) return;
    const phone = window.matchMedia("(max-width: 959px)");
    const cards = ["mid", "play", "manage"].map((key) => row.querySelector<HTMLElement>(`[data-card="${key}"]`)!);
    const titleBottom = (card: HTMLElement) => {
      let el: HTMLElement | null = card.querySelector<HTMLElement>("[data-peek]");
      let y = el?.offsetHeight ?? 0;
      while (el && el !== card) {
        y += el.offsetTop;
        el = el.offsetParent as HTMLElement | null;
      }
      return y;
    };
    const layout = () => {
      if (!phone.matches) {
        cards.forEach((card) => card.style.removeProperty("--deck-top"));
        cards.forEach((card) => card.style.removeProperty("--deck-lift"));
        return;
      }
      const peeks = cards.map((card) => titleBottom(card) + 14);
      const head = document.querySelector<HTMLElement>(".site-header")?.offsetHeight ?? 72;
      // The guest tab bar covers the foot of the screen (globals.css).
      const room = document.querySelector<HTMLElement>(".gtab-room")?.offsetHeight ?? 0;
      let top = head + 8;
      cards.forEach((card, i) => {
        // A card taller than the room under its slot would be covered before
        // its foot shows, so on a short screen it sticks once its foot meets
        // the tab bar instead.
        const fit = Math.min(top, window.innerHeight / pageZoom() - room - card.offsetHeight - 12);
        card.style.setProperty("--deck-top", `${fit}px`);
        // How far the card rises while the header is away (landing-hero.tsx).
        card.style.setProperty("--deck-lift", `${fit - Math.min(fit, top - head)}px`);
        top += peeks[i];
      });
    };
    layout();
    const resize = new ResizeObserver(layout);
    resize.observe(row);
    phone.addEventListener("change", layout);
    window.addEventListener("resize", layout);
    return () => {
      resize.disconnect();
      phone.removeEventListener("change", layout);
      window.removeEventListener("resize", layout);
    };
  }, []);

  const menu = open && (
    <div role="listbox" aria-label={t("Fields")} className={styles.pickMenu}>
      {fields.map((f, i) => (
        <button
          key={f.id}
          type="button"
          role="option"
          aria-selected={i === index}
          onClick={() => {
            setIndex(i);
            setOpen(false);
          }}
          className={styles.pickOption}
        >
          <span aria-hidden className={styles.thumb}>
            <Image src={f.image_url} alt="" fill sizes="2.3rem" className={styles.cover} />
          </span>
          <span className={styles.pickOptionText}>
            <strong>{f.name}</strong>
            <span className={styles.muted}>{[f.sub_city, f.field_type].filter(Boolean).join(" · ")}</span>
          </span>
          <span className={styles.pickOptionPrice}>{formatBirr(f.price_per_hour)}</span>
        </button>
      ))}
    </div>
  );

  return (
    <section data-wait={shown ? undefined : ""} className={styles.entry}>
      <noscript>
        <style>{`.${styles.rise}{animation:none}`}</style>
      </noscript>
      <div ref={rowRef} className={styles.entryRow}>
        <Link href="/groups" data-card="play" className={cn(styles.side, styles.rise, styles.riseLeft, styles.sidePlay)}>
          <span aria-hidden className={styles.fx} />
          <span className={styles.sideCopy}>
            <span data-peek className={styles.sideTitle}>
              {t("Just want to play?")}
            </span>
            <span className={styles.sideText}>{t("Find a game near you without calling around.")}</span>
            <span className={cn(styles.cardBtn, styles.lightOnly)}>
              {t("Find a game")} <Zap aria-hidden />
            </span>
          </span>
          <span aria-hidden className={styles.photo}>
            <Image src="/landing/play-dark.webp" alt="" fill sizes="(max-width: 959px) 480px, 340px" quality={90} className={cn(styles.cover, styles.nightOnly)} />
            <span className={styles.photoFade} />
            <span className={cn(styles.globe, styles.lightOnly)}>
              <Image src="/landing/play-globe.webp" alt="" fill sizes="(max-width: 959px) 700px, 500px" className={styles.cover} />
            </span>
            {PLAYERS.map((role, i) => (
              <Fragment key={role + i}>
                <span className={cn(styles.avatar, i === LEAD && styles.avatarLead)} style={{ "--i": i } as CSSProperties}>
                  <Image src={`/landing/players/${i + 1}.webp`} alt="" fill sizes="72px" className={styles.cover} />
                </span>
                <span
                  className={cn(styles.role, i === LEAD && styles.roleLead, i === LEAD - 1 && styles.roleOver)}
                  style={{ "--i": i } as CSSProperties}
                >
                  {role}
                </span>
              </Fragment>
            ))}
          </span>
          {/* In dark the players stand down and the action takes their place. */}
          <span className={cn(styles.cardBtn, styles.footBtn, styles.darkOnly)}>
            {t("Find a game")} <Zap aria-hidden />
          </span>
        </Link>

        <div data-card="mid" className={cn(styles.mid, styles.rise)}>
          <div className={styles.midBody}>
            <div className={cn(styles.pitchBand, open && styles.pitchBandOpen)}>
              <h2 data-peek className={styles.pitchBandTitle}>
                {t("Fields available near you")}
              </h2>
              <span className={styles.pitchBandText}>{t("See open hours and prices at:")}</span>
              <div data-picker className={styles.where}>
                <span aria-hidden className={styles.thumb}>
                  <Image src={field.image_url} alt="" fill sizes="2.5rem" className={styles.cover} />
                </span>
                <span className={styles.whereName}>{[field.name, field.sub_city].filter(Boolean).join(", ")}</span>
                <button
                  type="button"
                  aria-haspopup="listbox"
                  aria-expanded={open}
                  onClick={() => setOpen((v) => !v)}
                  className={styles.change}
                >
                  {t("Change")}
                </button>
                {menu}
              </div>
            </div>

            <div className={styles.panel}>
              <div className={styles.panelBlock}>
                <div className={styles.panelRow}>
                  <span className={styles.label}>{t("Price per hour")}</span>
                  <span aria-hidden className={styles.tagChip}>
                    <CalendarDays />
                    <span className={styles.tagRule} />
                    <span className={styles.tagWindow}>
                      <span key={tag} className={styles.tagText}>
                        {t(TAGS[tag])}
                      </span>
                    </span>
                    <ChevronRight />
                  </span>
                </div>
                <div className={cn(styles.panelRow, styles.panelRowTight)}>
                  <span className={styles.sizePill}>{field.field_type}</span>
                  <span className={styles.price}>
                    <Birr amount={field.price_per_hour} />
                  </span>
                </div>
                {slot && (
                  <span className={styles.slotChip}>
                    <Clock aria-hidden />
                    {`${t("Open")} ${t(slot.day)}, ${slot.start} ${t("to")} ${slot.end}`}
                  </span>
                )}
              </div>

              <div className={styles.panelBlock}>
                <span className={styles.label}>{group ? t("Each player pays") : t("You pay")}</span>
                <div className={styles.panelRow}>
                  <div className={styles.pickRow}>
                    <div role="radiogroup" aria-label={t("Book as")} className={styles.segment}>
                      {[false, true].map((g) => (
                        <button
                          key={String(g)}
                          type="button"
                          role="radio"
                          aria-checked={group === g}
                          onClick={() => setGroup(g)}
                          className={styles.segmentBtn}
                        >
                          {g ? t("Group") : t("Solo")}
                        </button>
                      ))}
                    </div>
                    {group && (
                      <div className={styles.stepper}>
                        <button type="button" aria-label={t("Fewer players")} onClick={() => setPlayers((n) => Math.max(2, n - 1))} className={styles.stepBtn}>
                          <Minus aria-hidden />
                        </button>
                        <span className={styles.stepValue}>{players}</span>
                        <button type="button" aria-label={t("More players")} onClick={() => setPlayers((n) => Math.min(22, n + 1))} className={styles.stepBtn}>
                          <Plus aria-hidden />
                        </button>
                      </div>
                    )}
                  </div>
                  <span className={cn(styles.price, styles.priceGreen)}>
                    <Birr amount={share} />
                  </span>
                </div>
              </div>

              <div className={styles.facts}>
                <div className={cn(styles.fact, styles.factWhere)}>
                  <span aria-hidden className={styles.factIcon}>
                    <MapPin />
                  </span>
                  <span>
                    <span className={styles.muted}>{t("Where")}</span>
                    <strong>{[field.name, field.sub_city].filter(Boolean).join(", ")}</strong>
                  </span>
                </div>
                <div className={cn(styles.fact, styles.factBox)}>
                  <span aria-hidden className={styles.factIcon}>
                    <ShieldCheck />
                  </span>
                  <span>
                    <span className={styles.muted}>{t("Dues")}</span>
                    <strong>{group ? t("Tracked per player") : t("Paid by you")}</strong>
                  </span>
                  <span className={styles.sharePill}>{group ? `${players} ${t("shares")}` : t("1 share")}</span>
                </div>
              </div>

              <Link href={`/fields/${field.id}`} className={cn(styles.cardBtn, styles.bookBtn)}>
                {t("Book this field")} <CalendarCheck aria-hidden />
              </Link>
            </div>
          </div>
        </div>

        <Link href="/login" data-card="manage" className={cn(styles.side, styles.rise, styles.riseRight, styles.sideManage)}>
          <span aria-hidden className={styles.sideBg}>
            <Image src="/landing/manage-bright.webp" alt="" fill sizes="(max-width: 959px) 480px, 370px" quality={90} className={styles.cover} />
          </span>
          <span aria-hidden className={styles.fx} />
          <span className={styles.sideCopy}>
            <span data-peek className={styles.sideTitle}>
              {t("Manage a field?")}
            </span>
            <span className={styles.sideText}>{t("Fill your pitch fairly and see who paid at a glance.")}</span>
          </span>
          <span aria-hidden className={styles.photo}>
            <Image src="/landing/manage-runner-dark.webp" alt="" fill sizes="(max-width: 959px) 480px, 370px" quality={90} className={cn(styles.cover, styles.nightOnly, styles.runner)} />
            <span className={styles.photoFade} />
            <span ref={fillRef} className={styles.fillPill}>
              <span className={styles.fillArrow}>
                <ArrowUp />
              </span>
              {t("Filled")}
              <strong>
                {filled} {t("of")} 10
              </strong>
            </span>
            <span className={styles.fillChip}>
              <ShieldCheck />
              {t("Dues tracked per player")}
            </span>
          </span>
          <span className={cn(styles.cardBtn, styles.footBtn)}>
            {t("List your field")} <ClipboardList aria-hidden />
          </span>
        </Link>
      </div>
    </section>
  );
}
