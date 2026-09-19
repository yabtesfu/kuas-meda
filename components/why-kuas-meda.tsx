"use client";

import { useEffect, useRef } from "react";
import { Target, Users, ShieldCheck } from "lucide-react";
import { DisplayTitle } from "@/components/display-title";
import { useT } from "@/lib/i18n";

/**
 * "Why Kuas Meda": three columns whose icons bounce once and flip in the
 * pointer's travel direction, and a green underline that glides WITH the cursor
 * (and auto-cycles between columns when idle).
 */
export function WhyKuasMeda() {
  const t = useT();
  const gridRef = useRef<HTMLDivElement>(null);
  const lineRef = useRef<HTMLDivElement>(null);

  const cols = [
    {
      icon: Target,
      title: t("The mission.", "ተልዕኮው።"),
      desc: t(
        "Make every pitch in the city easy to find and fair to book. We turn scattered fields and word-of-mouth bookings into one clear map, so no slot sits empty and no player is left standing at the gate.",
        "በከተማው ውስጥ ያለ እያንዳንዱ ሜዳ ለማግኘት ቀላል እና ለማስያዝ ፍትሃዊ ማድረግ። የተበታተኑ ሜዳዎችን እና በአፍ የሚተላለፉ ማስያዣዎችን ወደ አንድ ግልጽ ካርታ እንለውጣለን፣ ስለዚህ ምንም ክፍት ሰዓት ባዶ አይቀርም ተጫዋችም በበሩ ላይ አይቀርም።",
      ),
    },
    {
      icon: Users,
      title: t("For the community.", "ለማህበረሰቡ።"),
      desc: t(
        "Help newcomers find a team from their very first week, and give organizers the tools to keep their weekly game alive. Kuas Meda is built for regulars and first-timers alike, so the football never stops rolling.",
        "አዲስ መጤዎች ከመጀመሪያ ሳምንታቸው ጀምሮ ቡድን እንዲያገኙ መርዳት፣ እና አዘጋጆች ሳምንታዊ ጨዋታቸውን እንዲቀጥሉ መሳሪያ መስጠት። Kuas Meda ለቋሚ ተጫዋቾችም ሆነ ለአዲስ መጤዎች የተገነባ ነው፣ ስለዚህ እግር ኳሱ ፈጽሞ አያቆምም።",
      ),
    },
    {
      icon: ShieldCheck,
      title: t("Built on trust.", "በመተማመን ላይ የተገነባ።"),
      desc: t(
        "Ratings and reliability scores keep every game friendly, punctual, and paid. When players and operators can see who shows up and settles up, trust becomes the default and the whole city plays better together.",
        "ደረጃዎች እና የታማኝነት ነጥቦች እያንዳንዱን ጨዋታ ወዳጃዊ፣ በሰዓቱ እና የተከፈለ ያደርጋሉ። ተጫዋቾች እና አንቀሳቃሾች ማን እንደሚመጣ እና እንደሚከፍል ማየት ሲችሉ፣ መተማመን የተለመደ ይሆናል መላው ከተማም በተሻለ አብሮ ይጫወታል።",
      ),
    },
  ];

  useEffect(() => {
    const CYCLE_MS = 4200;
    const GAP = 64;
    const grid = gridRef.current;
    const line = lineRef.current;
    if (!grid || !line) return;

    const colEls = Array.from(grid.querySelectorAll<HTMLElement>(".wkm-col"));
    const iconEls = Array.from(grid.querySelectorAll<HTMLElement>(".wkm-icon"));
    let active = 0;
    let hovering = false;
    let hoverIdx: number | null = null;
    let dir = 1;
    let lastX: number | undefined;

    const colWidth = () => (grid.getBoundingClientRect().width - GAP * 2) / 3;
    // The pointer moves a TARGET; the line itself eases after it in the rAF
    // below, and the distance it is still chasing feeds the glow (capped),
    // which the CSS grows upward through --wkm-energy.
    let targetX = 0;
    let curX = 0;
    let energy = 0;
    // Idle: park the underline under a column.
    const setLineCol = (i: number) => {
      active = i;
      targetX = i * (colWidth() + GAP);
    };
    // Hovering: the target rides with the cursor.
    const follow = (clientX: number) => {
      const rect = grid.getBoundingClientRect();
      const cw = colWidth();
      targetX = Math.max(0, Math.min(rect.width - cw, clientX - rect.left - cw / 2));
    };

    let lraf = 0;
    let lastT = performance.now();
    let lineVisible = false;
    const ltick = (now: number) => {
      lraf = 0;
      if (!lineVisible) return;
      lraf = requestAnimationFrame(ltick);
      const dt = Math.min(0.05, (now - lastT) / 1000);
      lastT = now;
      const d = targetX - curX;
      curX += d * Math.min(1, dt * 3.4);
      energy = Math.min(1, energy * Math.pow(0.25, dt) + Math.abs(d) * dt * 0.012);
      line.style.transform = `translateX(${curX.toFixed(1)}px)`;
      line.style.setProperty("--wkm-energy", energy.toFixed(3));
    };
    const lio = new IntersectionObserver(([entry]) => {
      lineVisible = entry.isIntersecting;
      if (lineVisible && !lraf) {
        lastT = performance.now();
        lraf = requestAnimationFrame(ltick);
      }
    });
    lio.observe(grid);
    const setFlip = (i: number) => {
      iconEls[i].style.transform = `scaleX(${dir > 0 ? -1 : 1})`;
    };

    const enterHandlers = colEls.map((_, i) => (e: Event) => {
      hovering = true;
      hoverIdx = i;
      follow((e as MouseEvent).clientX);
      setFlip(i);
    });
    colEls.forEach((col, i) => col.addEventListener("mouseenter", enterHandlers[i]));

    const onLeave = () => {
      hovering = false;
      hoverIdx = null;
    };
    const onMove = (e: MouseEvent) => {
      if (lastX !== undefined && e.clientX !== lastX) dir = e.clientX > lastX ? 1 : -1;
      lastX = e.clientX;
      if (hovering) {
        follow(e.clientX);
        if (hoverIdx != null) setFlip(hoverIdx);
      }
    };
    grid.addEventListener("mouseleave", onLeave);
    grid.addEventListener("mousemove", onMove);

    setLineCol(0);
    const interval = window.setInterval(() => {
      if (!hovering) setLineCol((active + 1) % colEls.length);
    }, CYCLE_MS);

    // Touch screens have no hover: drive everything from scroll instead. The
    // column nearest mid-screen is "lit" - its icon bounces and flips in the
    // scroll direction, and a green underline draws in under its title
    // (styles: .wkm-lit / .wkm-replay in globals.css). Desktop unchanged.
    let mraf = 0;
    let cleanupScroll: (() => void) | null = null;
    if (window.matchMedia("(hover: none)").matches) {
      let lastY = window.scrollY;
      let scrollDir = 1;
      let lit = -1;
      // The scroll listener only flags work; the rAF loop is the single place
      // that reads layout, so reads and writes never interleave mid-scroll.
      let dirty = true;
      const flag = () => {
        dirty = true;
      };
      window.addEventListener("scroll", flag, { passive: true });
      window.addEventListener("resize", flag, { passive: true });
      cleanupScroll = () => {
        window.removeEventListener("scroll", flag);
        window.removeEventListener("resize", flag);
      };
      const mtick = () => {
        if (!dirty) {
          mraf = requestAnimationFrame(mtick);
          return;
        }
        dirty = false;
        const y = window.scrollY;
        if (y !== lastY) scrollDir = y > lastY ? 1 : -1;
        lastY = y;
        const mid = window.innerHeight * 0.5;
        let best = -1;
        let bestD = Infinity;
        colEls.forEach((el, i) => {
          const r = el.getBoundingClientRect();
          if (r.bottom < 0 || r.top > window.innerHeight) return;
          const d = Math.abs(r.top + r.height / 2 - mid);
          if (d < bestD) {
            bestD = d;
            best = i;
          }
        });
        if (best !== lit) {
          lit = best;
          colEls.forEach((el, i) => el.classList.toggle("wkm-lit", i === best));
          if (best >= 0) {
            dir = scrollDir;
            setFlip(best);
            const inner = iconEls[best]?.querySelector<HTMLElement>(".wkm-icon-inner");
            if (inner) {
              inner.classList.remove("wkm-replay");
              void inner.offsetWidth; // restart the bounce
              inner.classList.add("wkm-replay");
            }
          }
        }
        mraf = requestAnimationFrame(mtick);
      };
      mraf = requestAnimationFrame(mtick);
    }

    return () => {
      colEls.forEach((col, i) => col.removeEventListener("mouseenter", enterHandlers[i]));
      grid.removeEventListener("mouseleave", onLeave);
      grid.removeEventListener("mousemove", onMove);
      window.clearInterval(interval);
      cancelAnimationFrame(lraf);
      lio.disconnect();
      cancelAnimationFrame(mraf);
      cleanupScroll?.();
    };
  }, []);

  return (
    <section className="kx-canvas-dark wkm-section">
      <div className="wkm-headwrap">
        <DisplayTitle
          className="wkm-title-lg"
          text={t("Why", "ለምን")}
          accent={t("Kuas Meda", "ኳስ ሜዳ")}
        />
        <p className="wkm-subtitle">
          {t(
            "Built around the people who keep Addis playing.",
            "አዲስ አበባን በጨዋታ ላይ በሚያቆዩ ሰዎች ዙሪያ የተገነባ።",
          )}
        </p>
      </div>

      <div id="wkm-grid" ref={gridRef} className="wkm-grid">
        {cols.map((col) => (
          <div className="wkm-col" key={col.title}>
            <span className="wkm-icon">
              <span className="wkm-icon-inner">
                <col.icon size={60} color="#4ade80" strokeWidth={2} />
              </span>
            </span>
            <div className="wkm-title">{col.title}</div>
            <p className="wkm-desc">{col.desc}</p>
          </div>
        ))}
      </div>

      <div className="wkm-track">
        <div id="wkm-line" ref={lineRef} className="wkm-line">
          <div className="wkm-line__glow" />
        </div>
      </div>
    </section>
  );
}
