import type { Metadata } from "next";
import Link from "next/link";
import { LegalPage } from "@/components/legal-page";
import { getServerT } from "@/lib/i18n-server";

export const metadata: Metadata = {
  title: "Terms of service",
  description: "The rules for using Kuas Meda as a player, a field operator or an admin.",
};

const CONTACT = "ethiookuasmeda@gmail.com";

/** Terms of service. Like the privacy policy, it describes the product as built. */
export default async function TermsPage() {
  const { t } = await getServerT();
  const mail = <a href={`mailto:${CONTACT}`}>{CONTACT}</a>;

  return (
    <LegalPage
      eyebrow={t("Legal")}
      title={t("Terms of service")}
      updated={t("Last updated 19 September 2026")}
      intro={t(
        "Kuas Meda helps players in Addis Ababa find fields, join groups and book fair time slots, and helps field operators run them. Using it means agreeing to what follows.",
      )}
      sections={[
        {
          heading: t("Accounts"),
          body: (
            <p>
              {t(
                "Players open their own account, with an email or with Google. Field operator accounts are opened by the Kuas Meda team, and admin accounts are not available to the public. Give accurate details, keep one account per person, and keep your password and passkeys to yourself. You are responsible for what happens under your account.",
              )}
            </p>
          ),
        },
        {
          heading: t("Playing fair"),
          body: (
            <ul>
              <li>
                {t(
                  "Show up for the slots you book, or cancel in time so someone else can play.",
                )}
              </li>
              <li>
                {t(
                  "Pay the dues your group agreed with the field operator.",
                )}
              </li>
              <li>
                {t(
                  "Rate and report honestly. False reports and revenge ratings hurt real people.",
                )}
              </li>
              <li>
                {t(
                  "No harassment, threats or hate, on the pitch or in the app, and nothing in a story that you have no right to post.",
                )}
              </li>
            </ul>
          ),
        },
        {
          heading: t("Bookings and money"),
          body: (
            <p>
              {t(
                "Kuas Meda does not take payments. Prices and monthly fees are set for each field, and you pay the field operator directly. The app records what is owed and what is paid so that both sides see the same numbers. A disagreement about a booking or a payment goes to an admin through a report.",
              )}
            </p>
          ),
        },
        {
          heading: t("The fields themselves"),
          body: (
            <p>
              {t(
                "We do not own or run the fields. Each field is the responsibility of its operator, and what happens during a game is the responsibility of the people playing it. We list fields as accurately as operators and admins keep them, and a field can be unavailable, under construction or out of service at short notice.",
              )}
            </p>
          ),
        },
        {
          heading: t("Moderation"),
          body: (
            <p>
              {t(
                "Admins review reports. They can dismiss one, issue a warning, suspend a field operator or ban an account, and they can remove a story. A banned account sees why. If you think a decision is wrong, write to us and a person will look at it again.",
              )}
            </p>
          ),
        },
        {
          heading: t("What you post"),
          body: (
            <p>
              {t(
                "Your photos, stories and words stay yours. By posting them you let us show them inside Kuas Meda to the people the app is built to show them to.",
              )}
            </p>
          ),
        },
        {
          heading: t("Leaving, and being asked to leave"),
          body: (
            <p>
              {t(
                "A player can delete their account at any time from Edit profile, once any dues are settled. We can close an account that breaks these terms. How your data is handled in both cases is in the ",
              )}
              <Link href="/privacy">{t("privacy policy")}</Link>.
            </p>
          ),
        },
        {
          heading: t("The service as it is"),
          body: (
            <p>
              {t(
                "We work to keep Kuas Meda running and correct, but it is offered as it is, without a promise that it will always be available or free of mistakes. These terms are governed by the laws of Ethiopia.",
              )}
            </p>
          ),
        },
        {
          heading: t("Changes and contact"),
          body: (
            <p>
              {t(
                "When these terms change we update the date at the top. Questions go to ",
              )}
              {mail}.
            </p>
          ),
        },
      ]}
    />
  );
}
