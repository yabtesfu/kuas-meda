"use client";

import * as React from "react";
import Link from "next/link";
import {
  ArrowRight,
  CalendarClock,
  Check,
  CheckCircle2,
  Clock3,
  CreditCard,
  HelpCircle,
  LifeBuoy,
  LoaderCircle,
  MessageSquare,
  RotateCcw,
  Send,
  ShieldCheck,
  UserRound,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select } from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { Reveal } from "@/components/reveal";
import { TiltCard } from "@/components/tilt-card";
import { useT } from "@/lib/i18n";
import { cn } from "@/lib/utils";

type Topic = "booking" | "payment" | "account" | "safety" | "feedback";

type SubmittedRequest = {
  reference: string;
  firstName: string;
};

const fieldClass =
  "h-12 rounded-xl border-input bg-card px-4 text-foreground placeholder:text-muted-foreground focus-visible:ring-pitch focus-visible:ring-offset-0";

export function SupportPageContent() {
  const t = useT();
  const formRef = React.useRef<HTMLFormElement>(null);
  const [topic, setTopic] = React.useState<Topic>("booking");
  const [submitting, setSubmitting] = React.useState(false);
  const [submitted, setSubmitted] = React.useState<SubmittedRequest | null>(null);

  const topics = [
    {
      key: "booking" as const,
      icon: CalendarClock,
      title: t("Booking", "ቦታ ማስያዣ"),
      description: t("Slots, cancellations, or group access", "ሰዓቶች፣ ስረዛዎች ወይም የቡድን መዳረሻ"),
    },
    {
      key: "payment" as const,
      icon: CreditCard,
      title: t("Payment", "ክፍያ"),
      description: t("Charges, refunds, or receipts", "ክፍያዎች፣ ተመላሽ ገንዘብ ወይም ደረሰኞች"),
    },
    {
      key: "account" as const,
      icon: UserRound,
      title: t("Account", "መለያ"),
      description: t("Login, profile, or operator help", "መግቢያ፣ መገለጫ ወይም የአንቀሳቃሽ እገዛ"),
    },
    {
      key: "safety" as const,
      icon: ShieldCheck,
      title: t("Safety", "ደህንነት"),
      description: t("Report a player, field, or incident", "ተጫዋች፣ ሜዳ ወይም ክስተት ሪፖርት ያድርጉ"),
    },
    {
      key: "feedback" as const,
      icon: MessageSquare,
      title: t("Feedback", "አስተያየት"),
      description: t("Ideas that can improve Kuas Meda", "Kuas Medaን ሊያሻሽሉ የሚችሉ ሀሳቦች"),
    },
  ];

  const benefits = [
    t("Help with bookings and open groups", "በቦታ ማስያዣ እና በክፍት ቡድኖች ላይ እገዛ"),
    t("Payment and cancellation guidance", "የክፍያ እና የስረዛ መመሪያ"),
    t("Player and field safety reports", "የተጫዋች እና የሜዳ ደህንነት ሪፖርቶች"),
    t("Support for players and operators", "ለተጫዋቾች እና ለሜዳ አንቀሳቃሾች ድጋፍ"),
  ];

  function selectTopic(next: Topic, moveToForm = false) {
    setTopic(next);
    setSubmitted(null);
    if (moveToForm) {
      window.setTimeout(() => {
        document.getElementById("support-form")?.scrollIntoView({
          behavior: "smooth",
          block: "center",
        });
      }, 30);
    }
  }

  function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (submitting) return;

    const form = event.currentTarget;
    if (!form.reportValidity()) return;

    const data = new FormData(form);
    const firstName = String(data.get("firstName") ?? "").trim();
    const timestamp = Date.now();
    const reference = `KM-${new Date(timestamp).toISOString().slice(2, 10).replaceAll("-", "")}-${String(timestamp).slice(-4)}`;
    const request = {
      reference,
      topic,
      firstName,
      lastName: String(data.get("lastName") ?? "").trim(),
      email: String(data.get("email") ?? "").trim(),
      phone: String(data.get("phone") ?? "").trim(),
      role: String(data.get("role") ?? ""),
      message: String(data.get("message") ?? "").trim(),
      createdAt: new Date(timestamp).toISOString(),
    };

    setSubmitting(true);
    window.setTimeout(() => {
      try {
        const current = JSON.parse(localStorage.getItem("kuas-meda-support-requests") ?? "[]");
        const requests = Array.isArray(current) ? current : [];
        localStorage.setItem(
          "kuas-meda-support-requests",
          JSON.stringify([...requests.slice(-9), request]),
        );
      } catch {
        // Private browsing can block storage; the confirmation still works.
      }
      setSubmitting(false);
      setSubmitted({ reference, firstName });
    }, 650);
  }

  function resetForm() {
    formRef.current?.reset();
    setTopic("booking");
    setSubmitted(null);
  }

  return (
    <div>
      <section className="kx-canvas-dark relative overflow-hidden">
        <div aria-hidden className="pointer-events-none absolute -left-32 top-0 h-96 w-96 rounded-full bg-pitch/25 blur-3xl" />
        <div aria-hidden className="pointer-events-none absolute -right-24 bottom-0 h-96 w-96 rounded-full bg-pitch/10 blur-3xl" />

        <div className="container relative z-10 grid gap-12 py-16 lg:grid-cols-[minmax(0,.82fr)_minmax(520px,1.18fr)] lg:items-center lg:py-24">
          <Reveal className="lg:pr-8">
            <span className="kx-eyebrow kx-eyebrow--on-dark">
              <LifeBuoy className="h-3.5 w-3.5" />
              {t("Kuas Meda support", "የKuas Meda ድጋፍ")}
            </span>
            <h1 className="kx-display mt-6 text-white">
              {t("Let’s get you back", "ወደ ጨዋታው")}{" "}
              <span className="text-pitch-light">{t("in the game.", "እንመልስዎ።")}</span>
            </h1>
            <p className="kx-lead mt-5 max-w-xl text-white/70">
              {t(
                "Tell us what happened and include the useful details. We’ll organize the request so the right kind of help is easy to find.",
                "ምን እንደተከሰተ እና ጠቃሚ ዝርዝሮችን ይንገሩን። ትክክለኛውን እገዛ በቀላሉ ለማግኘት ጥያቄዎን እናደራጃለን።",
              )}
            </p>

            <ul className="mt-8 space-y-3">
              {benefits.map((benefit, index) => (
                <li key={benefit} className="flex items-center gap-3 text-sm font-medium text-white/85" style={{ animationDelay: `${index * 100}ms` }}>
                  <span className="grid h-6 w-6 shrink-0 place-items-center rounded-full border border-white/20 bg-white/10 text-pitch-light">
                    <Check className="h-3.5 w-3.5" />
                  </span>
                  {benefit}
                </li>
              ))}
            </ul>

            <div className="mt-10 grid gap-3 sm:grid-cols-2">
              <div className="rounded-2xl border border-white/12 bg-white/5 p-4">
                <Clock3 className="h-5 w-5 text-pitch-light" />
                <p className="mt-3 text-sm font-semibold text-white">{t("Support hours", "የድጋፍ ሰዓቶች")}</p>
                <p className="mt-1 text-sm text-white/60">{t("Mon to Sat · 8:00 to 20:00 EAT", "ሰኞ እስከ ቅዳሜ · 8:00 እስከ 20:00")}</p>
              </div>
              <div className="rounded-2xl border border-white/12 bg-white/5 p-4">
                <MessageSquare className="h-5 w-5 text-pitch-light" />
                <p className="mt-3 text-sm font-semibold text-white">{t("Typical response", "መደበኛ ምላሽ")}</p>
                <p className="mt-1 text-sm text-white/60">{t("Within one business day", "በአንድ የስራ ቀን ውስጥ")}</p>
              </div>
            </div>
          </Reveal>

          <Reveal delay={120}>
            <div id="support-form" className="rounded-2xl border border-border bg-card p-5 shadow-xl shadow-black/20 sm:p-8">
              {submitted ? (
                <div className="flex min-h-[620px] flex-col items-center justify-center py-10 text-center" aria-live="polite">
                  <span className="grid h-20 w-20 place-items-center rounded-full bg-pitch-100 text-pitch-dark ring-1 ring-inset ring-pitch/25 dark:bg-pitch/15 dark:text-pitch-light">
                    <CheckCircle2 className="h-10 w-10" />
                  </span>
                  <span className="kx-eyebrow mt-6">
                    {t("Request created", "ጥያቄ ተፈጥሯል")}
                  </span>
                  <h2 className="kx-h2 mt-4">
                    {t(`Thanks, ${submitted.firstName}.`, `እናመሰግናለን፣ ${submitted.firstName}።`)}
                  </h2>
                  <p className="mt-3 max-w-md leading-7 text-muted-foreground">
                    {t(
                      "Your request is saved in this demo browser. Keep the reference below so you can identify it later.",
                      "ጥያቄዎ በዚህ የማሳያ አሳሽ ውስጥ ተቀምጧል። በኋላ ለመለየት ከታች ያለውን ማጣቀሻ ይያዙ።",
                    )}
                  </p>
                  <code className="mt-6 rounded-full border border-pitch/25 bg-pitch-50 px-5 py-3 text-lg font-bold tracking-wider text-pitch-dark dark:bg-pitch/10 dark:text-pitch-light">
                    {submitted.reference}
                  </code>
                  <div className="mt-8 flex flex-wrap justify-center gap-3">
                    <Button onClick={resetForm} className="km-action" size="lg">
                      <RotateCcw className="h-4 w-4" /> {t("New request", "አዲስ ጥያቄ")}
                    </Button>
                    <Button asChild variant="outline" size="lg" className="km-action">
                      <Link href="/fields">{t("Browse fields", "ሜዳዎችን ይመልከቱ")}</Link>
                    </Button>
                  </div>
                </div>
              ) : (
                <form ref={formRef} onSubmit={submit}>
                  <div>
                    <span className="kx-eyebrow">
                      {t("Contact support", "ድጋፍ ያግኙ")}
                    </span>
                    <h2 className="mt-3 text-2xl font-semibold tracking-[-0.02em]">{t("How can we help?", "እንዴት ልንረዳዎ?")}</h2>
                    <p className="mt-2 text-sm text-muted-foreground">
                      {t("Choose the closest topic, then share the details.", "ቅርብ የሆነውን ርዕስ ይምረጡ፣ ከዚያ ዝርዝሩን ያጋሩ።")}
                    </p>
                  </div>

                  <fieldset className="mt-6">
                    <legend className="text-sm font-semibold">{t("What do you need help with?", "በምን እገዛ ይፈልጋሉ?")}</legend>
                    <input type="hidden" name="topic" value={topic} />
                    <div className="mt-3 grid grid-cols-2 gap-2 sm:grid-cols-5">
                      {topics.map((item) => {
                        const active = topic === item.key;
                        return (
                          <button
                            key={item.key}
                            type="button"
                            onClick={() => selectTopic(item.key)}
                            aria-pressed={active}
                            className={cn(
                              "group flex min-h-20 flex-col items-center justify-center gap-2 rounded-xl border px-2 py-3 text-center text-[0.7rem] font-semibold transition-all duration-200 hover:-translate-y-1 active:-translate-y-1 active:scale-[0.98]",
                              active
                                ? "border-pitch bg-pitch-100 text-pitch-dark dark:border-pitch-light/60 dark:bg-pitch/20 dark:text-pitch-light"
                                : "border-border bg-background text-muted-foreground hover:border-pitch/40 hover:bg-muted hover:text-foreground active:border-pitch/40 active:bg-muted active:text-foreground",
                            )}
                          >
                            <item.icon className="h-5 w-5 transition-transform duration-200 group-hover:scale-110 group-active:scale-110" />
                            {item.title}
                          </button>
                        );
                      })}
                    </div>
                  </fieldset>

                  <div className="mt-6 grid gap-4 sm:grid-cols-2">
                    <div>
                      <Label htmlFor="support-first-name">{t("First name", "ስም")}</Label>
                      <Input id="support-first-name" name="firstName" required autoComplete="given-name" placeholder={t("Abel", "አቤል")} className={fieldClass} />
                    </div>
                    <div>
                      <Label htmlFor="support-last-name">{t("Last name", "የአባት ስም")}</Label>
                      <Input id="support-last-name" name="lastName" required autoComplete="family-name" placeholder={t("Tesfaye", "ተስፋዬ")} className={fieldClass} />
                    </div>
                    <div className="sm:col-span-2">
                      <Label htmlFor="support-email">{t("Email address", "ኢሜይል አድራሻ")}</Label>
                      <Input id="support-email" name="email" type="email" required autoComplete="email" placeholder="abel@example.com" className={fieldClass} />
                    </div>
                    <div>
                      <Label htmlFor="support-phone">{t("Phone (optional)", "ስልክ (አማራጭ)")}</Label>
                      <Input id="support-phone" name="phone" type="tel" autoComplete="tel" placeholder="+251 9…" className={fieldClass} />
                    </div>
                    <div>
                      <Label htmlFor="support-role">{t("I use Kuas Meda as…", "Kuas Medaን የምጠቀመው…")}</Label>
                      <Select id="support-role" name="role" required defaultValue="" className={fieldClass}>
                        <option value="" disabled>{t("Select one", "አንዱን ይምረጡ")}</option>
                        <option value="player">{t("Player", "ተጫዋች")}</option>
                        <option value="organizer">{t("Group organizer", "የቡድን አዘጋጅ")}</option>
                        <option value="operator">{t("Field operator", "የሜዳ አንቀሳቃሽ")}</option>
                        <option value="visitor">{t("Visitor", "ጎብኚ")}</option>
                      </Select>
                    </div>
                    <div className="sm:col-span-2">
                      <Label htmlFor="support-message">{t("Tell us what happened", "ምን እንደተከሰተ ይንገሩን")}</Label>
                      <Textarea
                        id="support-message"
                        name="message"
                        required
                        minLength={20}
                        rows={6}
                        placeholder={t("Include the field or group name, date, and what you expected to happen…", "የሜዳውን ወይም የቡድኑን ስም፣ ቀን እና ምን እንዲሆን እንደጠበቁ ያካትቱ…")}
                        className={cn(fieldClass, "min-h-36 resize-y py-3")}
                      />
                    </div>
                  </div>

                  <label className="mt-5 flex cursor-pointer items-start gap-3 text-sm leading-6 text-muted-foreground">
                    <input name="consent" type="checkbox" required className="mt-1 h-4 w-4 shrink-0 rounded border-input accent-pitch" />
                    <span>
                      {t(
                        "I agree that Kuas Meda may use these details to review and respond to this request.",
                        "Kuas Meda እነዚህን ዝርዝሮች ጥያቄውን ለመገምገም እና ምላሽ ለመስጠት እንዲጠቀም ተስማምቻለሁ።",
                      )}
                    </span>
                  </label>

                  <Button type="submit" size="lg" disabled={submitting} className="km-action mt-6 w-full sm:w-auto">
                    {submitting ? (
                      <><LoaderCircle className="h-4 w-4 animate-spin" /> {t("Creating request…", "ጥያቄ በመፍጠር ላይ…")}</>
                    ) : (
                      <><Send className="h-4 w-4" /> {t("Send support request", "የድጋፍ ጥያቄ ላክ")}</>
                    )}
                  </Button>
                </form>
              )}
            </div>
          </Reveal>
        </div>
      </section>

      <section className="kx-section">
        <div className="container">
          <Reveal className="mx-auto max-w-2xl text-center">
            <span className="kx-eyebrow">{t("Start with a shortcut", "በአቋራጭ ይጀምሩ")}</span>
            <h2 className="kx-h2 mt-4">{t("Get to the right help faster", "ትክክለኛውን እገዛ በፍጥነት ያግኙ")}</h2>
            <p className="kx-lead mt-4">{t("Pick the issue closest to yours and we’ll prepare the form for you.", "ለእርስዎ ችግር ቅርብ የሆነውን ይምረጡ እና ቅጹን እናዘጋጃለን።")}</p>
          </Reveal>
          <div className="mx-auto mt-12 grid max-w-5xl gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {topics.slice(0, 4).map((item, index) => (
              <Reveal key={item.key} delay={index * 90} className="flex">
                <TiltCard className="flex flex-1 rounded-2xl" max={8} rest={[-1.2, 0.8, -0.8, 1.2][index]} lift={8}>
                  <button type="button" onClick={() => selectTopic(item.key, true)} className="group flex flex-1 flex-col rounded-2xl border border-border bg-card p-6 text-left shadow-sm transition-colors hover:border-pitch/40 active:border-pitch/40">
                    <span className="grid h-11 w-11 place-items-center rounded-full bg-pitch-100 text-pitch-dark transition-transform duration-300 group-hover:rotate-[-5deg] group-hover:scale-110 group-active:rotate-[-5deg] group-active:scale-110 dark:bg-pitch/15 dark:text-pitch-light">
                      <item.icon className="h-5 w-5" />
                    </span>
                    <h3 className="mt-4 font-semibold">{item.title}</h3>
                    <p className="mt-1 flex-1 text-sm leading-6 text-muted-foreground">{item.description}</p>
                    <span className="mt-4 inline-flex items-center gap-1 text-sm font-semibold text-pitch-dark dark:text-pitch-light">
                      {t("Choose this", "ይህን ይምረጡ")} <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-1 group-active:translate-x-1" />
                    </span>
                  </button>
                </TiltCard>
              </Reveal>
            ))}
          </div>
        </div>
      </section>

      <section className="kx-canvas-light kx-section border-t border-border">
        <div className="container grid gap-10 lg:grid-cols-[.7fr_1.3fr]">
          <Reveal>
            <span className="kx-tag">
              <HelpCircle className="h-4 w-4" />
              {t("FAQ", "ተደጋጋሚ ጥያቄዎች")}
            </span>
            <h2 className="kx-h2 mt-4">{t("Common questions", "የተለመዱ ጥያቄዎች")}</h2>
            <p className="kx-lead mt-4 max-w-md">{t("A few quick answers before you send a request.", "ጥያቄ ከመላክዎ በፊት ጥቂት ፈጣን መልሶች።")}</p>
          </Reveal>
          <div className="space-y-3">
            {[
              {
                q: t("Can I cancel a field booking?", "የሜዳ ማስያዣን መሰረዝ እችላለሁ?"),
                a: t("Cancellation depends on the field operator’s policy and how close the booking is to kick-off. Include the field, date, and booking reference in your request.", "ስረዛው በሜዳ አንቀሳቃሹ ፖሊሲ እና ማስያዣው ለጨዋታው ምን ያህል እንደቀረው ይወሰናል። ሜዳውን፣ ቀኑን እና የማስያዣ ማጣቀሻውን ያካትቱ።"),
              },
              {
                q: t("What if a group organizer does not respond?", "የቡድን አዘጋጁ ምላሽ ካልሰጠስ?"),
                a: t("Check your application status first. If the match is getting close, send us the group name and match date so the request can be reviewed.", "መጀመሪያ የማመልከቻዎን ሁኔታ ይፈትሹ። ጨዋታው ከቀረበ የቡድኑን ስም እና የጨዋታውን ቀን ይላኩልን።"),
              },
              {
                q: t("How do I report unsafe behavior?", "አደገኛ ባህሪን እንዴት ሪፖርት አደርጋለሁ?"),
                a: t("Choose Safety above and describe who was involved, where it happened, and when. Do not include sensitive information that is not necessary for the report.", "ከላይ ደህንነትን ይምረጡ እና ማን እንደተሳተፈ፣ የት እና መቼ እንደተከሰተ ይግለጹ። ለሪፖርቱ አስፈላጊ ያልሆነ ስሱ መረጃ አያካትቱ።"),
              },
            ].map((item, index) => (
              <Reveal key={item.q} delay={index * 80}>
                <details className="group rounded-2xl border border-border bg-card p-5 shadow-sm open:border-pitch/30">
                  <summary className="cursor-pointer list-none pr-8 font-semibold marker:hidden">{item.q}</summary>
                  <p className="mt-3 border-t border-border pt-3 text-sm leading-6 text-muted-foreground">{item.a}</p>
                </details>
              </Reveal>
            ))}
          </div>
        </div>
      </section>
    </div>
  );
}
