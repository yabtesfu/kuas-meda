"use client";

import { useEffect, useRef, type ReactNode } from "react";
import { DisplayTitle } from "@/components/display-title";
import { useT } from "@/lib/i18n";

type Step = {
  n: string;
  title: string;
  desc: string;
  icon: ReactNode;
};

/**
 * "The 4 Steps": four columns whose line-draw icon and number light up green
 * when active. A step activates on hover, and the section auto-cycles through
 * the steps while idle. Ported from the standalone template.
 */
export function FourSteps() {
  const t = useT();
  const gridRef = useRef<HTMLDivElement>(null);

  const steps: Step[] = [
    {
      n: "01",
      title: t("Find a field", "ሜዳ ያግኙ"),
      desc: t(
        "Browse pitches near you by sub-city, field type, and price per hour.",
        "በአቅራቢያዎ ያሉ ሜዳዎችን በክፍለ ከተማ፣ በሜዳ አይነት እና በሰዓት ዋጋ ይመልከቱ።",
      ),
      icon: (
        <svg
          width={160}
          height={160}
          viewBox="0 0 120 120"
          fill="none"
          stroke="currentColor"
          strokeWidth={4}
          strokeLinecap="round"
          strokeLinejoin="round"
        >
          <circle cx={48} cy={48} r={26} pathLength={100} style={{ strokeDasharray: "100 101" }} />
          <line x1={67} y1={67} x2={88} y2={88} pathLength={100} style={{ strokeDasharray: "100 101", animationDelay: "0.125s" }} />
          <circle cx={48} cy={48} r={9} pathLength={100} style={{ strokeDasharray: "100 101", animationDelay: "0.225s" }} />
          <line x1={48} y1={24} x2={48} y2={39} pathLength={100} style={{ strokeDasharray: "100 101", animationDelay: "0.275s" }} />
          <line x1={48} y1={57} x2={48} y2={72} pathLength={100} style={{ strokeDasharray: "100 101", animationDelay: "0.3s" }} />
          <line x1={95} y1={18} x2={95} y2={32} pathLength={100} style={{ strokeDasharray: "100 101", animationDelay: "0.375s" }} />
          <line x1={88} y1={25} x2={102} y2={25} pathLength={100} style={{ strokeDasharray: "100 101", animationDelay: "0.4s" }} />
          <line x1={16} y1={88} x2={24} y2={80} pathLength={100} style={{ strokeDasharray: "100 101", animationDelay: "0.45s" }} />
        </svg>
      ),
    },
    {
      n: "02",
      title: t("See real availability", "ትክክለኛ ክፍትነትን ይመልከቱ"),
      desc: t(
        "Choose a published time slot instead of arriving at a pitch that is already taken.",
        "ቀድሞ ወደተያዘ ሜዳ ከመሄድ ይልቅ የታተመ የሰዓት ክፍተት ይምረጡ።",
      ),
      icon: (
        <svg
          width={160}
          height={160}
          viewBox="0 0 120 120"
          fill="none"
          stroke="currentColor"
          strokeWidth={4}
          strokeLinecap="round"
          strokeLinejoin="round"
        >
          <rect x={20} y={26} width={54} height={54} rx={10} pathLength={100} style={{ strokeDasharray: "100 101" }} />
          <line x1={36} y1={18} x2={36} y2={34} pathLength={100} style={{ strokeDasharray: "100 101", animationDelay: "0.1s" }} />
          <line x1={58} y1={18} x2={58} y2={34} pathLength={100} style={{ strokeDasharray: "100 101", animationDelay: "0.125s" }} />
          <line x1={20} y1={44} x2={74} y2={44} pathLength={100} style={{ strokeDasharray: "100 101", animationDelay: "0.175s" }} />
          <circle cx={80} cy={78} r={20} pathLength={100} style={{ strokeDasharray: "100 101", animationDelay: "0.25s" }} />
          <path d="M80 68 v10 l8 5" pathLength={100} style={{ strokeDasharray: "100 101", animationDelay: "0.35s" }} />
          <line x1={96} y1={28} x2={104} y2={20} pathLength={100} style={{ strokeDasharray: "100 101", animationDelay: "0.425s" }} />
        </svg>
      ),
    },
    {
      n: "03",
      title: t("Join or create a group", "ቡድን ይቀላቀሉ ወይም ይፍጠሩ"),
      desc: t(
        "Join an open game as a solo player, or create a session for your own squad.",
        "እንደ ብቸኛ ተጫዋች ክፍት ጨዋታ ይቀላቀሉ፣ ወይም ለራስዎ ቡድን ክፍለ ጊዜ ይፍጠሩ።",
      ),
      icon: (
        <svg
          width={160}
          height={160}
          viewBox="0 0 120 120"
          fill="none"
          stroke="currentColor"
          strokeWidth={4}
          strokeLinecap="round"
          strokeLinejoin="round"
        >
          <circle cx={46} cy={38} r={15} pathLength={100} style={{ strokeDasharray: "100 101" }} />
          <path d="M20 88 c0 -15 12 -24 26 -24 s26 9 26 24" pathLength={100} style={{ strokeDasharray: "100 101", animationDelay: "0.1s" }} />
          <line x1={90} y1={50} x2={90} y2={76} pathLength={100} style={{ strokeDasharray: "100 101", animationDelay: "0.225s" }} />
          <line x1={77} y1={63} x2={103} y2={63} pathLength={100} style={{ strokeDasharray: "100 101", animationDelay: "0.25s" }} />
          <line x1={70} y1={20} x2={78} y2={12} pathLength={100} style={{ strokeDasharray: "100 101", animationDelay: "0.35s" }} />
          <line x1={14} y1={52} x2={24} y2={52} pathLength={100} style={{ strokeDasharray: "100 101", animationDelay: "0.4s" }} />
        </svg>
      ),
    },
    {
      n: "04",
      title: t("Book and play", "ያስይዙ እና ይጫወቱ"),
      desc: t(
        "Operators approve the booking and everyone receives one clear set of match details.",
        "አንቀሳቃሾች ማስያዣውን ያጸድቃሉ እና ሁሉም አንድ ግልጽ የጨዋታ ዝርዝር ያገኛሉ።",
      ),
      icon: (
        <svg
          width={160}
          height={160}
          viewBox="0 0 120 120"
          fill="none"
          stroke="currentColor"
          strokeWidth={4}
          strokeLinecap="round"
          strokeLinejoin="round"
        >
          <rect x={34} y={16} width={44} height={66} rx={9} pathLength={100} style={{ strokeDasharray: "100 101" }} />
          <line x1={46} y1={32} x2={66} y2={32} pathLength={100} style={{ strokeDasharray: "100 101", animationDelay: "0.1s" }} />
          <line x1={46} y1={44} x2={66} y2={44} pathLength={100} style={{ strokeDasharray: "100 101", animationDelay: "0.125s" }} />
          <line x1={46} y1={56} x2={58} y2={56} pathLength={100} style={{ strokeDasharray: "100 101", animationDelay: "0.15s" }} />
          <circle cx={84} cy={86} r={17} pathLength={100} style={{ strokeDasharray: "100 101", animationDelay: "0.225s" }} />
          <path d="M84 78 l7 5 -2.6 8 h-8.8 l-2.6 -8 z" pathLength={100} style={{ strokeDasharray: "100 101", animationDelay: "0.325s" }} />
          <line x1={16} y1={66} x2={26} y2={66} pathLength={100} style={{ strokeDasharray: "100 101", animationDelay: "0.4s" }} />
          <line x1={12} y1={78} x2={26} y2={78} pathLength={100} style={{ strokeDasharray: "100 101", animationDelay: "0.425s" }} />
          <line x1={18} y1={90} x2={26} y2={90} pathLength={100} style={{ strokeDasharray: "100 101", animationDelay: "0.45s" }} />
        </svg>
      ),
    },
  ];

  useEffect(() => {
    const CYCLE_MS = 2400;
    const grid = gridRef.current;
    if (!grid) return;

    const cols = Array.from(grid.querySelectorAll<HTMLElement>(".fs-step"));
    let active = -1;
    let hovering = false;

    const setActive = (i: number) => {
      active = i;
      cols.forEach((col, j) => {
        const on = j === i;
        col.classList.toggle("fs-active", on);
        col
          .querySelector(".fs-step-icon")
          ?.setAttribute("data-fs-active", String(on));
      });
    };

    const enter = cols.map((_, i) => () => {
      hovering = true;
      setActive(i);
    });
    cols.forEach((col, i) => col.addEventListener("mouseenter", enter[i]));
    const onLeave = () => {
      hovering = false;
    };
    grid.addEventListener("mouseleave", onLeave);

    setActive(0);
    const interval = window.setInterval(() => {
      if (!hovering) setActive((active + 1) % cols.length);
    }, CYCLE_MS);

    return () => {
      cols.forEach((col, i) => col.removeEventListener("mouseenter", enter[i]));
      grid.removeEventListener("mouseleave", onLeave);
      window.clearInterval(interval);
    };
  }, []);

  const feet = [
    { x: 16, y: 32, rot: 14, cy: -0.5, delay: "0s" },
    { x: 52, y: 13, rot: -14, cy: 0.5, delay: "0.5s" },
    { x: 88, y: 32, rot: 14, cy: -0.5, delay: "1s" },
    { x: 124, y: 13, rot: -14, cy: 0.5, delay: "1.5s" },
    { x: 160, y: 32, rot: 14, cy: -0.5, delay: "2s" },
  ];

  return (
    <section className="kx-section kx-canvas-dark border-t border-slate-200 dark:border-white/5">
      <div className="container">
        <div className="kx-sd-rise flex flex-col items-center text-center">
          <svg width={180} height={46} viewBox="0 0 180 46" fill="#4ade80" aria-hidden>
            {feet.map((f) => (
              <g
                key={f.x}
                className="fs-foot-print"
                transform={`translate(${f.x},${f.y}) rotate(${f.rot})`}
                style={{ animationDelay: f.delay }}
              >
                <ellipse cx={0} cy={0} rx={6} ry={3.5} />
                <circle cx={8.5} cy={f.cy} r={2.3} />
              </g>
            ))}
          </svg>
          <div className="mt-5 text-[0.8rem] font-medium uppercase tracking-[0.3em] text-pitch dark:text-pitch-light">
            {t("How a match comes together", "አንድ ጨዋታ እንዴት እንደሚሰበሰብ")}
          </div>
          <DisplayTitle
            className="mt-5 text-slate-900 dark:text-white"
            text={t("The", "አራቱ")}
            accent={t("4 Steps", "ደረጃዎች")}
          />
        </div>

        <div
          ref={gridRef}
          className="kx-sd-stagger mt-16 grid grid-cols-1 sm:grid-cols-2 lg:mt-24 lg:grid-cols-4"
        >
          {steps.map((step) => (
            <div
              key={step.n}
              className="fs-step kx-sd-rise relative flex min-h-[28rem] flex-col border-t border-slate-200 px-6 py-10 dark:border-white/10 sm:border-l"
            >
              <div className="fs-num text-[3.25rem] font-light leading-none">
                {step.n}
              </div>
              <div className="mt-5 text-[0.75rem] font-medium uppercase tracking-[0.24em] text-pitch dark:text-pitch-light">
                {t("Step", "ደረጃ")} {step.n}
              </div>
              <div className="mt-2.5 text-[1.35rem] font-medium uppercase tracking-[0.05em] text-slate-900 dark:text-white">
                {step.title}
              </div>
              <div
                className="fs-step-icon my-auto self-center"
                data-fs-active="false"
              >
                {step.icon}
              </div>
              <p className="text-[0.95rem] leading-relaxed text-slate-600 dark:text-white/60">
                {step.desc}
              </p>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}
