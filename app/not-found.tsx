import Link from "next/link";
import { Button } from "@/components/ui/button";
import { getServerT } from "@/lib/i18n-server";

export default async function NotFound() {
  const { t } = await getServerT();

  return (
    <div className="container flex max-w-md flex-col items-center justify-center py-28 text-center">
      <p className="text-6xl font-extrabold text-pitch">404</p>
      <h1 className="mt-4 text-2xl font-bold">{t("Off the pitch", "ከሜዳ ውጭ")}</h1>
      <p className="mt-2 text-muted-foreground">
        {t(
          "We couldn't find that page. Let's get you back in the game.",
          "ያንን ገጽ ማግኘት አልቻልንም። ወደ ጨዋታው እንመልስዎ።",
        )}
      </p>
      <div className="mt-6 flex gap-3">
        <Button asChild>
          <Link href="/">{t("Go home", "ወደ መነሻ ይሂዱ")}</Link>
        </Button>
        <Button asChild variant="outline">
          <Link href="/fields">{t("Browse fields", "ሜዳዎችን ይመልከቱ")}</Link>
        </Button>
      </div>
    </div>
  );
}
