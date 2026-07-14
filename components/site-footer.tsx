import Link from "next/link";
import { Logo } from "@/components/logo";
import { getServerT } from "@/lib/i18n-server";

export async function SiteFooter() {
  const { t } = await getServerT();

  return (
    <footer className="border-t border-border bg-card text-card-foreground dark:bg-navy dark:text-white">
      <div className="container grid gap-8 py-12 md:grid-cols-4">
        <div className="md:col-span-2">
          <Logo className="text-foreground dark:text-white" showAmharic />
          <p className="mt-3 max-w-sm text-sm text-muted-foreground dark:text-white/70">
            {t(
              "Find nearby football fields, join open groups, and book fair time slots across Addis Ababa. Built for players, organizers, and field operators.",
              "በአዲስ አበባ አቅራቢያ ያሉ የእግር ኳስ ሜዳዎችን ያግኙ፣ ክፍት ቡድኖችን ይቀላቀሉ፣ ፍትሃዊ የሰዓት ክፍተቶችን ያስይዙ። ለተጫዋቾች፣ ለአዘጋጆች እና ለሜዳ አንቀሳቃሾች የተሰራ",
            )}
          </p>
        </div>

        <div>
          <h4 className="mb-3 text-sm font-semibold uppercase tracking-wide text-muted-foreground dark:text-white/60">
            {t("Product", "ምርት")}
          </h4>
          <ul className="space-y-2 text-sm text-foreground/80 dark:text-white/80">
            <li><Link href="/fields" className="hover:text-pitch-dark dark:hover:text-pitch-light">{t("Browse fields", "ሜዳዎችን ይመልከቱ")}</Link></li>
            <li><Link href="/groups" className="hover:text-pitch-dark dark:hover:text-pitch-light">{t("Open groups", "ክፍት ቡድኖች")}</Link></li>
            <li><Link href="/groups/create" className="hover:text-pitch-dark dark:hover:text-pitch-light">{t("Create a group", "ቡድን ይፍጠሩ")}</Link></li>
            <li><Link href="/about" className="hover:text-pitch-dark dark:hover:text-pitch-light">{t("How it works", "እንዴት እንደሚሰራ")}</Link></li>
            <li><Link href="/support" className="hover:text-pitch-dark dark:hover:text-pitch-light">{t("Support", "ድጋፍ")}</Link></li>
          </ul>
        </div>

        <div>
          <h4 className="mb-3 text-sm font-semibold uppercase tracking-wide text-muted-foreground dark:text-white/60">
            {t("Get started", "ይጀምሩ")}
          </h4>
          <ul className="space-y-2 text-sm text-foreground/80 dark:text-white/80">
            <li><Link href="/signup" className="hover:text-pitch-dark dark:hover:text-pitch-light">{t("Sign up", "ይመዝገቡ")}</Link></li>
            <li><Link href="/login" className="hover:text-pitch-dark dark:hover:text-pitch-light">{t("Log in", "ይግቡ")}</Link></li>
            <li><Link href="/dashboard/operator" className="hover:text-pitch-dark dark:hover:text-pitch-light">{t("For field operators", "ለሜዳ አንቀሳቃሾች")}</Link></li>
          </ul>
        </div>
      </div>
      <div className="border-t border-border dark:border-white/10">
        <div className="container flex flex-col items-center justify-between gap-2 py-5 text-xs text-muted-foreground dark:text-white/50 sm:flex-row">
          <p>{t("© 2026 Kuas Meda. Demo build for Addis Ababa.", "© 2026 ኳስ ሜዳ። ለአዲስ አበባ የተሰራ የናሙና ስሪት")}</p>
          <p>{t("Made for the beautiful game ⚽", "ለውቢቷ ጨዋታ የተሰራ ⚽")}</p>
        </div>
      </div>
    </footer>
  );
}
