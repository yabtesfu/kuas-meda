import type { Metadata } from "next";
import { LegalPage } from "@/components/legal-page";
import { getServerT } from "@/lib/i18n-server";

export const metadata: Metadata = {
  title: "Privacy policy",
  description: "What Kuas Meda collects, why, who sees it, and how to delete it.",
};

const CONTACT = "ethiookuasmeda@gmail.com";

/**
 * Privacy policy. Every statement here describes what the code does today:
 * what signup and Google sign in store, who can read which rows, which outside
 * services receive data, and what account deletion removes. Change the product
 * and this page has to change with it.
 */
export default async function PrivacyPage() {
  const { t } = await getServerT();
  const mail = <a href={`mailto:${CONTACT}`}>{CONTACT}</a>;

  return (
    <LegalPage
      eyebrow={t("Legal")}
      title={t("Privacy policy")}
      updated={t("Last updated 30 September 2026")}
      intro={t(
        "Kuas Meda is a football field booking and player matching platform for Addis Ababa. This page says what we collect, why, who sees it, and how you remove it.",
      )}
      sections={[
        {
          heading: t("What we collect"),
          body: (
            <ul>
              <li>
                <strong>{t("Your account.")}</strong>{" "}
                {t(
                  "Name, email, username, phone number and skill level, plus a photo, a cover and a bio if you add them. Your password is kept by our sign in provider in hashed form. We never see it.",
                )}
              </li>
              <li>
                <strong>{t("Google sign in.")}</strong>{" "}
                {t(
                  "If you continue with Google, Google gives us your name, your email and the address of your profile picture. We do not receive your Google password, your contacts or anything else.",
                )}
              </li>
              <li>
                <strong>{t("What you do here.")}</strong>{" "}
                {t(
                  "The groups you join, your bookings, the dues a field operator records for you, the ratings you give and receive, the stories you post, and any report you file or that is filed about you.",
                )}
              </li>
              <li>
                <strong>{t("Support messages.")}</strong>{" "}
                {t(
                  "The name, email, phone number and message you send through the support form.",
                )}
              </li>
              <li>
                <strong>{t("Your browser.")}</strong>{" "}
                {t(
                  "Sign in cookies, and your language and theme choice. There are no advertising or analytics trackers.",
                )}
              </li>
              <li>
                <strong>{t("Location, only when you ask.")}</strong>{" "}
                {t(
                  "If you tag a story with a place, your browser asks first, and your position goes to OpenStreetMap once to find the name of the neighbourhood. We keep the name, not the coordinates.",
                )}
              </li>
            </ul>
          ),
        },
        {
          heading: t("Why we use it"),
          body: (
            <p>
              {t(
                "To run your account and sign you in, to match players with groups and fields, to let field operators manage slots, bookings and dues, to keep the platform fair through ratings, reports and bans, to answer support requests, and to send account email: confirmations, reset codes, security notices and one welcome message.",
              )}
            </p>
          ),
        },
        {
          heading: t("Who sees it"),
          body: (
            <>
              <ul>
                <li>
                  {t(
                    "Other members see your name, username, photo, skill level and ratings where you appear, such as inside a group you joined, and on your profile page your stories, games and match history. Switch on Private profile in Edit profile and those show to your friends only.",
                  )}
                </li>
                <li>
                  {t(
                    "A field operator sees the name and phone number of players in the groups at their fields, so a booking can actually be run.",
                  )}
                </li>
                <li>
                  {t(
                    "Admins see accounts, reports and support messages in order to moderate.",
                  )}
                </li>
              </ul>
              <p>
                {t(
                  "We do not sell personal data. The services that process it for us are Supabase (database, sign in and file storage), Cloudflare (hosting and image resizing), Brevo (email delivery), Google (sign in and map embeds) and OpenStreetMap (the place lookup above).",
                )}
              </p>
            </>
          ),
        },
        {
          heading: t("How long we keep it, and deleting it"),
          body: (
            <>
              <p>
                {t(
                  "We keep your data while your account is open. A player can delete their account from Edit profile. That removes the profile and everything attached to it: memberships, applications, bookings, ratings, stories, dues and the reports you filed. An account with unpaid dues has to settle them with the operator first.",
                )}
              </p>
              <p>
                {t(
                  "Support messages stay in our records after an account is gone, without the link to it. Field operator and admin accounts are closed by an admin. For any of these, or for a copy of your data, write to ",
                )}
                {mail}.
              </p>
            </>
          ),
        },
        {
          heading: t("How we protect it"),
          body: (
            <p>
              {t(
                "Access rules live in the database itself, so each role can only read the rows it is allowed to. Passwords are hashed, passkeys are supported, admin accounts can require a second step, and we email you when your password or your email address changes.",
              )}
            </p>
          ),
        },
        {
          heading: t("Children"),
          body: (
            <p>
              {t(
                "Kuas Meda is not meant for children under 13. If you believe a child has opened an account, write to us and we will remove it.",
              )}
            </p>
          ),
        },
        {
          heading: t("Changes and contact"),
          body: (
            <p>
              {t(
                "When this policy changes we update the date at the top. Questions go to ",
              )}
              {mail}.
            </p>
          ),
        },
      ]}
    />
  );
}
