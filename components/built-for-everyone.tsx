"use client";

// ---------------------------------------------------------------------------
// "Built for everyone on the pitch", from the Landing Sections v2 template:
// three role cards, each a photo of a real Addis pitch with the role pill on
// it, then what that role gets and the way in.
// ---------------------------------------------------------------------------

import Link from "next/link";
import Image from "next/image";
import { useEffect, useRef, useState } from "react";
import {
  ArrowRight,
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
  UserRound,
  Users,
  Zap,
  type LucideIcon,
} from "lucide-react";
import { DisplayTitle } from "@/components/display-title";
import { useT } from "@/lib/i18n";
import styles from "./built-for-everyone.module.css";

type Role = {
  key: string;
  icon: LucideIcon;
  img: string;
  alt: string;
  pill: string;
  live: string;
  title: string;
  sub: string;
  points: { icon: LucideIcon; text: string }[];
  cta: string;
  href: string;
};

export function BuiltForEveryone() {
  const t = useT();
  const [seen, setSeen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const io = new IntersectionObserver(
      ([entry]) => {
        if (!entry.isIntersecting) return;
        setSeen(true);
        io.disconnect();
      },
      { threshold: 0.05 },
    );
    io.observe(el);
    return () => io.disconnect();
  }, []);

  const roles: Role[] = [
    {
      key: "players",
      icon: UserRound,
      img: "/landing-page-assets/role-players.webp",
      alt: t("Players waiting beside a floodlit pitch", "በብርሃን የበራ ሜዳ አጠገብ የሚጠብቁ ተጫዋቾች"),
      pill: t("Players", "ተጫዋቾች"),
      live: t("Sat 8:00 · 2 spots left", "ቅዳሜ 8:00 · 2 ቦታ ቀርቷል"),
      title: t("Just want to play?", "መጫወት ብቻ ይፈልጋሉ?"),
      sub: t("Find a game near you without calling around.", "ሳይደውሉ በአቅራቢያዎ ጨዋታ ያግኙ።"),
      points: [
        { icon: Search, text: t("Browse nearby fields and open groups", "በአቅራቢያ ያሉ ሜዳዎችን እና ክፍት ቡድኖችን ይመልከቱ") },
        { icon: Trophy, text: t("Filter by skill level and area", "በክህሎት ደረጃ እና በአካባቢ ያጣሩ") },
        { icon: Zap, text: t("Apply to join with one tap", "በአንድ ንክኪ ለመቀላቀል ያመልክቱ") },
        { icon: CalendarDays, text: t("Track your upcoming matches", "መጪ ጨዋታዎችዎን ይከታተሉ") },
      ],
      cta: t("Find a game", "ጨዋታ ያግኙ"),
      href: "/groups",
    },
    {
      key: "organizers",
      icon: Users,
      img: "/landing-page-assets/role-organizers.webp",
      alt: t("A group huddled on the pitch", "ሜዳ ላይ የተሰበሰበ ቡድን"),
      pill: t("Organizers", "አደራጆች"),
      live: t("3 new join requests", "3 አዲስ የመቀላቀል ጥያቄዎች"),
      title: t("Manage your group?", "ቡድንዎን ያስተዳድራሉ?"),
      sub: t("Keep your squad full and every match on schedule.", "ቡድንዎን ሙሉ እና እያንዳንዱን ጨዋታ በሰዓቱ ያቆዩ።"),
      points: [
        { icon: Plus, text: t("Create and manage football groups", "የእግር ኳስ ቡድኖችን ይፍጠሩ እና ያስተዳድሩ") },
        { icon: ShieldCheck, text: t("Approve or reject join requests", "የመቀላቀል ጥያቄዎችን ያጽድቁ ወይም ውድቅ ያድርጉ") },
        { icon: CalendarClock, text: t("Schedule matches and track attendance", "ጨዋታዎችን ያቅዱ እና መገኘትን ይከታተሉ") },
        { icon: Megaphone, text: t("Share updates with members", "ለአባላት ዝማኔዎችን ያጋሩ") },
      ],
      cta: t("Manage groups", "ቡድኖችን ያስተዳድሩ"),
      href: "/groups/create",
    },
    {
      key: "operators",
      icon: MapPin,
      img: "/landing-page-assets/role-operators.webp",
      alt: t("A pitch seen from above in the city", "ከከተማው በላይ የሚታይ ሜዳ"),
      pill: t("Operators", "አንቀሳቃሾች"),
      live: t("4 slots open today", "ዛሬ 4 ክፍት ሰዓቶች"),
      title: t("Manage a field?", "ሜዳ ያስተዳድራሉ?"),
      sub: t("Fill your pitch fairly and see who paid at a glance.", "ሜዳዎን በፍትሃዊነት ይሙሉ፣ ማን እንደከፈለ በቅጽበት ይመልከቱ።"),
      points: [
        { icon: MapPin, text: t("List your field and availability", "ሜዳዎን እና ክፍት ሰዓቶችን ይዘርዝሩ") },
        { icon: Clock, text: t("Manage bookings and time slots", "ማስያዣዎችን እና ሰዓቶችን ያስተዳድሩ") },
        { icon: ClipboardList, text: t("Track usage and upcoming matches", "አጠቃቀምን እና መጪ ጨዋታዎችን ይከታተሉ") },
        { icon: Globe, text: t("Reach more nearby players", "ብዙ በአቅራቢያ ያሉ ተጫዋቾችን ይድረሱ") },
      ],
      cta: t("List your field", "ሜዳዎን ይዘርዝሩ"),
      href: "/support",
    },
  ];

  return (
    <section className={styles.band} id="built-for-everyone">
      <div ref={ref} className={styles.inner}>
        <div className={`${styles.head} ${seen ? styles.isIn : ""}`}>
          <span className={styles.eyebrow}>
            <span aria-hidden className={styles.dot} />
            {t("For everyone", "ለሁሉም")}
          </span>
          <DisplayTitle
            className={styles.title}
            text={t("Built for everyone on the", "በሜዳው ላይ ላለ")}
            accent={t("pitch", "ለሁሉም የተሰራ")}
            accentClassName={styles.accent}
          />
          <p className={styles.lead}>
            {t(
              "Whether you play, organize, or run a field, Kuas Meda has a home for you.",
              "ቢጫወቱ፣ ቢያደራጁ ወይም ሜዳ ቢያስተዳድሩ፣ ኳስ ሜዳ ቦታ አለው።",
            )}
          </p>
        </div>

        <div className={styles.grid}>
          {roles.map((role, i) => {
            const Icon = role.icon;
            return (
              <article
                key={role.key}
                style={{ transitionDelay: seen ? "0s" : `${0.15 + i * 0.1}s` }}
                className={`${styles.card} ${styles[role.key]} ${seen ? styles.isIn : ""}`}
              >
                <div className={styles.media}>
                  <Image
                    src={role.img}
                    alt={role.alt}
                    fill
                    sizes="(max-width: 700px) 92vw, (max-width: 1100px) 46vw, 380px"
                    className={styles.photo}
                  />
                  <span aria-hidden className={styles.mediaScrim} />
                  <span className={styles.pill}>
                    <span className={styles.pillIcon}>
                      <Icon className={styles.icon12} />
                    </span>
                    {role.pill}
                  </span>
                  <span className={styles.liveChip}>
                    <span aria-hidden className={styles.liveDot} />
                    {role.live}
                  </span>
                </div>

                <div className={styles.body}>
                  <h3 className={styles.cardTitle}>{role.title}</h3>
                  <p className={styles.cardSub}>{role.sub}</p>
                  <div className={styles.points}>
                    {role.points.map((point) => {
                      const PointIcon = point.icon;
                      return (
                        <div key={point.text} className={styles.point}>
                          <span className={styles.pointIcon}>
                            <PointIcon className={styles.icon15} />
                          </span>
                          <span className={styles.pointText}>{point.text}</span>
                        </div>
                      );
                    })}
                  </div>
                  <Link href={role.href} className={styles.cta}>
                    {role.cta}
                    <ArrowRight aria-hidden className={styles.ctaArrow} />
                  </Link>
                </div>
              </article>
            );
          })}
        </div>
      </div>
    </section>
  );
}
