"use client";

import { useEffect, useRef } from "react";
import {
  Search,
  CalendarClock,
  UserPlus,
  Trophy,
  type LucideIcon,
} from "lucide-react";
import { Reveal } from "@/components/reveal";
import { DisplayTitle } from "@/components/display-title";
import { useT } from "@/lib/i18n";

type Step = { icon: LucideIcon; title: string; desc: string };

/** Green soccer ball. */
function SoccerBall() {
  return (
    <svg viewBox="0 0 48 48" width="42" height="42" aria-hidden className="hiw-ball-svg">
      <circle cx="24" cy="24" r="21" fill="#22c55e" stroke="#14532d" strokeWidth="1.6" />
      <path d="M24 14 l6.3 4.6 -2.4 7.4 h-7.8 l-2.4 -7.4 z" fill="#0b3d1f" />
      <g stroke="#0b3d1f" strokeWidth="1.7" fill="none" strokeLinecap="round">
        <path d="M24 14 V6.5" />
        <path d="M30.3 18.6 l6.4 -2.6" />
        <path d="M27.9 26 l4.7 6" />
        <path d="M20.1 26 l-4.7 6" />
        <path d="M17.7 18.6 l-6.4 -2.6" />
      </g>
    </svg>
  );
}

/** Football boot (side view, toe pointing at the ball). */
function Boot() {
  return (
    <svg viewBox="0 0 64 48" width="54" height="40" aria-hidden className="hiw-boot-svg">
      <path d="M18 3 q0 -3 5.5 -3 q5.5 0 5.5 3 l0 16 l-11 0 z" fill="#334155" />
      <path
        d="M16 18 q-6 1 -6 9 l0 4 q0 6 7 6 l30 0 q7 0 7 -6 q0 -5 -8 -7 l-16 -4 q-3 -8 -11 -6 z"
        fill="#1e293b"
      />
      <rect x="9" y="36" width="42" height="5" rx="2.5" fill="#0f172a" />
      <g stroke="#64748b" strokeWidth="1.4" strokeLinecap="round">
        <path d="M22 22 l6 3" />
        <path d="M23 26 l6 3" />
        <path d="M24 30 l6 3" />
      </g>
    </svg>
  );
}

/**
 * "How it works": a vertical timeline whose centre line fills green and a
 * glowing light trails your scroll down it, cards fade in the first time they
 * enter view, dots light up as the light reaches them, and a boot kicks a green ball
 * into a burst of balls when tapped.
 */
export function HowItWorks() {
  const t = useT();
  const rootRef = useRef<HTMLDivElement>(null);
  const fillRef = useRef<HTMLDivElement>(null);
  const lightRef = useRef<HTMLDivElement>(null);
  const burstRef = useRef<HTMLDivElement>(null);
  const kickerRef = useRef<HTMLButtonElement>(null);
  const ballRef = useRef<HTMLSpanElement>(null);

  const steps: Step[] = [
    {
      icon: Search,
      title: t("Find a field", "ሜዳ ያግኙ"),
      desc: t(
        "Search pitches near you by sub-city, field type, and price per hour. See what is open tonight and later this week, with clear photos and details, so you always know exactly where you are heading.",
        "በአቅራቢያዎ ያሉ ሜዳዎችን በክፍለ ከተማ፣ በሜዳ አይነት እና በሰዓት ዋጋ ይፈልጉ። ዛሬ ማታ እና በዚህ ሳምንት ክፍት የሆነውን በግልጽ ፎቶዎችና ዝርዝሮች ይመልከቱ፣ ስለዚህ የት እንደሚሄዱ ሁልጊዜ ያውቃሉ።",
      ),
    },
    {
      icon: CalendarClock,
      title: t("Pick a slot or group", "ክፍተት ወይም ቡድን ይምረጡ"),
      desc: t(
        "Choose a published time slot instead of racing to the gate, or join an open group that already has a game going. Filter by time, format, and skill level to find the one that fits you best.",
        "ወደ በሩ ከመሮጥ ይልቅ የታተመ የሰዓት ክፍተት ይምረጡ፣ ወይም ጨዋታ የጀመረ ክፍት ቡድን ይቀላቀሉ። በሰዓት፣ በአይነት እና በክህሎት ደረጃ በማጣራት ለእርስዎ የሚስማማውን ያግኙ።",
      ),
    },
    {
      icon: UserPlus,
      title: t("Apply & get accepted", "ያመልክቱ እና ይቀበሉ"),
      desc: t(
        "Send a quick application in a couple of taps and the organizer reviews it. Once they confirm you, your spot is locked in and everyone in the game can see the final line-up.",
        "በጥቂት ጠቅታዎች ፈጣን ማመልከቻ ይላኩ አዘጋጁም ይገመግመዋል። ካረጋገጡልዎ በኋላ ቦታዎ ተያዘ እና በጨዋታው ውስጥ ያሉ ሁሉም የመጨረሻውን ዝርዝር ማየት ይችላሉ።",
      ),
    },
    {
      icon: Trophy,
      title: t("Show up & play", "ይምጡ እና ይጫወቱ"),
      desc: t(
        "Get one clear set of match details: the field, the time, your teammates, and the payment. Just show up, play your game, and rate the experience afterward so the next match runs even smoother.",
        "አንድ ግልጽ የጨዋታ ዝርዝር ያግኙ፦ ሜዳው፣ ሰዓቱ፣ የቡድን አጋሮችዎ እና ክፍያው። ብቅ ይበሉ፣ ጨዋታዎን ይጫወቱ እና ቀጣዩ ጨዋታ የበለጠ በተሳለጠ እንዲሄድ ተሞክሮውን ደረጃ ይስጡ።",
      ),
    },
  ];

  useEffect(() => {
    const root = rootRef.current;
    const fill = fillRef.current;
    const light = lightRef.current;
    if (!root || !fill || !light) return;

    const stepEls = Array.from(root.querySelectorAll<HTMLElement>(".hiw-step"));
    const dotEls = stepEls.map((s) => s.querySelector<HTMLElement>(".hiw-dot"));

    // Cards fade in once, the first time they enter the viewport.
    const io = new IntersectionObserver(
      (entries) =>
        entries.forEach((e) => {
          if (!e.isIntersecting) return;
          e.target.classList.add("hiw-in");
          io.unobserve(e.target);
        }),
      { threshold: 0.32, rootMargin: "0px 0px -8% 0px" },
    );
    stepEls.forEach((el) => io.observe(el));

    // Dot centres from the top of the timeline, measured on resize so the frame
    // loop never reads layout after its own style writes.
    let dotYs: number[] = [];
    const measure = () => {
      const top = root.getBoundingClientRect().top;
      dotYs = dotEls.map((dot) => {
        if (!dot) return Infinity;
        const r = dot.getBoundingClientRect();
        return r.top + r.height / 2 - top;
      });
    };
    measure();
    const resize = new ResizeObserver(measure);
    resize.observe(root);

    // The light trails the scroll (eased), the fill follows it, and each dot
    // lights up once the light has reached it. The loop runs only while the
    // timeline is on screen and the light is still catching up; the easing is
    // scaled by frame time, so a slow device trails no further behind.
    let raf = 0;
    let cur = 0;
    let last = 0;
    const tick = (now: number) => {
      const rect = root.getBoundingClientRect();
      const h = rect.height || 1;
      const target = Math.max(0, Math.min(h, window.innerHeight * 0.5 - rect.top));
      const dt = last ? Math.min(now - last, 100) : 16.7;
      last = now;
      cur += (target - cur) * (1 - Math.pow(0.88, dt / 16.7));
      if (Math.abs(target - cur) < 0.5) cur = target;
      const p = cur / h;
      fill.style.transform = `translateX(-50%) scaleY(${p})`;
      light.style.transform = `translate(-50%, ${cur}px)`;
      light.style.opacity = p > 0.003 && p < 0.997 ? "1" : "0";
      stepEls.forEach((s, i) => s.classList.toggle("hiw-lit", cur >= dotYs[i] - 4));
      raf = cur === target ? 0 : requestAnimationFrame(tick);
    };
    const start = () => {
      if (raf) return;
      last = 0;
      raf = requestAnimationFrame(tick);
    };
    const stop = () => {
      cancelAnimationFrame(raf);
      raf = 0;
    };

    const view = new IntersectionObserver(([entry]) => {
      if (entry.isIntersecting) {
        window.addEventListener("scroll", start, { passive: true });
        start();
      } else {
        window.removeEventListener("scroll", start);
        stop();
      }
    });
    view.observe(root);

    return () => {
      io.disconnect();
      resize.disconnect();
      view.disconnect();
      window.removeEventListener("scroll", start);
      stop();
    };
  }, []);

  const kick = () => {
    const kicker = kickerRef.current;
    const burst = burstRef.current;
    const ball = ballRef.current;
    if (kicker) {
      kicker.classList.remove("kicking");
      void kicker.offsetWidth; // restart the animation
      kicker.classList.add("kicking");
      window.setTimeout(() => kicker.classList.remove("kicking"), 650);
    }
    const svg = ball?.firstElementChild;
    if (!burst || !svg) return;
    for (let i = 0; i < 24; i++) {
      const fly = document.createElement("span");
      fly.className = "hiw-flyball";
      fly.appendChild(svg.cloneNode(true));
      const angle = Math.random() * Math.PI * 2;
      const dist = 130 + Math.random() * 230;
      fly.style.setProperty("--tx", `${Math.cos(angle) * dist}px`);
      fly.style.setProperty("--ty", `${Math.sin(angle) * dist + 80}px`);
      fly.style.setProperty("--r", `${Math.random() * 720 - 360}deg`);
      fly.style.setProperty("--s", `${0.6 + Math.random() * 0.8}`);
      fly.style.animationDelay = `${Math.random() * 80}ms`;
      fly.addEventListener("animationend", () => fly.remove());
      burst.appendChild(fly);
    }
  };

  return (
    <section className="kx-section kx-landing-surface hiw-font" id="how-it-works">
      <div className="container">
        <Reveal className="mx-auto max-w-2xl text-center">
          <span className="kx-eyebrow">{t("Step by step", "ደረጃ በደረጃ")}</span>
          <DisplayTitle className="mt-4" text={t("How it works", "እንዴት እንደሚሰራ")} />
        </Reveal>

        <div ref={rootRef} className="hiw-timeline">
          <div aria-hidden className="hiw-line" />
          <div aria-hidden ref={fillRef} className="hiw-line-fill" />
          <div aria-hidden ref={lightRef} className="hiw-light" />

          {steps.map((step, i) => (
            <div
              key={step.title}
              className={`hiw-step ${i % 2 === 0 ? "hiw-step--right" : "hiw-step--left"}`}
            >
              <span aria-hidden className="hiw-dot" />
              <div className="hiw-card">
                <span className="hiw-card__icon">
                  <step.icon className="h-4 w-4" />
                </span>
                <p className="hiw-card__text">
                  <strong className="hiw-card__title">{step.title}.</strong>{" "}
                  {step.desc}
                </p>
              </div>
            </div>
          ))}

          <div className="hiw-end">
            <div aria-hidden ref={burstRef} className="hiw-burst" />
            <button
              ref={kickerRef}
              type="button"
              onClick={kick}
              className="hiw-kicker"
              aria-label={t("Kick the ball", "ኳሱን ምታ")}
            >
              <span aria-hidden className="hiw-boot">
                <Boot />
              </span>
              <span aria-hidden ref={ballRef} className="hiw-ball">
                <SoccerBall />
              </span>
            </button>
          </div>
        </div>
      </div>
    </section>
  );
}
