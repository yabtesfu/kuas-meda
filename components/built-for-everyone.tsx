"use client";

// ---------------------------------------------------------------------------
// "Built for everyone on the pitch": three role cards, each a dark card over
// its own night photograph, then what that role gets and the way in. Every
// role keeps its own identity inside the palette: players are kinetic (Anton
// title, round glowing chips, pitch markings, green), organizers are
// structured (tight title, square chips, dot grid, sky blue), operators are
// operational (tracked caps title, outlined chips, slot grid, floodlight
// amber). The role hue runs through the kicker, the chips, the pattern, the
// button and its hover glow.
//
// Motion: the title rises word by word and the cards are dealt in one after
// another, each settling its photo, then its copy, rows and button (the
// choreography lives in the stylesheet, keyed on Reveal's .is-visible). On a
// pointer the cards tilt toward it through TiltCard.
// ---------------------------------------------------------------------------

import Link from "next/link";
import Image from "next/image";
import {
  CalendarClock,
  CalendarDays,
  ClipboardList,
  Clock,
  Globe,
  MapPin,
  Megaphone,
  Plus,
  Search,
  ShieldCheck,
  Trophy,
  Users,
  Zap,
  type LucideIcon,
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { DisplayTitle } from "@/components/display-title";
import { Reveal } from "@/components/reveal";
import { TiltCard } from "@/components/tilt-card";
import { useT } from "@/lib/i18n";
import styles from "./built-for-everyone.module.css";

type Role = {
  key: "players" | "organizers" | "operators";
  img: string;
  position: string;
  alt: string;
  badge: "default" | "navy" | "outline";
  pill: string;
  live: string;
  kicker: string;
  title: string;
  sub: string;
  points: { icon: LucideIcon; text: string }[];
  cta: string;
  ctaIcon: LucideIcon;
  href: string;
};

export function BuiltForEveryone() {
  const t = useT();

  const roles: Role[] = [
    {
      key: "players",
      img: "/landing-page-assets/role-bg-players.jpeg",
      position: "center 72%",
      alt: t("Players running under a single floodlight at night", "በሌሊት በአንድ የመብራት ምሰሶ ስር የሚሮጡ ተጫዋቾች"),
      badge: "default",
      pill: t("Players", "ተጫዋቾች"),
      live: t("Sat 8:00 · 2 spots left", "ቅዳሜ 8:00 · 2 ቦታ ቀርቷል"),
      kicker: t("01 · Play", "01 · ይጫወቱ"),
      title: t("Just want to play?", "መጫወት ብቻ ይፈልጋሉ?"),
      sub: t("Find a game near you without calling around.", "ሳይደውሉ በአቅራቢያዎ ጨዋታ ያግኙ።"),
      points: [
        { icon: Search, text: t("Browse nearby fields and open groups", "በአቅራቢያ ያሉ ሜዳዎችን እና ክፍት ቡድኖችን ይመልከቱ") },
        { icon: Trophy, text: t("Filter by skill level and area", "በክህሎት ደረጃ እና በአካባቢ ያጣሩ") },
        { icon: Zap, text: t("Apply to join with one tap", "በአንድ ንክኪ ለመቀላቀል ያመልክቱ") },
        { icon: CalendarDays, text: t("Track your upcoming matches", "መጪ ጨዋታዎችዎን ይከታተሉ") },
      ],
      cta: t("Find a game", "ጨዋታ ያግኙ"),
      ctaIcon: Zap,
      href: "/groups",
    },
    {
      key: "organizers",
      img: "/landing-page-assets/role-bg-organizers.jpeg",
      position: "center 45%",
      alt: t("Boots and a helmet in the locker room before kickoff", "ከጨዋታ በፊት በመልበሻ ክፍል ውስጥ ጫማዎች እና የራስ ቁር"),
      badge: "navy",
      pill: t("Organizers", "አደራጆች"),
      live: t("3 new join requests", "3 አዲስ የመቀላቀል ጥያቄዎች"),
      kicker: t("02 · Organize", "02 · ያደራጁ"),
      title: t("Manage your group?", "ቡድንዎን ያስተዳድራሉ?"),
      sub: t("Keep your squad full and every match on schedule.", "ቡድንዎን ሙሉ እና እያንዳንዱን ጨዋታ በሰዓቱ ያቆዩ።"),
      points: [
        { icon: Plus, text: t("Create and manage football groups", "የእግር ኳስ ቡድኖችን ይፍጠሩ እና ያስተዳድሩ") },
        { icon: ShieldCheck, text: t("Approve or reject join requests", "የመቀላቀል ጥያቄዎችን ያጽድቁ ወይም ውድቅ ያድርጉ") },
        { icon: CalendarClock, text: t("Schedule matches and track attendance", "ጨዋታዎችን ያቅዱ እና መገኘትን ይከታተሉ") },
        { icon: Megaphone, text: t("Share updates with members", "ለአባላት ዝማኔዎችን ያጋሩ") },
      ],
      cta: t("Manage groups", "ቡድኖችን ያስተዳድሩ"),
      ctaIcon: Users,
      href: "/groups/create",
    },
    {
      key: "operators",
      img: "/landing-page-assets/role-bg-operators.jpeg",
      position: "center 60%",
      alt: t("A ball on a rain soaked pitch under stadium lights", "በስታዲየም መብራቶች ስር በዝናብ በራሰ ሜዳ ላይ ያለ ኳስ"),
      badge: "outline",
      pill: t("Operators", "አንቀሳቃሾች"),
      live: t("4 slots open today", "ዛሬ 4 ክፍት ሰዓቶች"),
      kicker: t("03 · Operate", "03 · ያስተዳድሩ"),
      title: t("Manage a field?", "ሜዳ ያስተዳድራሉ?"),
      sub: t("Fill your pitch fairly and see who paid at a glance.", "ሜዳዎን በፍትሃዊነት ይሙሉ፣ ማን እንደከፈለ በቅጽበት ይመልከቱ።"),
      points: [
        { icon: MapPin, text: t("List your field and availability", "ሜዳዎን እና ክፍት ሰዓቶችን ይዘርዝሩ") },
        { icon: Clock, text: t("Manage bookings and time slots", "ማስያዣዎችን እና ሰዓቶችን ያስተዳድሩ") },
        { icon: ClipboardList, text: t("Track usage and upcoming matches", "አጠቃቀምን እና መጪ ጨዋታዎችን ይከታተሉ") },
        { icon: Globe, text: t("Reach more nearby players", "ብዙ በአቅራቢያ ያሉ ተጫዋቾችን ይድረሱ") },
      ],
      cta: t("List your field", "ሜዳዎን ይዘርዝሩ"),
      ctaIcon: ClipboardList,
      href: "/support",
    },
  ];

  return (
    <section className={styles.band} id="built-for-everyone">
      <div className={styles.inner}>
        <Reveal className={styles.head}>
          <span className={styles.eyebrow}>
            <span aria-hidden className={styles.dot} />
            {t("For everyone", "ለሁሉም")}
          </span>
          <DisplayTitle
            className={styles.title}
            text={t("Built for everyone on the", "በሜዳው ላይ ላለ")}
            accent={t("pitch", "ለሁሉም የተሰራ")}
            accentClassName={styles.accent}
            split
          />
          <p className={styles.lead}>
            {t(
              "Whether you play, organize, or run a field, Kuas Meda has a home for you.",
              "ቢጫወቱ፣ ቢያደራጁ ወይም ሜዳ ቢያስተዳድሩ፣ ኳስ ሜዳ ቦታ አለው።",
            )}
          </p>
        </Reveal>

        <div className={styles.grid}>
          {roles.map((role, i) => {
            const CtaIcon = role.ctaIcon;
            return (
              <Reveal key={role.key} className={styles.deal} delay={i * 110}>
                <TiltCard className={styles.tilt} max={6} lift={6} scale={1.015}>
                  {/* Always dark: `dark` scopes the theme tokens to the card. */}
                  <article
                    className={`dark ${styles.card} ${styles[role.key]}`}
                    style={{ ["--i" as string]: i }}
                  >
                    <Image
                      src={role.img}
                      alt={role.alt}
                      fill
                      sizes="(max-width: 700px) 92vw, (max-width: 1100px) 46vw, 430px"
                      className={styles.photo}
                      style={{ objectPosition: role.position }}
                    />
                    <span aria-hidden className={styles.tint} />
                    <span aria-hidden className={styles.scrim} />
                    <span aria-hidden className={styles.pattern} />

                    <div className={styles.top}>
                      <Badge variant={role.badge}>{role.pill}</Badge>
                      <span className={styles.live}>
                        <span aria-hidden className={styles.liveDot} />
                        {role.live}
                      </span>
                    </div>

                    <div className={styles.intro}>
                      <span className={styles.kicker}>{role.kicker}</span>
                      <h3 className={styles.cardTitle}>
                        <span aria-hidden lang="tr">{role.title}</span>
                        <span className="sr-only">{role.title}</span>
                      </h3>
                      <p className={styles.cardSub}>{role.sub}</p>
                    </div>

                    <div className={styles.points}>
                      {role.points.map((point) => {
                        const PointIcon = point.icon;
                        return (
                          <span key={point.text} className={styles.point}>
                            <span className={styles.chip}>
                              <PointIcon className={styles.icon15} />
                            </span>
                            {point.text}
                          </span>
                        );
                      })}
                    </div>

                    <div className={styles.ctaWrap}>
                      <Link href={role.href} className={styles.cta}>
                        {role.cta}
                        <CtaIcon aria-hidden className={styles.icon15} />
                      </Link>
                    </div>
                  </article>
                </TiltCard>
              </Reveal>
            );
          })}
        </div>
      </div>
    </section>
  );
}
