"use client";

import * as React from "react";
import Link from "next/link";
import { LogoMark } from "@/components/logo";
import { useT } from "@/lib/i18n";
import styles from "./support-template.module.css";

type Topic = "booking" | "payment" | "account" | "safety" | "feedback";

type Submitted = { reference: string; firstName: string };

/** The pin that floats beside the form: our logo mark, lit like neon. */
function FloatingPin() {
  return (
    <div className={styles.visual}>
      <div aria-hidden className={styles.glow} />
      <LogoMark className={styles.pin} idPrefix="support-pin" />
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
 * The footer here replaces the site-wide one for this route only (see
 * <GlobalFooter />), which is why the markup is duplicated rather than reused.
 */
export function SupportTemplate() {
  const t = useT();
  const formRef = React.useRef<HTMLFormElement>(null);
  const [topic, setTopic] = React.useState<Topic>("booking");
  const [submitting, setSubmitting] = React.useState(false);
  const [submitted, setSubmitted] = React.useState<Submitted | null>(null);
  const [openFaq, setOpenFaq] = React.useState(0);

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
        "Cancellation depends on the field operator's policy and how close the booking is to kick-off. Include the field, date, and booking reference in your request.",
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
    window.setTimeout(() => {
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
      setSubmitting(false);
      setSubmitted({ reference, firstName: fullName.split(" ")[0] || fullName });
    }, 650);
  }

  function startOver() {
    formRef.current?.reset();
    setTopic("booking");
    setSubmitted(null);
  }

  return (
    <main className={styles.page}>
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
              <a href="mailto:support@kuasmeda.com" className={styles.infoValue}>
                support@kuasmeda.com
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
              <div className={styles.label}>{t("Social", "ማህበራዊ")}</div>
              <div className={styles.socials}>
                <a href="https://instagram.com" target="_blank" rel="noreferrer">
                  Instagram
                </a>
                <a href="https://x.com" target="_blank" rel="noreferrer">
                  X
                </a>
                <a href="https://youtube.com" target="_blank" rel="noreferrer">
                  YouTube
                </a>
              </div>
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
                  className={styles.faqItem}
                  aria-expanded={open}
                  onClick={() => setOpenFaq(open ? -1 : index)}
                >
                  <span className={styles.faqQ}>
                    <span aria-hidden className={styles.sq} />
                    <span className={styles.faqQText}>{item.q}</span>
                    <span aria-hidden className={styles.faqSign}>
                      {open ? "–" : "+"}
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
              <a href="mailto:support@kuasmeda.com" className={styles.btnGhost}>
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
              <a href="https://facebook.com" target="_blank" rel="noreferrer">
                Facebook
              </a>
              <a href="https://instagram.com" target="_blank" rel="noreferrer">
                Instagram
              </a>
              <a href="https://linkedin.com" target="_blank" rel="noreferrer">
                LinkedIn
              </a>
              <a href="https://youtube.com" target="_blank" rel="noreferrer">
                YouTube
              </a>
            </div>
          </div>
        </div>

        <div aria-hidden className={styles.wordmark}>
          <span>KuasMeda</span>
        </div>
      </footer>
    </main>
  );
}
