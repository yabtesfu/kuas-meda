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
      eyebrow={t("Legal", "ህጋዊ")}
      title={t("Terms of service", "የአገልግሎት ውል")}
      updated={t("Last updated 19 September 2026", "ለመጨረሻ ጊዜ የተሻሻለው መስከረም 9 ቀን 2019 ዓ.ም.")}
      intro={t(
        "Kuas Meda helps players in Addis Ababa find fields, join groups and book fair time slots, and helps field operators run them. Using it means agreeing to what follows.",
        "Kuas Meda በአዲስ አበባ ያሉ ተጫዋቾች ሜዳዎችን እንዲያገኙ፣ ቡድኖችን እንዲቀላቀሉ እና ፍትሃዊ የሰዓት ክፍተቶችን እንዲያስይዙ፣ የሜዳ አንቀሳቃሾችም እንዲያስተዳድሯቸው ይረዳል። መጠቀምዎ ከዚህ በታች ያለውን መቀበልዎን ያሳያል።",
      )}
      sections={[
        {
          heading: t("Accounts", "መለያዎች"),
          body: (
            <p>
              {t(
                "Players open their own account, with an email or with Google. Field operator accounts are opened by the Kuas Meda team, and admin accounts are not available to the public. Give accurate details, keep one account per person, and keep your password and passkeys to yourself. You are responsible for what happens under your account.",
                "ተጫዋቾች በኢሜይል ወይም በ Google የራሳቸውን መለያ ይከፍታሉ። የሜዳ አንቀሳቃሽ መለያዎች በ Kuas Meda ቡድን ይከፈታሉ፣ የአስተዳዳሪ መለያዎችም ለህዝብ ክፍት አይደሉም። ትክክለኛ መረጃ ይስጡ፣ ለአንድ ሰው አንድ መለያ ብቻ ይያዙ፣ የይለፍ ቃልዎን እና የይለፍ ቁልፎችዎን ለራስዎ ብቻ ይያዙ። በመለያዎ ለሚከናወነው ነገር ተጠያቂው እርስዎ ነዎት።",
              )}
            </p>
          ),
        },
        {
          heading: t("Playing fair", "በፍትሃዊነት መጫወት"),
          body: (
            <ul>
              <li>
                {t(
                  "Show up for the slots you book, or cancel in time so someone else can play.",
                  "ላስያዙት ሰዓት ይገኙ፣ ወይም ሌላ ሰው እንዲጫወት በጊዜ ይሰርዙ።",
                )}
              </li>
              <li>
                {t(
                  "Pay the dues your group agreed with the field operator.",
                  "ቡድንዎ ከሜዳ አንቀሳቃሹ ጋር የተስማማበትን ክፍያ ይክፈሉ።",
                )}
              </li>
              <li>
                {t(
                  "Rate and report honestly. False reports and revenge ratings hurt real people.",
                  "በሐቀኝነት ደረጃ ይስጡ እና ሪፖርት ያድርጉ። የሐሰት ሪፖርቶች እና የበቀል ደረጃዎች እውነተኛ ሰዎችን ይጎዳሉ።",
                )}
              </li>
              <li>
                {t(
                  "No harassment, threats or hate, on the pitch or in the app, and nothing in a story that you have no right to post.",
                  "በሜዳም ሆነ በመተግበሪያው ውስጥ ትንኮሳ፣ ዛቻ ወይም ጥላቻ አይፈቀድም፣ እንዲሁም የመለጠፍ መብት የሌለዎትን ነገር በታሪክ ላይ አይለጥፉ።",
                )}
              </li>
            </ul>
          ),
        },
        {
          heading: t("Bookings and money", "ማስያዣዎች እና ገንዘብ"),
          body: (
            <p>
              {t(
                "Kuas Meda does not take payments. Prices and monthly fees are set for each field, and you pay the field operator directly. The app records what is owed and what is paid so that both sides see the same numbers. A disagreement about a booking or a payment goes to an admin through a report.",
                "Kuas Meda ክፍያ አይቀበልም። ዋጋዎች እና ወርሃዊ ክፍያዎች ለእያንዳንዱ ሜዳ ይወሰናሉ፣ እርስዎም በቀጥታ ለሜዳ አንቀሳቃሹ ይከፍላሉ። ሁለቱም ወገኖች አንድ አይነት ቁጥር እንዲያዩ መተግበሪያው የሚፈለገውን እና የተከፈለውን ይመዘግባል። ስለ ማስያዣ ወይም ክፍያ የሚነሳ አለመግባባት በሪፖርት በኩል ወደ አስተዳዳሪ ይሄዳል።",
              )}
            </p>
          ),
        },
        {
          heading: t("The fields themselves", "ሜዳዎቹ ራሳቸው"),
          body: (
            <p>
              {t(
                "We do not own or run the fields. Each field is the responsibility of its operator, and what happens during a game is the responsibility of the people playing it. We list fields as accurately as operators and admins keep them, and a field can be unavailable, under construction or out of service at short notice.",
                "ሜዳዎቹ የእኛ አይደሉም፣ እኛም አናንቀሳቅሳቸውም። እያንዳንዱ ሜዳ የአንቀሳቃሹ ኃላፊነት ነው፣ በጨዋታ ወቅት የሚሆነውም የሚጫወቱት ሰዎች ኃላፊነት ነው። ሜዳዎችን የምንዘረዝረው አንቀሳቃሾች እና አስተዳዳሪዎች ባዘመኗቸው ልክ ነው፣ አንድ ሜዳም በአጭር ጊዜ ማስታወቂያ ዝግ፣ በግንባታ ላይ ወይም ከአገልግሎት ውጪ ሊሆን ይችላል።",
              )}
            </p>
          ),
        },
        {
          heading: t("Moderation", "ቁጥጥር"),
          body: (
            <p>
              {t(
                "Admins review reports. They can dismiss one, issue a warning, suspend a field operator or ban an account, and they can remove a story. A banned account sees why. If you think a decision is wrong, write to us and a person will look at it again.",
                "አስተዳዳሪዎች ሪፖርቶችን ይመረምራሉ። ሪፖርትን ውድቅ ማድረግ፣ ማስጠንቀቂያ መስጠት፣ የሜዳ አንቀሳቃሽን ማገድ ወይም መለያን ማገድ ይችላሉ፣ ታሪክንም ማስወገድ ይችላሉ። የታገደ መለያ ምክንያቱን ያያል። ውሳኔ ስህተት ነው ብለው ካሰቡ ይጻፉልን፣ ሰው እንደገና ይመለከተዋል።",
              )}
            </p>
          ),
        },
        {
          heading: t("What you post", "የሚለጥፉት"),
          body: (
            <p>
              {t(
                "Your photos, stories and words stay yours. By posting them you let us show them inside Kuas Meda to the people the app is built to show them to.",
                "ፎቶዎችዎ፣ ታሪኮችዎ እና ቃላትዎ የእርስዎ ሆነው ይቆያሉ። ሲለጥፏቸው መተግበሪያው እንዲያሳያቸው ለተሰራላቸው ሰዎች በ Kuas Meda ውስጥ እንድናሳያቸው ይፈቅዱልናል።",
              )}
            </p>
          ),
        },
        {
          heading: t("Leaving, and being asked to leave", "መውጣት፣ እና እንዲወጡ መጠየቅ"),
          body: (
            <p>
              {t(
                "A player can delete their account at any time from Edit profile, once any dues are settled. We can close an account that breaks these terms. How your data is handled in both cases is in the ",
                "ተጫዋች ክፍያዎች ከተጠናቀቁ በኋላ በማንኛውም ጊዜ መለያውን ከመገለጫ ማስተካከያ መሰረዝ ይችላል። እነዚህን ውሎች የሚጥስ መለያን መዝጋት እንችላለን። በሁለቱም ሁኔታዎች መረጃዎ እንዴት እንደሚያዝ በዚህ ተገልጿል፦ ",
              )}
              <Link href="/privacy">{t("privacy policy", "የግላዊነት መመሪያ")}</Link>.
            </p>
          ),
        },
        {
          heading: t("The service as it is", "አገልግሎቱ እንዳለ"),
          body: (
            <p>
              {t(
                "We work to keep Kuas Meda running and correct, but it is offered as it is, without a promise that it will always be available or free of mistakes. These terms are governed by the laws of Ethiopia.",
                "Kuas Meda እንዲሰራ እና ትክክል እንዲሆን እንሰራለን፣ ነገር ግን ሁልጊዜ እንደሚገኝ ወይም ከስህተት ነጻ እንደሚሆን ቃል ሳንገባ እንዳለ የሚቀርብ ነው። እነዚህ ውሎች በኢትዮጵያ ህጎች ይተዳደራሉ።",
              )}
            </p>
          ),
        },
        {
          heading: t("Changes and contact", "ለውጦች እና አድራሻ"),
          body: (
            <p>
              {t(
                "When these terms change we update the date at the top. Questions go to ",
                "እነዚህ ውሎች ሲቀየሩ ከላይ ያለውን ቀን እናሻሽላለን። ጥያቄዎች ወደዚህ ይላኩ፦ ",
              )}
              {mail}.
            </p>
          ),
        },
      ]}
    />
  );
}
