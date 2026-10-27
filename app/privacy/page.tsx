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
      eyebrow={t("Legal", "ህጋዊ")}
      title={t("Privacy policy", "የግላዊነት መመሪያ")}
      updated={t("Last updated 30 September 2026", "ለመጨረሻ ጊዜ የተሻሻለው መስከረም 20 ቀን 2019 ዓ.ም.")}
      intro={t(
        "Kuas Meda is a football field booking and player matching platform for Addis Ababa. This page says what we collect, why, who sees it, and how you remove it.",
        "Kuas Meda ለአዲስ አበባ የተሰራ የእግር ኳስ ሜዳ ማስያዣ እና የተጫዋች ማገናኛ መድረክ ነው። ይህ ገጽ ምን እንደምንሰበስብ፣ ለምን፣ ማን እንደሚያየው እና እንዴት እንደሚያስወግዱት ይገልጻል።",
      )}
      sections={[
        {
          heading: t("What we collect", "የምንሰበስበው"),
          body: (
            <ul>
              <li>
                <strong>{t("Your account.", "መለያዎ።")}</strong>{" "}
                {t(
                  "Name, email, username, phone number and skill level, plus a photo, a cover and a bio if you add them. Your password is kept by our sign in provider in hashed form. We never see it.",
                  "ስም፣ ኢሜይል፣ የተጠቃሚ ስም፣ ስልክ ቁጥር እና የክህሎት ደረጃ፣ እንዲሁም ካከሉ ፎቶ፣ የሽፋን ምስል እና መግለጫ። የይለፍ ቃልዎ በመግቢያ አገልግሎት ሰጪያችን በተመሰጠረ መልኩ ይቀመጣል። እኛ በፍጹም አናየውም።",
                )}
              </li>
              <li>
                <strong>{t("Google sign in.", "በ Google መግባት።")}</strong>{" "}
                {t(
                  "If you continue with Google, Google gives us your name, your email and the address of your profile picture. We do not receive your Google password, your contacts or anything else.",
                  "በ Google ከቀጠሉ Google ስምዎን፣ ኢሜይልዎን እና የመገለጫ ምስልዎን አድራሻ ይሰጠናል። የ Google የይለፍ ቃልዎን፣ እውቂያዎችዎን ወይም ሌላ ነገር አንቀበልም።",
                )}
              </li>
              <li>
                <strong>{t("What you do here.", "እዚህ የሚያደርጉት።")}</strong>{" "}
                {t(
                  "The groups you join, your bookings, the dues a field operator records for you, the ratings you give and receive, the stories you post, and any report you file or that is filed about you.",
                  "የሚቀላቀሏቸው ቡድኖች፣ ማስያዣዎችዎ፣ የሜዳ አንቀሳቃሽ የሚመዘግብልዎ ክፍያዎች፣ የሚሰጧቸው እና የሚቀበሏቸው ደረጃዎች፣ የሚለጥፏቸው ታሪኮች እና እርስዎ ያቀረቡት ወይም በእርስዎ ላይ የቀረበ ማንኛውም ሪፖርት።",
                )}
              </li>
              <li>
                <strong>{t("Support messages.", "የድጋፍ መልዕክቶች።")}</strong>{" "}
                {t(
                  "The name, email, phone number and message you send through the support form.",
                  "በድጋፍ ቅጹ የሚልኩት ስም፣ ኢሜይል፣ ስልክ ቁጥር እና መልዕክት።",
                )}
              </li>
              <li>
                <strong>{t("Your browser.", "አሳሽዎ።")}</strong>{" "}
                {t(
                  "Sign in cookies, and your language and theme choice. There are no advertising or analytics trackers.",
                  "የመግቢያ ኩኪዎች፣ እንዲሁም የቋንቋ እና የገጽታ ምርጫዎ። የማስታወቂያም ሆነ የትንታኔ መከታተያዎች የሉም።",
                )}
              </li>
              <li>
                <strong>{t("Location, only when you ask.", "አካባቢ፣ ሲጠይቁ ብቻ።")}</strong>{" "}
                {t(
                  "If you tag a story with a place, your browser asks first, and your position goes to OpenStreetMap once to find the name of the neighbourhood. We keep the name, not the coordinates.",
                  "ታሪክ ላይ ቦታ ካከሉ አሳሽዎ በመጀመሪያ ይጠይቃል፣ ከዚያም የሰፈሩን ስም ለማግኘት አቀማመጥዎ አንድ ጊዜ ወደ OpenStreetMap ይላካል። የምናስቀምጠው ስሙን እንጂ መጋጠሚያዎቹን አይደለም።",
                )}
              </li>
            </ul>
          ),
        },
        {
          heading: t("Why we use it", "ለምን እንጠቀመዋለን"),
          body: (
            <p>
              {t(
                "To run your account and sign you in, to match players with groups and fields, to let field operators manage slots, bookings and dues, to keep the platform fair through ratings, reports and bans, to answer support requests, and to send account email: confirmations, reset codes, security notices and one welcome message.",
                "መለያዎን ለማስተዳደር እና ለማስገባት፣ ተጫዋቾችን ከቡድኖች እና ከሜዳዎች ጋር ለማገናኘት፣ የሜዳ አንቀሳቃሾች ሰዓቶችን፣ ማስያዣዎችን እና ክፍያዎችን እንዲያስተዳድሩ፣ በደረጃዎች፣ በሪፖርቶች እና በእገዳዎች መድረኩን ፍትሃዊ ለማድረግ፣ የድጋፍ ጥያቄዎችን ለመመለስ እና የመለያ ኢሜይሎችን ለመላክ፦ ማረጋገጫዎች፣ የማስጀመሪያ ኮዶች፣ የደህንነት ማሳወቂያዎች እና አንድ የእንኳን ደህና መጡ መልዕክት።",
              )}
            </p>
          ),
        },
        {
          heading: t("Who sees it", "ማን ያየዋል"),
          body: (
            <>
              <ul>
                <li>
                  {t(
                    "Other members see your name, username, photo, skill level and ratings where you appear, such as inside a group you joined, and on your profile page your stories, games and match history. Switch on Private profile in Edit profile and those show to your friends only.",
                    "ሌሎች አባላት እርስዎ በሚታዩበት ቦታ፣ ለምሳሌ በተቀላቀሉት ቡድን ውስጥ፣ ስምዎን፣ የተጠቃሚ ስምዎን፣ ፎቶዎን፣ የክህሎት ደረጃዎን እና ደረጃዎችዎን፣ በመገለጫ ገጽዎ ላይ ደግሞ ታሪኮችዎን፣ ጨዋታዎችዎን እና የጨዋታ ታሪክዎን ያያሉ። በመገለጫ አርትዕ ውስጥ የግል መገለጫን ሲያበሩ እነዚህ ለጓደኞችዎ ብቻ ይታያሉ።",
                  )}
                </li>
                <li>
                  {t(
                    "A field operator sees the name and phone number of players in the groups at their fields, so a booking can actually be run.",
                    "የሜዳ አንቀሳቃሽ ማስያዣ በተግባር እንዲካሄድ በሜዳዎቹ ያሉ ቡድኖች ውስጥ ያሉ ተጫዋቾችን ስም እና ስልክ ቁጥር ያያል።",
                  )}
                </li>
                <li>
                  {t(
                    "Admins see accounts, reports and support messages in order to moderate.",
                    "አስተዳዳሪዎች ለመቆጣጠር መለያዎችን፣ ሪፖርቶችን እና የድጋፍ መልዕክቶችን ያያሉ።",
                  )}
                </li>
              </ul>
              <p>
                {t(
                  "We do not sell personal data. The services that process it for us are Supabase (database, sign in and file storage), Cloudflare (hosting and image resizing), Brevo (email delivery), Google (sign in and map embeds) and OpenStreetMap (the place lookup above).",
                  "የግል መረጃ አንሸጥም። መረጃውን ለእኛ የሚያስኬዱ አገልግሎቶች Supabase (ዳታቤዝ፣ መግቢያ እና የፋይል ማከማቻ)፣ Cloudflare (ማስተናገጃ እና የምስል መጠን ማስተካከያ)፣ Brevo (ኢሜይል ማድረሻ)፣ Google (መግቢያ እና የካርታ ማሳያዎች) እና OpenStreetMap (ከላይ ያለው የቦታ ፍለጋ) ናቸው።",
                )}
              </p>
            </>
          ),
        },
        {
          heading: t("How long we keep it, and deleting it", "ለምን ያህል ጊዜ እናቆየዋለን፣ እና መሰረዝ"),
          body: (
            <>
              <p>
                {t(
                  "We keep your data while your account is open. A player can delete their account from Edit profile. That removes the profile and everything attached to it: memberships, applications, bookings, ratings, stories, dues and the reports you filed. An account with unpaid dues has to settle them with the operator first.",
                  "መለያዎ ክፍት እስከሆነ ድረስ መረጃዎን እናቆያለን። ተጫዋች መለያውን ከመገለጫ ማስተካከያ መሰረዝ ይችላል። ይህ መገለጫውን እና ከእሱ ጋር የተያያዘውን ሁሉ ያስወግዳል፦ አባልነቶች፣ ማመልከቻዎች፣ ማስያዣዎች፣ ደረጃዎች፣ ታሪኮች፣ ክፍያዎች እና ያቀረቧቸው ሪፖርቶች። ያልተከፈለ ክፍያ ያለበት መለያ በመጀመሪያ ከአንቀሳቃሹ ጋር መጨረስ አለበት።",
                )}
              </p>
              <p>
                {t(
                  "Support messages stay in our records after an account is gone, without the link to it. Field operator and admin accounts are closed by an admin. For any of these, or for a copy of your data, write to ",
                  "የድጋፍ መልዕክቶች መለያ ከተሰረዘ በኋላም ከመለያው ጋር ያለ ግንኙነት በመዝገባችን ይቆያሉ። የሜዳ አንቀሳቃሽ እና የአስተዳዳሪ መለያዎች በአስተዳዳሪ ይዘጋሉ። ለእነዚህ ወይም የመረጃዎን ቅጂ ለማግኘት ወደዚህ ይጻፉ፦ ",
                )}
                {mail}.
              </p>
            </>
          ),
        },
        {
          heading: t("How we protect it", "እንዴት እንጠብቀዋለን"),
          body: (
            <p>
              {t(
                "Access rules live in the database itself, so each role can only read the rows it is allowed to. Passwords are hashed, passkeys are supported, admin accounts can require a second step, and we email you when your password or your email address changes.",
                "የመዳረሻ ደንቦች በዳታቤዙ ውስጥ ስለሚኖሩ እያንዳንዱ ሚና የተፈቀደለትን ረድፎች ብቻ ማንበብ ይችላል። የይለፍ ቃላት ተመስጥረዋል፣ የይለፍ ቁልፎች ይደገፋሉ፣ የአስተዳዳሪ መለያዎች ሁለተኛ ደረጃ ማረጋገጫ ሊጠይቁ ይችላሉ፣ እንዲሁም የይለፍ ቃልዎ ወይም ኢሜይልዎ ሲቀየር በኢሜይል እናሳውቅዎታለን።",
              )}
            </p>
          ),
        },
        {
          heading: t("Children", "ልጆች"),
          body: (
            <p>
              {t(
                "Kuas Meda is not meant for children under 13. If you believe a child has opened an account, write to us and we will remove it.",
                "Kuas Meda ከ13 ዓመት በታች ለሆኑ ልጆች የታሰበ አይደለም። ልጅ መለያ እንደከፈተ ካመኑ ይጻፉልን፣ እናስወግደዋለን።",
              )}
            </p>
          ),
        },
        {
          heading: t("Changes and contact", "ለውጦች እና አድራሻ"),
          body: (
            <p>
              {t(
                "When this policy changes we update the date at the top. Questions go to ",
                "ይህ መመሪያ ሲቀየር ከላይ ያለውን ቀን እናሻሽላለን። ጥያቄዎች ወደዚህ ይላኩ፦ ",
              )}
              {mail}.
            </p>
          ),
        },
      ]}
    />
  );
}
