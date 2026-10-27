import { Search, CalendarClock, UserPlus, Check, Ticket } from "lucide-react";
import { LogoMark } from "@/components/logo";
import { TiltCard } from "@/components/tilt-card";
import { ScaleField } from "@/components/scale-field";
import { PointerGlow } from "@/components/pointer-glow";
import { Reveal } from "@/components/reveal";
import { DisplayTitle } from "@/components/display-title";
import { HowItWorks } from "@/components/how-it-works";
import { WhyKuasMeda } from "@/components/why-kuas-meda";
import { getServerT } from "@/lib/i18n-server";

/**
 * The part of About that is about the platform rather than about joining
 * it: the city matchboard, How it works and Why Kuas Meda. The public page
 * frames it with the hero and the closing invitation; each console frames
 * it with its own page head and its own doors.
 */
export async function AboutStory() {
  const { t } = await getServerT();

  return (
    <>
      {/* 1. City matchboard: template: card overhangs into both dark neighbors */}
      <section className="about-matchboard kx-canvas-light">
        <div className="about-matchboard__inner">
        <div className="about-matchboard__panel">
        <ScaleField />
        <Reveal className="about-matchboard__intro kx-sd-left">
          <DisplayTitle
            className="about-matchboard__title"
            text={t("One live view for", "ለእያንዳንዱ ጨዋታ")}
            accent={t("every game", "አንድ ቀጥታ እይታ")}
            accentClassName="text-pitch dark:text-pitch-light"
          />
          <p className="about-matchboard__lead mt-6">
            {t(
              "See what is nearby, what is open, and who is ready, without chasing calls or racing to the gate.",
              "ስልክ ሳያደርጉ ወይም ወደ በሩ ሳይሮጡ ቅርብ ያለውን፣ ክፍት የሆነውን እና ዝግጁ የሆነውን ይመልከቱ።",
            )}
          </p>
        </Reveal>

        <div className="about-matchboard__card kx-sd-right">
          <TiltCard className="about-console-tilt" max={4.5} rest={-0.45} lift={7} scale={1.012}>
          <div className="about-console">
            <div className="about-console__header">
              <div className="flex items-center gap-3">
                <span className="about-console__logo">
                  <LogoMark className="h-6 w-6" idPrefix="about-console" />
                </span>
                <div>
                  <p className="text-lg font-extrabold tracking-tight">Kuas Meda</p>
                  <p className="text-xs opacity-60">
                    {t("City matchboard", "የከተማ ጨዋታ ሰሌዳ")}
                  </p>
                </div>
              </div>
              <span className="about-live-pill">
                <span aria-hidden />
                {t("Live in Addis", "በአዲስ ቀጥታ")}
              </span>
            </div>

            <div className="about-console__title-row">
              <div>
                <span className="about-kicker">{t("Tonight", "ዛሬ ማታ")}</span>
                <h3>{t("Your route to kick off", "ወደ ጨዋታ መጀመሪያ መንገድዎ")}</h3>
              </div>
              <span className="about-console__count">04</span>
            </div>

            <PointerGlow className="about-console__rows">
              {[
                {
                  icon: Search,
                  // One hue per step, so the four read as a route rather than
                  // four copies of the same row. Pitch green lands on the last
                  // one, the step that is the product's promise.
                  hue: "56, 189, 248",
                  title: t("Find the nearest pitch", "ቅርብ ሜዳውን ያግኙ"),
                  meta: t("Bole · 1.8 km away", "ቦሌ · 1.8 ኪ.ሜ ርቀት"),
                },
                {
                  icon: CalendarClock,
                  hue: "245, 158, 11",
                  title: t("Pick a clear time slot", "ክፍት ሰዓት ይምረጡ"),
                  meta: t("18:30 · 7v7 pitch", "18:30 · 7v7 ሜዳ"),
                },
                {
                  icon: UserPlus,
                  hue: "167, 139, 250",
                  title: t("Join the right group", "ተስማሚውን ቡድን ይቀላቀሉ"),
                  meta: t("2 places still open", "2 ቦታዎች ክፍት ናቸው"),
                },
                {
                  icon: Ticket,
                  hue: "34, 197, 94",
                  title: t("Book and play", "ያስይዙ እና ይጫወቱ"),
                  meta: t("Booking confirmed", "ማስያዣ ተረጋግጧል"),
                },
              ].map((row, index) => (
                <div
                  className="about-console__row"
                  data-glow
                  key={row.title}
                  style={{ "--row-hue": row.hue } as React.CSSProperties}
                >
                  <span className="about-console__row-icon">
                    <row.icon className="h-4 w-4" />
                  </span>
                  <div className="min-w-0 flex-1">
                    <p className="about-console__row-title">{row.title}</p>
                    <p className="about-console__row-meta">{row.meta}</p>
                  </div>
                  <span aria-hidden className="about-console__row-number">
                    0{index + 1}
                  </span>
                  <span className="about-console__check">
                    <Check className="h-4 w-4" />
                  </span>
                </div>
              ))}
            </PointerGlow>
          </div>
          </TiltCard>
        </div>
        </div>
        </div>
      </section>

      {/* 2. How it works: the scroll lit timeline */}
      <HowItWorks />

      {/* 3. Why Kuas Meda: DARK: ported animated section over a dimmed photo */}
      <WhyKuasMeda />
    </>
  );
}
