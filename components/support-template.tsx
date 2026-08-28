"use client";

import * as React from "react";
import Link from "next/link";
import {
  BadgeCheck,
  CalendarX,
  ChevronDown,
  ChevronRight,
  CircleHelp,
  Clock,
  Lightbulb,
  Mail,
  MapPin,
  MessageSquare,
  Send,
  ShieldAlert,
  UserRound,
  Wallet,
} from "lucide-react";
import { LogoMark } from "@/components/logo";
import { useT } from "@/lib/i18n";
import styles from "./support-template.module.css";
import { submitSupportRequest } from "@/app/support/actions";

type Topic = "booking" | "payment" | "account" | "safety" | "feedback";

type Submitted = { reference: string; firstName: string };

const SUPPORT_EMAIL = "ethiookuasmeda@gmail.com";

/**
 * Support runs Mon to Sat, 8:00 to 20:00 in Addis Ababa. Read from the
 * Addis clock, not the visitor's, so a player abroad sees the same badge.
 */
function supportOpenNow(now = new Date()) {
  const parts = new Intl.DateTimeFormat("en-US", {
    timeZone: "Africa/Addis_Ababa",
    weekday: "short",
    hour: "numeric",
    hour12: false,
  }).formatToParts(now);
  const weekday = parts.find((p) => p.type === "weekday")?.value ?? "";
  const hour = Number(parts.find((p) => p.type === "hour")?.value ?? "0") % 24;
  return weekday !== "Sun" && hour >= 8 && hour < 20;
}

/** The pin that floats beside the form: our logo mark, lit like neon. */
function FloatingPin() {
  return (
    <div className={styles.visual}>
      <div aria-hidden className={styles.glow} />
      <div className={styles.pinWrap}>
        <LogoMark className={styles.pin} idPrefix="support-pin" />
      </div>
      <div aria-hidden className={styles.pinShadow} />
      <span
        aria-hidden
        className={styles.fdot}
        style={{
          width: 6,
          height: 6,
          background: "#2ee06f",
          boxShadow: "0 0 12px #2ee06f",
          left: "14%",
          top: "30%",
        }}
      />
      <span
        aria-hidden
        className={styles.fdot}
        style={{
          width: 4,
          height: 4,
          background: "#8b7bff",
          boxShadow: "0 0 12px #8b7bff",
          left: "84%",
          top: "24%",
          animationDelay: "1.4s",
        }}
      />
      <span
        aria-hidden
        className={styles.fdot}
        style={{
          width: 5,
          height: 5,
          background: "#5ee0ff",
          boxShadow: "0 0 12px #5ee0ff",
          left: "76%",
          top: "72%",
          animationDelay: "2.6s",
        }}
      />
    </div>
  );
}

/**
 * The support page: contact details, a floating pin, and the request form on
 * one dark canvas, then the FAQ and this page's own footer.
 *
 * The footer here replaces the site wide one for this route only (see
 * <GlobalFooter />), which is why the markup is duplicated rather than reused.
 */
/**
 * `embedded` renders the page as one block inside a console shell (the
 * operator's /dashboard/operator/support): a <div> rather than a second
 * <main>, no negative top margin, rounded corners, and the aurora kept
 * inside the block instead of covering the console rail.
 *
 * `inConsole` is the player's version: no canvas at all, just .pk-card sections
 * dropped straight into the PlayerShell main, which pads and centers them.
 */
export function SupportTemplate({
  embedded = false,
  inConsole = false,
}: {
  embedded?: boolean;
  inConsole?: boolean;
}) {
  const t = useT();
  const Root = embedded ? "div" : "main";
  const formRef = React.useRef<HTMLFormElement>(null);
  const messageRef = React.useRef<HTMLTextAreaElement>(null);
  const [topic, setTopic] = React.useState<Topic>("booking");
  const [submitting, setSubmitting] = React.useState(false);
  const [submitted, setSubmitted] = React.useState<Submitted | null>(null);
  const [sendError, setSendError] = React.useState<string | null>(null);
  const [openFaq, setOpenFaq] = React.useState(0);
  // Clock dependent, so it settles after mount and the server markup stays
  // identical to the first client paint.
  const [openNow, setOpenNow] = React.useState<boolean | null>(null);

  React.useEffect(() => {
    if (!inConsole) return;
    setOpenNow(supportOpenNow());
    const timer = window.setInterval(() => setOpenNow(supportOpenNow()), 60_000);
    return () => window.clearInterval(timer);
  }, [inConsole]);

  const topics: { key: Topic; label: string }[] = [
    { key: "booking", label: t("Booking", "ቦታ ማስያዣ") },
    { key: "payment", label: t("Payment", "ክፍያ") },
    { key: "account", label: t("Account", "መለያ") },
    { key: "safety", label: t("Safety", "ደህንነት") },
    { key: "feedback", label: t("Feedback", "አስተያየት") },
  ];

  const faqs = [
    {
      q: t("Can I cancel a field booking?", "የሜዳ ማስያዣን መሰረዝ እችላለሁ?"),
      a: t(
        "Cancellation depends on the field operator's policy and how close the booking is to kick off. Include the field, date, and booking reference in your request.",
        "ስረዛው በሜዳ አንቀሳቃሹ ፖሊሲ እና ማስያዣው ለጨዋታው ምን ያህል እንደቀረው ይወሰናል። ሜዳውን፣ ቀኑን እና የማስያዣ ማጣቀሻውን ያካትቱ።",
      ),
    },
    {
      q: t("What if a group organizer does not respond?", "የቡድን አዘጋጁ ምላሽ ካልሰጠስ?"),
      a: t(
        "Check your application status first. If the match is getting close, send us the group name and match date so the request can be reviewed.",
        "መጀመሪያ የማመልከቻዎን ሁኔታ ይፈትሹ። ጨዋታው ከቀረበ የቡድኑን ስም እና የጨዋታውን ቀን ይላኩልን።",
      ),
    },
    {
      q: t("How do I report unsafe behavior?", "አደገኛ ባህሪን እንዴት ሪፖርት አደርጋለሁ?"),
      a: t(
        "Describe who was involved, where it happened, and when. Do not include sensitive information that is not necessary for the report.",
        "ማን እንደተሳተፈ፣ የት እና መቼ እንደተከሰተ ይግለጹ። ለሪፖርቱ አስፈላጊ ያልሆነ ስሱ መረጃ አያካትቱ።",
      ),
    },
    {
      q: t("How fast will I get a response?", "ምላሽ በምን ያህል ጊዜ አገኛለሁ?"),
      a: t(
        "Support runs Mon to Sat, 8:00 to 20:00 EAT. Most requests get a reply within one business day.",
        "ድጋፍ ከሰኞ እስከ ቅዳሜ፣ ከ8:00 እስከ 20:00 EAT ይሰራል። አብዛኞቹ ጥያቄዎች በአንድ የስራ ቀን ውስጥ ምላሽ ያገኛሉ።",
      ),
    },
  ];

  const footerColumns = [
    {
      title: t("Explore", "ያስሱ"),
      links: [
        { href: "/fields", label: t("Browse fields", "ሜዳዎችን ይመልከቱ") },
        { href: "/groups", label: t("Open groups", "ክፍት ቡድኖች") },
        { href: "/about", label: t("About", "ስለ እኛ") },
        { href: "/support", label: t("Support", "ድጋፍ") },
      ],
    },
    {
      title: t("Account", "መለያ"),
      links: [
        { href: "/signup", label: t("Get started", "ይጀምሩ") },
        { href: "/login", label: t("Log in", "ይግቡ") },
        { href: "/forgot-password", label: t("Forgot password", "የይለፍ ቃል ረሱ") },
      ],
    },
    {
      title: t("Play", "ይጫወቱ"),
      links: [
        { href: "/fields", label: t("Find a time slot", "የሰዓት ክፍተት ያግኙ") },
        { href: "/groups", label: t("Join a game", "ጨዋታ ይቀላቀሉ") },
        { href: "/support", label: t("Help center", "የእገዛ ማዕከል") },
      ],
    },
  ];

  function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (submitting) return;

    const form = event.currentTarget;
    if (!form.reportValidity()) return;

    const data = new FormData(form);
    const fullName = String(data.get("fullName") ?? "").trim();
    const timestamp = Date.now();
    const reference = `KM-${new Date(timestamp).toISOString().slice(2, 10).replaceAll("-", "")}-${String(timestamp).slice(-4)}`;
    const request = {
      reference,
      topic,
      fullName,
      email: String(data.get("email") ?? "").trim(),
      phone: String(data.get("phone") ?? "").trim(),
      role: String(data.get("role") ?? ""),
      message: String(data.get("message") ?? "").trim(),
      createdAt: new Date(timestamp).toISOString(),
    };

    setSubmitting(true);
    setSendError(null);
    void (async () => {
      const result = await submitSupportRequest({
        reference: request.reference,
        topic: request.topic,
        fullName: request.fullName,
        email: request.email,
        phone: request.phone,
        role: request.role,
        message: request.message,
      });
      setSubmitting(false);
      if (!result.ok) {
        // Never swallow it: the old version only wrote to localStorage, so a
        // failure looked exactly like a success and the request vanished.
        setSendError(
          t(
            "We could not send that. Please try again, or email us directly.",
            "ልንልከው አልቻልንም። እባክዎ እንደገና ይሞክሩ፣ ወይም በቀጥታ ኢሜይል ያድርጉልን።",
          ),
        );
        return;
      }
      // A local echo so someone can find their own reference number later.
      try {
        const current = JSON.parse(
          localStorage.getItem("kuas-meda-support-requests") ?? "[]",
        );
        const requests = Array.isArray(current) ? current : [];
        localStorage.setItem(
          "kuas-meda-support-requests",
          JSON.stringify([...requests.slice(-9), request]),
        );
      } catch {
        // Private browsing can block storage; the confirmation still works.
      }
      setSubmitted({ reference, firstName: fullName.split(" ")[0] || fullName });
    })();
  }

  function startOver() {
    formRef.current?.reset();
    setTopic("booking");
    setSubmitted(null);
    setSendError(null);
  }

  /** A help topic row hands its subject to the form and lands the caret in it. */
  function pickTopic(key: Topic) {
    if (submitted) startOver();
    setTopic(key);
    window.requestAnimationFrame(() => {
      messageRef.current?.focus({ preventScroll: true });
      messageRef.current?.scrollIntoView({ behavior: "smooth", block: "center" });
    });
  }

  if (inConsole) {
    const helpTopics: { key: Topic; icon: React.ReactNode; title: string; desc: string }[] = [
      {
        key: "booking",
        icon: <CalendarX className="h-4 w-4" />,
        title: t("Cancel or change a field booking", "የሜዳ ማስያዣ ይሰርዙ ወይም ይቀይሩ"),
        desc: t("Field, date, and booking reference", "ሜዳ፣ ቀን እና የማስያዣ ማጣቀሻ"),
      },
      {
        key: "payment",
        icon: <Wallet className="h-4 w-4" />,
        title: t("Dues, receipts, and refunds", "ክፍያዎች፣ ደረሰኞች እና ተመላሽ ገንዘብ"),
        desc: t("Anything about money you paid or owe", "ስለከፈሉት ወይም ስለሚከፍሉት ገንዘብ ማንኛውም ነገር"),
      },
      {
        key: "account",
        icon: <UserRound className="h-4 w-4" />,
        title: t("Username, password, and profile", "የተጠቃሚ ስም፣ የይለፍ ቃል እና መገለጫ"),
        desc: t("Signing in, your details, your photos", "መግባት፣ ዝርዝሮችዎ፣ ፎቶዎችዎ"),
      },
      {
        key: "safety",
        icon: <ShieldAlert className="h-4 w-4" />,
        title: t("Report unsafe behavior", "አደገኛ ባህሪን ሪፖርት ያድርጉ"),
        desc: t("Who, where, and when", "ማን፣ የት እና መቼ"),
      },
      {
        key: "feedback",
        icon: <Lightbulb className="h-4 w-4" />,
        title: t("Tell us what to improve", "ምን እንደሚሻሻል ይንገሩን"),
        desc: t("Ideas, praise, and rough edges", "ሀሳቦች፣ ምስጋና እና ጉድለቶች"),
      },
    ];

    return (
      <>
        <div className={styles.consoleGrid}>
          <section className="pk-card">
            <div className="pk-card__head">
              <span className="pk-card__icon">
                <MessageSquare className="h-4 w-4" />
              </span>
              <div>
                <h2 className="pk-card__title">{t("Contact support", "ድጋፍ ያግኙ")}</h2>
                <p className="pk-card__desc">
                  {t(
                    "Tell us what happened and include the useful details. We'll organize the request so the right kind of help is easy to find.",
                    "ምን እንደተከሰተ እና ጠቃሚ ዝርዝሮችን ይንገሩን። ትክክለኛውን እገዛ በቀላሉ ለማግኘት ጥያቄዎን እናደራጃለን።",
                  )}
                </p>
              </div>
            </div>

            {submitted ? (
              <div className={styles.consoleSent} aria-live="polite">
                <span className={`pk-card__icon pk-card__icon--lg ${styles.consoleSentIcon}`}>
                  <BadgeCheck className="h-5 w-5" />
                </span>
                <p className={styles.consoleSentTitle}>
                  {t(
                    `Request sent, ${submitted.firstName}. We'll reply within one business day.`,
                    `ጥያቄው ተልኳል፣ ${submitted.firstName}። በአንድ የስራ ቀን ውስጥ ምላሽ እንሰጣለን።`,
                  )}
                </p>
                <p className="pk-help">
                  {t("Keep this reference for any follow up.", "ለማንኛውም ክትትል ይህን ማጣቀሻ ያስቀምጡ።")}
                </p>
                <span className={`pk-badge pk-badge--success ${styles.consoleSentRef}`}>
                  {submitted.reference}
                </span>
                <button
                  type="button"
                  className="pk-btn pk-btn--secondary pk-btn--sm"
                  onClick={startOver}
                >
                  {t("Send another request", "ሌላ ጥያቄ ይላኩ")}
                </button>
              </div>
            ) : (
              <form ref={formRef} className="pk-form" onSubmit={submit} noValidate>
                <div>
                  <span className="pk-label">{t("Topic", "ርዕስ")}</span>
                  <div className={styles.consoleChips} role="group" aria-label={t("Topic", "ርዕስ")}>
                    {topics.map((item) => (
                      <button
                        key={item.key}
                        type="button"
                        onClick={() => setTopic(item.key)}
                        aria-pressed={topic === item.key}
                        className={`${styles.consoleChip} ${topic === item.key ? styles.consoleChipOn : ""}`}
                      >
                        {item.label}
                      </button>
                    ))}
                  </div>
                  <input type="hidden" name="topic" value={topic} />
                </div>

                <div className={styles.consoleFields}>
                  <div>
                    <label className="pk-label" htmlFor="support-name">
                      {t("Full name", "ሙሉ ስም")}
                    </label>
                    <input
                      id="support-name"
                      name="fullName"
                      type="text"
                      required
                      autoComplete="name"
                      className="pk-input"
                      placeholder={t("Abel Tesfaye", "አቤል ተስፋዬ")}
                    />
                  </div>
                  <div>
                    <label className="pk-label" htmlFor="support-email">
                      {t("Email", "ኢሜይል")}
                    </label>
                    <input
                      id="support-email"
                      name="email"
                      type="email"
                      required
                      autoComplete="email"
                      className="pk-input"
                      placeholder="abel@example.com"
                    />
                  </div>
                  <div>
                    <label className="pk-label" htmlFor="support-phone">
                      {t("Phone (optional)", "ስልክ (አማራጭ)")}
                    </label>
                    <input
                      id="support-phone"
                      name="phone"
                      type="tel"
                      autoComplete="tel"
                      className="pk-input"
                      placeholder="+251 9..."
                    />
                  </div>
                  <div>
                    <label className="pk-label" htmlFor="support-role">
                      {t("I use Kuas Meda as...", "Kuas Meda ን የምጠቀመው...")}
                    </label>
                    <select
                      id="support-role"
                      name="role"
                      required
                      defaultValue="player"
                      className="pk-input"
                    >
                      <option value="player">{t("Player", "ተጫዋች")}</option>
                      <option value="organizer">{t("Organizer", "አዘጋጅ")}</option>
                      <option value="operator">{t("Field operator", "የሜዳ አንቀሳቃሽ")}</option>
                    </select>
                  </div>
                </div>

                <div>
                  <label className="pk-label" htmlFor="support-message">
                    {t("Tell us what happened", "ምን እንደተከሰተ ይንገሩን")}
                  </label>
                  <textarea
                    ref={messageRef}
                    id="support-message"
                    name="message"
                    rows={4}
                    required
                    minLength={20}
                    className="pk-input pk-input--area"
                    placeholder={t(
                      "Include the field or group name, date, and what you expected to happen...",
                      "የሜዳውን ወይም የቡድኑን ስም፣ ቀን እና ምን እንዲሆን እንደጠበቁ ያካትቱ...",
                    )}
                  />
                  <p className="pk-help">
                    {t("At least 20 characters.", "ቢያንስ 20 ፊደላት።")}
                  </p>
                </div>

                <label className={styles.consoleConsent}>
                  <input type="checkbox" name="consent" required />
                  {t(
                    "I agree that Kuas Meda may use these details to review and respond to this request.",
                    "Kuas Meda እነዚህን ዝርዝሮች ጥያቄውን ለመገምገም እና ምላሽ ለመስጠት እንዲጠቀም ተስማምቻለሁ።",
                  )}
                </label>

                {sendError && (
                  <p role="alert" className="pk-alert text-[#dc2626] dark:text-[#f87171]">
                    {sendError}
                  </p>
                )}

                <div className={styles.consoleFoot}>
                  <button type="submit" className="pk-btn pk-btn--primary" disabled={submitting}>
                    <Send className="h-3.5 w-3.5" />
                    {submitting
                      ? t("Sending...", "በመላክ ላይ...")
                      : t("Send support request", "የድጋፍ ጥያቄ ላክ")}
                  </button>
                </div>
              </form>
            )}
          </section>

          <div className={styles.consoleSide}>
            <section className="pk-card">
              <div className="pk-card__head pk-card__head--between">
                <div>
                  <span className="pk-card__icon">
                    <Mail className="h-4 w-4" />
                  </span>
                  <div>
                    <h2 className="pk-card__title">{t("Reach us", "ያግኙን")}</h2>
                    <p className="pk-card__desc">
                      {t("Typical response within one business day", "መደበኛ ምላሽ በአንድ የስራ ቀን ውስጥ")}
                    </p>
                  </div>
                </div>
                {openNow !== null && (
                  <span className={`pk-badge ${openNow ? "pk-badge--success" : "pk-badge--muted"}`}>
                    {openNow ? t("Open now", "አሁን ክፍት ነው") : t("Closed now", "አሁን ዝግ ነው")}
                  </span>
                )}
              </div>
              <div className="pk-record__row">
                <span>{t("Email", "ኢሜይል")}</span>
                <span>
                  <a href={`mailto:${SUPPORT_EMAIL}`} className="hover:text-[var(--pk-green)]">
                    {SUPPORT_EMAIL}
                  </a>
                </span>
              </div>
              <div className="pk-record__row">
                <span>
                  <MapPin className="mr-1.5 inline h-3.5 w-3.5 align-[-2px]" />
                  {t("Location", "አድራሻ")}
                </span>
                <span>{t("Addis Ababa, Ethiopia", "አዲስ አበባ፣ ኢትዮጵያ")}</span>
              </div>
              <div className="pk-record__row">
                <span>
                  <Clock className="mr-1.5 inline h-3.5 w-3.5 align-[-2px]" />
                  {t("Support hours", "የድጋፍ ሰዓቶች")}
                </span>
                <span>{t("Mon to Sat · 8:00 to 20:00 EAT", "ከሰኞ እስከ ቅዳሜ · ከ8:00 እስከ 20:00")}</span>
              </div>
            </section>

            <section className="pk-card">
              <div className="pk-card__head">
                <span className="pk-card__icon">
                  <CircleHelp className="h-4 w-4" />
                </span>
                <div>
                  <h2 className="pk-card__title">{t("Help topics", "የእገዛ ርዕሶች")}</h2>
                  <p className="pk-card__desc">
                    {t("Pick one and the form takes that topic.", "አንዱን ይምረጡ፣ ቅጹ ያንን ርዕስ ይይዛል።")}
                  </p>
                </div>
              </div>
              {helpTopics.map((item) => (
                <button
                  key={item.key}
                  type="button"
                  className={styles.consoleTopic}
                  onClick={() => pickTopic(item.key)}
                >
                  <span className="pk-card__icon">{item.icon}</span>
                  <span className={styles.consoleTopicText}>
                    <span className={`block ${styles.consoleTopicTitle}`}>{item.title}</span>
                    <span className={`block ${styles.consoleTopicDesc}`}>{item.desc}</span>
                  </span>
                  <ChevronRight className={`h-4 w-4 ${styles.consoleTopicArrow}`} />
                </button>
              ))}
            </section>
          </div>
        </div>

        <section className="pk-card">
          <div className="pk-card__head">
            <span className="pk-card__icon">
              <CircleHelp className="h-4 w-4" />
            </span>
            <div>
              <h2 className="pk-card__title">
                {t("Answers to your top questions", "ለዋና ጥያቄዎችዎ መልሶች")}
              </h2>
              <p className="pk-card__desc">
                {t(
                  "A few quick answers before you send a request.",
                  "ጥያቄ ከመላክዎ በፊት ጥቂት ፈጣን መልሶች።",
                )}
              </p>
            </div>
          </div>
          <div className={styles.consoleFaq}>
            {faqs.map((item, index) => {
              const open = openFaq === index;
              return (
                <button
                  key={item.q}
                  type="button"
                  className={`${styles.consoleFaqItem} ${open ? styles.consoleFaqOpen : ""}`}
                  aria-expanded={open}
                  onClick={() => setOpenFaq(open ? -1 : index)}
                >
                  <span className={styles.consoleFaqQ}>
                    <span className={styles.consoleFaqQText}>{item.q}</span>
                    <ChevronDown className={`h-4 w-4 ${styles.consoleFaqChevron}`} />
                  </span>
                  {open && <span className={styles.consoleFaqA}>{item.a}</span>}
                </button>
              );
            })}
          </div>
        </section>
      </>
    );
  }

  return (
    <Root className={embedded ? `${styles.page} ${styles.embedded}` : styles.page}>
      <div aria-hidden className={styles.aurora} />

      <div className={styles.wrap}>
        <header className={styles.heroHead}>
          <div className={styles.kicker}>
            <span aria-hidden className={styles.sq} />
            {t("Kuas Meda support", "የ Kuas Meda ድጋፍ")}
          </div>
          <h1 className={styles.h1}>
            {t("Let's get you", "ወደ ጨዋታው")}
            <br />
            <span className={styles.accent}>
              {t("back in the game.", "እንመልስዎ።")}
            </span>
          </h1>
          <p className={styles.sub}>
            {t(
              "Tell us what happened and include the useful details. We'll organize the request so the right kind of help is easy to find.",
              "ምን እንደተከሰተ እና ጠቃሚ ዝርዝሮችን ይንገሩን። ትክክለኛውን እገዛ በቀላሉ ለማግኘት ጥያቄዎን እናደራጃለን።",
            )}
          </p>
        </header>

        <div className={styles.heroGrid}>
          <div className={styles.info}>
            <div className={styles.infoBlock}>
              <div className={styles.label}>{t("Email", "ኢሜይል")}</div>
              <a href="mailto:ethiookuasmeda@gmail.com" className={styles.infoValue}>
                ethiookuasmeda@gmail.com
              </a>
            </div>
            <div className={styles.infoBlock}>
              <div className={styles.label}>{t("Location", "አድራሻ")}</div>
              <div className={styles.infoValue}>
                {t("Addis Ababa, Ethiopia", "አዲስ አበባ፣ ኢትዮጵያ")}
              </div>
            </div>
            <div className={styles.infoBlock}>
              <div className={styles.label}>{t("Support hours", "የድጋፍ ሰዓቶች")}</div>
              <div className={styles.infoValue}>
                {t("Mon to Sat · 8:00 to 20:00 EAT", "ከሰኞ እስከ ቅዳሜ · ከ8:00 እስከ 20:00")}
              </div>
              <div className={styles.muted}>
                {t(
                  "Typical response within one business day",
                  "መደበኛ ምላሽ በአንድ የስራ ቀን ውስጥ",
                )}
              </div>
            </div>
            <div className={styles.infoBlock}>
              <div className={styles.label}>{t("Contact", "መገናኛ")}</div>
              <a href="mailto:ethiookuasmeda@gmail.com" className={styles.infoValue}>
                {t("Contact us @", "ያግኙን @")} ethiookuasmeda@gmail.com
              </a>
            </div>
          </div>

          <FloatingPin />

          <form ref={formRef} className={styles.card} onSubmit={submit} noValidate>
            <div className={styles.cardHead}>
              <span aria-hidden className={styles.sq} />
              <span className={styles.cardHeadText}>
                {t("Contact support", "ድጋፍ ያግኙ")}
              </span>
            </div>

            {submitted ? (
              <div className={styles.sentMsg} aria-live="polite">
                <svg
                  width="17"
                  height="17"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="#2ee06f"
                  strokeWidth="2.2"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  aria-hidden
                >
                  <path d="M20 6L9 17l-5-5" />
                </svg>
                <span>
                  {t(
                    `Request sent, ${submitted.firstName}. We'll reply within one business day.`,
                    `ጥያቄው ተልኳል፣ ${submitted.firstName}። በአንድ የስራ ቀን ውስጥ ምላሽ እንሰጣለን።`,
                  )}
                </span>
                <span className={styles.reference}>{submitted.reference}</span>
                <button type="button" className={styles.again} onClick={startOver}>
                  {t("Send another request", "ሌላ ጥያቄ ይላኩ")}
                </button>
              </div>
            ) : (
              <>
                <div className={styles.chips}>
                  {topics.map((item) => (
                    <button
                      key={item.key}
                      type="button"
                      onClick={() => setTopic(item.key)}
                      aria-pressed={topic === item.key}
                      className={`${styles.chip} ${topic === item.key ? styles.chipOn : ""}`}
                    >
                      {item.label}
                    </button>
                  ))}
                </div>
                <input type="hidden" name="topic" value={topic} />

                <div className={styles.fields}>
                  <div>
                    <div className={styles.fieldLabel}>
                      <label htmlFor="support-name">{t("Full name", "ሙሉ ስም")}</label>
                    </div>
                    <input
                      id="support-name"
                      name="fullName"
                      type="text"
                      required
                      autoComplete="name"
                      className={styles.input}
                      placeholder={t("Abel Tesfaye", "አቤል ተስፋዬ")}
                    />
                  </div>
                  <div>
                    <div className={styles.fieldLabel}>
                      <label htmlFor="support-email">{t("Email", "ኢሜይል")}</label>
                    </div>
                    <input
                      id="support-email"
                      name="email"
                      type="email"
                      required
                      autoComplete="email"
                      className={styles.input}
                      placeholder="abel@example.com"
                    />
                  </div>
                  <div>
                    <div className={styles.fieldLabel}>
                      <label htmlFor="support-phone">
                        {t("Phone (optional)", "ስልክ (አማራጭ)")}
                      </label>
                    </div>
                    <input
                      id="support-phone"
                      name="phone"
                      type="tel"
                      autoComplete="tel"
                      className={styles.input}
                      placeholder="+251 9..."
                    />
                  </div>
                  <div>
                    <div className={styles.fieldLabel}>
                      <label htmlFor="support-role">
                        {t("I use Kuas Meda as...", "Kuas Meda ን የምጠቀመው...")}
                      </label>
                    </div>
                    <select
                      id="support-role"
                      name="role"
                      required
                      defaultValue="player"
                      className={styles.select}
                    >
                      <option value="player">{t("Player", "ተጫዋች")}</option>
                      <option value="organizer">{t("Organizer", "አዘጋጅ")}</option>
                      <option value="operator">{t("Field operator", "የሜዳ አንቀሳቃሽ")}</option>
                    </select>
                  </div>
                </div>

                <div className={styles.messageRow}>
                  <div className={styles.fieldLabel}>
                    <label htmlFor="support-message">
                      {t("Tell us what happened", "ምን እንደተከሰተ ይንገሩን")}
                    </label>
                  </div>
                  <textarea
                    id="support-message"
                    name="message"
                    rows={4}
                    required
                    minLength={20}
                    className={styles.textarea}
                    placeholder={t(
                      "Include the field or group name, date, and what you expected to happen...",
                      "የሜዳውን ወይም የቡድኑን ስም፣ ቀን እና ምን እንዲሆን እንደጠበቁ ያካትቱ...",
                    )}
                  />
                </div>

                <label className={styles.consent}>
                  <input type="checkbox" name="consent" required />
                  {t(
                    "I agree that Kuas Meda may use these details to review and respond to this request.",
                    "Kuas Meda እነዚህን ዝርዝሮች ጥያቄውን ለመገምገም እና ምላሽ ለመስጠት እንዲጠቀም ተስማምቻለሁ።",
                  )}
                </label>

                {sendError && (
                  <p
                    role="alert"
                    style={{
                      margin: "0 0 0.75rem",
                      borderRadius: "0.75rem",
                      border: "1px solid rgba(239,68,68,0.35)",
                      background: "rgba(239,68,68,0.12)",
                      padding: "0.7rem 0.9rem",
                      fontSize: "0.85rem",
                      color: "#fca5a5",
                    }}
                  >
                    {sendError}
                  </p>
                )}

                <button type="submit" className={styles.send} disabled={submitting}>
                  {submitting
                    ? t("Sending...", "በመላክ ላይ...")
                    : t("Send support request", "የድጋፍ ጥያቄ ላክ")}
                </button>
              </>
            )}
          </form>
        </div>
      </div>

      <section className={styles.faq}>
        <div className={styles.wrap}>
          <div className={styles.secHead}>
            <div className={styles.kicker}>
              <span aria-hidden className={styles.sq} />
              {t("FAQ", "ተደጋጋሚ ጥያቄዎች")}
            </div>
            <h2 className={styles.h2}>
              {t("Answers to your top questions", "ለዋና ጥያቄዎችዎ መልሶች")}
            </h2>
            <p className={styles.secSub}>
              {t(
                "A few quick answers before you send a request.",
                "ጥያቄ ከመላክዎ በፊት ጥቂት ፈጣን መልሶች።",
              )}
            </p>
          </div>

          <div className={styles.faqList}>
            {faqs.map((item, index) => {
              const open = openFaq === index;
              return (
                <button
                  key={item.q}
                  type="button"
                  className={`${styles.faqItem} ${open ? styles.faqOpen : ""}`}
                  aria-expanded={open}
                  onClick={() => setOpenFaq(open ? -1 : index)}
                >
                  <span className={styles.faqQ}>
                    <span aria-hidden className={styles.sq} />
                    <span className={styles.faqQText}>{item.q}</span>
                    {/* One glyph, two meanings: the + rotates into an x. */}
                    <span aria-hidden className={styles.faqSign}>
                      +
                    </span>
                  </span>
                  {open && <span className={styles.faqA}>{item.a}</span>}
                </button>
              );
            })}
          </div>
        </div>
      </section>

      <footer className={styles.footer}>
        <div className={styles.wrap}>
          <div className={styles.footGrid}>
            <div className={styles.footBrand}>
              <h3 className={styles.h3}>
                {t("Still stuck? We're around.", "አሁንም ተቸግረዋል? እኛ አለን።")}
              </h3>
              <p>
                {t(
                  "Find nearby football fields, join open groups, and book fair time slots across Addis Ababa. Built for players, organizers, and field operators.",
                  "በአዲስ አበባ ዙሪያ ቅርብ ሜዳዎችን ያግኙ፣ ክፍት ቡድኖችን ይቀላቀሉ እና ፍትሃዊ የሰዓት ክፍተቶችን ያስይዙ። ለተጫዋቾች፣ ለአዘጋጆች እና ለሜዳ አንቀሳቃሾች የተሰራ።",
                )}
              </p>
              <a href="mailto:ethiookuasmeda@gmail.com" className={styles.btnGhost}>
                {t("Email support", "ለድጋፍ ኢሜይል ይላኩ")}
              </a>
            </div>

            {footerColumns.map((column) => (
              <div key={column.title} className={styles.footCol}>
                <div className={styles.label}>{column.title}</div>
                {column.links.map((link) => (
                  <Link key={`${column.title}-${link.href}`} href={link.href}>
                    {link.label}
                  </Link>
                ))}
              </div>
            ))}
          </div>

          <div className={styles.footBar}>
            <div>
              {t(
                "© 2026 Kuas Meda · All rights reserved · Built for Addis Ababa",
                "© 2026 Kuas Meda · መብቱ በህግ የተጠበቀ ነው · ለአዲስ አበባ የተሰራ",
              )}
            </div>
            <div className={styles.links}>
              <a href="mailto:ethiookuasmeda@gmail.com">
                {t("Contact us @", "ያግኙን @")} ethiookuasmeda@gmail.com
              </a>
            </div>
          </div>
        </div>

        <div aria-hidden className={styles.wordmark}>
          <span>KuasMeda</span>
        </div>
      </footer>
    </Root>
  );
}
