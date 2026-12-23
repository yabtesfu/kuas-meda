"use client";

import * as React from "react";
import {
  CalendarCheck,
  CalendarX2,
  ChevronDown,
  Clock,
  LandPlot,
  Loader2,
  MessageSquareText,
  Send,
  ShieldAlert,
  UserRound,
  Users,
  Wallet,
  type LucideIcon,
} from "lucide-react";
import { LogoMark } from "@/components/logo";
import { SelectMenu } from "@/components/ui/select-menu";
import { useT } from "@/lib/i18n";
import styles from "./support-template.module.css";
import { submitSupportRequest } from "@/app/support/actions";

type Topic = "booking" | "payment" | "account" | "safety" | "feedback";

type Submitted = { reference: string; firstName: string };

const SUPPORT_EMAIL = "ethiookuasmeda@gmail.com";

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
 * one dark canvas, then the FAQ. The site footer closes it, as on every
 * marketing page.
 *
 * `embedded` renders the page as one block inside a console shell (the
 * operator's /dashboard/operator/support and the player's /support): a <div>
 * rather than a second <main>, no negative top margin, rounded corners, and
 * the aurora kept inside the block instead of covering the console rail.
 */
export function SupportTemplate({
  embedded = false,
}: {
  embedded?: boolean;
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

  // Hues label the topics and questions; pitch green stays the page's accent.
  const topics: { key: Topic; label: string; icon: LucideIcon; hue: string }[] = [
    { key: "booking", label: t("Booking"), icon: CalendarCheck, hue: "14, 165, 233" },
    { key: "payment", label: t("Payment"), icon: Wallet, hue: "245, 158, 11" },
    { key: "account", label: t("Account"), icon: UserRound, hue: "59, 130, 246" },
    { key: "safety", label: t("Safety"), icon: ShieldAlert, hue: "225, 29, 72" },
    { key: "feedback", label: t("Feedback"), icon: MessageSquareText, hue: "13, 148, 136" },
  ];

  const faqs = [
    {
      icon: CalendarX2,
      hue: "234, 88, 12",
      q: t("Can I cancel a field booking?"),
      a: t(
        "That depends on the field operator's policy and on how close kick off is. Send us the field, the date and your booking reference, and we will check it with the operator.",
      ),
    },
    {
      icon: Users,
      hue: "59, 130, 246",
      q: t("What if a group organizer does not answer?"),
      a: t(
        "Check your application's status first. If the match is close and you still have no answer, send us the group's name and the match date and we will look into it.",
      ),
    },
    {
      icon: ShieldAlert,
      hue: "225, 29, 72",
      q: t("How do I report unsafe behaviour?"),
      a: t(
        "Pick Safety above and tell us who was involved, where it happened and when. Leave out any personal details the report does not need.",
      ),
    },
    {
      icon: Clock,
      hue: "14, 165, 233",
      q: t("How fast will I get a reply?"),
      a: t(
        "Support runs Monday to Saturday, 8:00 to 20:00 EAT, and most requests get a reply within one business day.",
      ),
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

  return (
    <Root data-site-page={embedded ? undefined : ""} className={embedded ? `${styles.page} ${styles.embedded}` : styles.page}>
      <div aria-hidden className={styles.aurora} />

      <div className={styles.wrap}>
        <header className={styles.heroHead}>
          <div className={styles.kicker}>
            <span aria-hidden className={styles.sq} />
            {t("Kuas Meda support")}
          </div>
          <h1 className={styles.h1}>
            {t("Let's get you")}
            <br />
            <span className={styles.accent}>
              {t("back in the game.")}
            </span>
          </h1>
          <p className={styles.sub}>
            {t(
              "Tell us what happened and include the useful details. We'll organize the request so the right kind of help is easy to find.",
            )}
          </p>
        </header>

        <div className={styles.heroGrid}>
          <div className={styles.info}>
            <div className={styles.infoBlock}>
              <div className={styles.label}>{t("Email")}</div>
              <a href="mailto:ethiookuasmeda@gmail.com" className={styles.infoValue}>
                ethiookuasmeda@gmail.com
              </a>
            </div>
            <div className={styles.infoBlock}>
              <div className={styles.label}>{t("Location")}</div>
              <div className={styles.infoValue}>
                {t("Addis Ababa, Ethiopia")}
              </div>
            </div>
            <div className={styles.infoBlock}>
              <div className={styles.label}>{t("Support hours")}</div>
              <div className={styles.infoValue}>
                {t("Mon to Sat · 8:00 to 20:00 EAT")}
              </div>
              <div className={styles.muted}>
                {t(
                  "Typical response within one business day",
                )}
              </div>
            </div>
            <div className={styles.infoBlock}>
              <div className={styles.label}>{t("Contact")}</div>
              <a href="mailto:ethiookuasmeda@gmail.com" className={styles.infoValue}>
                {t("Contact us @")} ethiookuasmeda@gmail.com
              </a>
            </div>
          </div>

          <FloatingPin />

          <form ref={formRef} className={styles.card} onSubmit={submit} noValidate>
            <div className={styles.cardHead}>
              <span aria-hidden className={styles.sq} />
              <span className={styles.cardHeadText}>
                {t("Contact support")}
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
                  )}
                </span>
                <span className={styles.reference}>{submitted.reference}</span>
                <button type="button" className={styles.again} onClick={startOver}>
                  {t("Send another request")}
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
                      style={{ "--hue": item.hue } as React.CSSProperties}
                    >
                      <item.icon aria-hidden />
                      {item.label}
                    </button>
                  ))}
                </div>
                <input type="hidden" name="topic" value={topic} />

                <div className={styles.fields}>
                  <div>
                    <div className={styles.fieldLabel}>
                      <label htmlFor="support-name">{t("Full name")}</label>
                    </div>
                    <input
                      id="support-name"
                      name="fullName"
                      type="text"
                      required
                      autoComplete="name"
                      className={styles.input}
                      placeholder={t("Abel Tesfaye")}
                    />
                  </div>
                  <div>
                    <div className={styles.fieldLabel}>
                      <label htmlFor="support-email">{t("Email")}</label>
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
                        {t("Phone (optional)")}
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
                        {t("I use Kuas Meda as...")}
                      </label>
                    </div>
                    <SelectMenu
                      id="support-role"
                      name="role"
                      defaultValue="player"
                      className={styles.roleSelect}
                      title={t("How you use Kuas Meda")}
                      menuMinWidth={300}
                      hintInTrigger={false}
                      options={[
                        { value: "player", label: t("Player"), hint: t("I book fields or join groups"), icon: UserRound, hue: "16, 185, 129" },
                        { value: "organizer", label: t("Organizer"), hint: t("I run a group"), icon: Users, hue: "59, 130, 246" },
                        { value: "operator", label: t("Field operator"), hint: t("I run a pitch"), icon: LandPlot, hue: "245, 158, 11" },
                      ]}
                    />
                  </div>
                </div>

                <div className={styles.messageRow}>
                  <div className={styles.fieldLabel}>
                    <label htmlFor="support-message">
                      {t("Tell us what happened")}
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
                    )}
                  />
                </div>

                <label className={styles.consent}>
                  <input type="checkbox" name="consent" required className={styles.check} />
                  {t(
                    "I agree that Kuas Meda may use these details to review and respond to this request.",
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
                  {submitting ? t("Sending") : t("Send support request")}
                  <span className={styles.sendIc} aria-hidden>
                    {submitting ? <Loader2 className={styles.spin} /> : <Send />}
                  </span>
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
              {t("FAQ")}
            </div>
            <h2 className={styles.h2}>
              {t("Answers to your top questions")}
            </h2>
            <p className={styles.secSub}>
              {t(
                "A few quick answers before you send a request.",
              )}
            </p>
          </div>

          <div className={styles.faqList}>
            {faqs.map((item, index) => {
              const open = openFaq === index;
              const id = `faq-${index}`;
              return (
                <div key={item.q} className={`${styles.faqItem} ${open ? styles.faqOpen : ""}`} style={{ "--hue": item.hue } as React.CSSProperties}>
                  <button
                    type="button"
                    id={`${id}-q`}
                    className={styles.faqQ}
                    aria-expanded={open}
                    aria-controls={`${id}-a`}
                    onClick={() => setOpenFaq(open ? -1 : index)}
                  >
                    <span aria-hidden className={styles.faqIc}>
                      <item.icon />
                    </span>
                    <span className={styles.faqQText}>{item.q}</span>
                    <span aria-hidden className={styles.faqSign}>
                      <ChevronDown />
                    </span>
                  </button>
                  <div id={`${id}-a`} role="region" aria-labelledby={`${id}-q`} className={styles.faqA} inert={!open}>
                    <p>{item.a}</p>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </section>

    </Root>
  );
}
