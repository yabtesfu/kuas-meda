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

/**
 * "How it works": a vertical timeline whose centre line fills green and a
 * glowing light trails your scroll down it, cards fade in the first time they
 * enter view, and dots light up as the light reaches them.
 */
export function HowItWorks() {
  const t = useT();
  const rootRef = useRef<HTMLDivElement>(null);
  const fillRef = useRef<HTMLDivElement>(null);
  const lightRef = useRef<HTMLDivElement>(null);

  const steps: Step[] = [
    {
      icon: Search,
      title: t("Find a field"),
      desc: t(
        "Search pitches near you by sub-city, field type, and price per hour. See what is open tonight and later this week, with clear photos and details, so you always know exactly where you are heading.",
      ),
    },
    {
      icon: CalendarClock,
      title: t("Pick a slot or group"),
      desc: t(
        "Choose a published time slot instead of racing to the gate, or join an open group that already has a game going. Filter by time, format, and skill level to find the one that fits you best.",
      ),
    },
    {
      icon: UserPlus,
      title: t("Apply & get accepted"),
      desc: t(
        "Send a quick application in a couple of taps and the organizer reviews it. Once they confirm you, your spot is locked in and everyone in the game can see the final line-up.",
      ),
    },
    {
      icon: Trophy,
      title: t("Show up & play"),
      desc: t(
        "Get one clear set of match details: the field, the time, your teammates, and the payment. Just show up, play your game, and rate the experience afterward so the next match runs even smoother.",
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

  return (
    <section className="kx-section kx-canvas-light hiw-font hiw-section" id="how-it-works">
      <div className="container">
        <Reveal className="mx-auto max-w-2xl text-center">
          <DisplayTitle className="about-walpay" dottedI={false} text={t("How it works")} />
          <p className="hiw-sub">{t("Step by step")}</p>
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
        </div>
      </div>
    </section>
  );
}
