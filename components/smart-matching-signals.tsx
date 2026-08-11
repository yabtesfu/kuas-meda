"use client";

import { useState } from "react";
import { MapPin, Target, ShieldCheck, Clock3, type LucideIcon } from "lucide-react";
import { Reveal } from "@/components/reveal";
import { useT } from "@/lib/i18n";

type Signal = {
  file: string;
  Icon: LucideIcon;
  label: string;
  alt: string;
  desc: string;
};

/**
 * The four matching signals. Each icon is an optimized, looping animated WebP
 * served from /public/matching/<file>.webp, tinted green with a CSS filter and
 * screen blend so it glows on the dark card. If a file is ever missing the card
 * falls back to a plain line icon.
 */
export function SmartMatchingSignals() {
  const t = useT();

  const signals: Signal[] = [
    {
      file: "distance",
      Icon: MapPin,
      label: t("Distance", "ርቀት"),
      alt: t("Distance matching animation", "የርቀት ማዛመድ እነማ"),
      desc: t(
        "Finds groups and fields closest to the player's current or selected location.",
        "ለተጫዋቹ የአሁኑ ወይም የተመረጠ ቦታ ቅርብ የሆኑ ቡድኖችን እና ሜዳዎችን ያገኛል።",
      ),
    },
    {
      file: "skill-match",
      Icon: Target,
      label: t("Skill match", "የክህሎት ተመሳሳይነት"),
      alt: t("Skill match animation", "የክህሎት ማዛመድ እነማ"),
      desc: t(
        "Recommends groups that fit the player's experience level and playing style.",
        "ከተጫዋቹ የልምድ ደረጃ እና የአጨዋወት ስልት ጋር የሚስማሙ ቡድኖችን ይመክራል።",
      ),
    },
    {
      file: "reliability",
      Icon: ShieldCheck,
      label: t("Reliability", "ታማኝነት"),
      alt: t("Reliability matching animation", "የታማኝነት ማዛመድ እነማ"),
      desc: t(
        "Prioritizes players with good attendance, payment history, and behavior.",
        "ጥሩ የመገኘት፣ የክፍያ ታሪክ እና ባህሪ ያላቸውን ተጫዋቾች ቅድሚያ ይሰጣል።",
      ),
    },
    {
      file: "time-fit",
      Icon: Clock3,
      label: t("Time fit", "የሰዓት ተስማሚነት"),
      alt: t("Time fit matching animation", "የሰዓት ተስማሚነት ማዛመድ እነማ"),
      desc: t(
        "Matches players with games that fit their preferred date and playing time.",
        "ተጫዋቾችን ከሚመርጡት ቀን እና የመጫወቻ ሰዓት ጋር ከሚስማሙ ጨዋታዎች ጋር ያዛምዳል።",
      ),
    },
  ];

  return (
    <div className="mt-16 grid gap-6 sm:grid-cols-2 lg:grid-cols-4">
      {signals.map((signal, index) => (
        <SignalCard key={signal.file} signal={signal} index={index} />
      ))}
    </div>
  );
}

function SignalCard({ signal, index }: { signal: Signal; index: number }) {
  const [error, setError] = useState(false);
  const [playing, setPlaying] = useState(false);

  // Default to the frozen first frame; only the animated WebP plays, and only
  // while hovered. Leaving swaps back to the poster, which resets it to 00:00.
  const src = `/matching/${signal.file}${playing ? "" : "-static"}.webp`;

  return (
    <Reveal delay={index * 90}>
      <div
        className="sm-card flex min-h-[26rem] flex-col items-center p-8 text-center"
        onPointerEnter={() => setPlaying(true)}
        onPointerLeave={() => setPlaying(false)}
      >
        <div className="flex flex-1 items-center justify-center">
          {error ? (
            <signal.Icon
              className="h-32 w-32 text-pitch-light"
              strokeWidth={1.5}
            />
          ) : (
            // eslint-disable-next-line @next/next/no-img-element
            <img
              src={src}
              alt={signal.alt}
              width={200}
              height={200}
              loading="lazy"
              decoding="async"
              onError={() => setError(true)}
              className="sm-gif h-[12.5rem] w-[12.5rem] max-w-full object-contain"
            />
          )}
        </div>
        <div className="text-[1.35rem] font-medium uppercase tracking-[0.05em] text-white">
          {signal.label}
        </div>
        <p className="mt-3.5 text-[0.95rem] leading-relaxed text-white/60">
          {signal.desc}
        </p>
      </div>
    </Reveal>
  );
}
