import Link from "next/link";
import { LogIn } from "lucide-react";
import { Button } from "@/components/ui/button";
import { getServerT } from "@/lib/i18n-server";
import { getUserWithProfile } from "@/lib/auth/get-user";
import { getBrowsableFields } from "@/lib/data/fields";
import { FieldsBrowser } from "./fields-browser";

/**
 * The field directory — a PLAYER surface.
 *
 * Guests get a login prompt (fields are auth-gated by RLS). Admins and field
 * operators never get here: middleware sends them to their own dashboard, since
 * browsing pitches is a player's job, not theirs.
 */
export default async function FieldsPage() {
  const { t } = await getServerT();
  const { user } = await getUserWithProfile();

  if (!user) {
    return (
      <div className="container flex max-w-md flex-col items-center justify-center py-24 text-center">
        <span className="grid h-14 w-14 place-items-center rounded-full bg-pitch-100 text-pitch-dark dark:bg-pitch/15 dark:text-pitch-light">
          <LogIn className="h-7 w-7" />
        </span>
        <h1 className="mt-5 text-2xl font-extrabold tracking-tight">
          {t("Log in to browse fields", "ሜዳዎችን ለማየት ይግቡ")}
        </h1>
        <p className="mt-2 text-sm text-muted-foreground">
          {t(
            "Sign in to see every pitch in Addis Ababa, their time slots, and prices.",
            "በአዲስ አበባ ያሉ ሁሉንም ሜዳዎች፣ የሰዓት ክፍተቶቻቸውን እና ዋጋዎቻቸውን ለማየት ይግቡ።",
          )}
        </p>
        <div className="mt-6 flex gap-3">
          <Button asChild>
            <Link href="/login">{t("Log in", "ይግቡ")}</Link>
          </Button>
          <Button asChild variant="outline">
            <Link href="/signup">{t("Sign up", "ይመዝገቡ")}</Link>
          </Button>
        </div>
      </div>
    );
  }

  const fields = await getBrowsableFields();

  return (
    <div className="container py-10">
      <div className="mb-8">
        <h1 className="text-3xl font-extrabold tracking-tight">
          {t("Football fields in Addis Ababa", "በአዲስ አበባ የእግር ኳስ ሜዳዎች")}
        </h1>
        <p className="mt-2 text-muted-foreground">
          {t(
            "Browse pitches by area, type, and price. Tap a field to see its available time slots.",
            "ሜዳዎችን በአካባቢ፣ በዓይነት እና በዋጋ ያስሱ። ክፍት የሰዓት ክፍተቶቹን ለማየት ሜዳ ይንኩ",
          )}
        </p>
      </div>

      <FieldsBrowser fields={fields} />
    </div>
  );
}
