import Link from "next/link";
import { redirect } from "next/navigation";
import { ShieldX } from "lucide-react";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { LogoutButton } from "@/components/logout-button";
import { getUserWithProfile } from "@/lib/auth/get-user";
import { getServerT } from "@/lib/i18n-server";
import { formatDateTime } from "@/lib/utils";

export const metadata = { title: "Account suspended" };

/**
 * Where a banned account lands. They keep their session (so they can read this
 * and appeal) but middleware sends every other route here, and every write
 * policy in the database refuses them.
 */
export default async function BannedPage() {
  const { t } = await getServerT();
  const { user, profile } = await getUserWithProfile();

  if (!user || !profile) redirect("/login");
  if (profile.account_status !== "banned") redirect("/dashboard");

  return (
    <div className="container flex max-w-lg flex-col justify-center py-20">
      <Card className="p-8 text-center">
        <span className="mx-auto grid h-14 w-14 place-items-center rounded-full bg-red-100 text-red-600 dark:bg-red-500/15 dark:text-red-400">
          <ShieldX className="h-7 w-7" />
        </span>

        <h1 className="mt-5 text-2xl font-extrabold tracking-tight">
          {t("Your account is suspended", "መለያዎ ታግዷል")}
        </h1>

        <p className="mt-2 text-sm text-muted-foreground">
          {t(
            "An admin has suspended this account, so you can't book fields, join groups, or post reviews right now.",
            "አስተዳዳሪ ይህን መለያ አግዶታል፣ ስለዚህ አሁን ሜዳ ማስያዝ፣ ቡድን መቀላቀል ወይም ግምገማ መጻፍ አይችሉም።",
          )}
        </p>

        {profile.ban_reason && (
          <div className="mt-6 rounded-xl border border-border bg-muted/50 p-4 text-left">
            <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
              {t("Reason given", "የተሰጠ ምክንያት")}
            </p>
            <p className="mt-1.5 text-sm">{profile.ban_reason}</p>
            {profile.banned_at && (
              <p className="mt-3 text-xs text-muted-foreground">
                {t("Suspended on", "የታገደበት ቀን")} {formatDateTime(profile.banned_at)}
              </p>
            )}
          </div>
        )}

        <p className="mt-6 text-sm text-muted-foreground">
          {t(
            "If you think this is a mistake, contact support and an admin will review it.",
            "ስህተት ነው ብለው ካሰቡ ድጋፍን ያነጋግሩ፤ አስተዳዳሪ ይገመግመዋል።",
          )}
        </p>

        <div className="mt-6 flex flex-wrap justify-center gap-3">
          <Button asChild>
            <Link href="/support">{t("Contact support", "ድጋፍን ያነጋግሩ")}</Link>
          </Button>
          <LogoutButton variant="outline" />
        </div>
      </Card>
    </div>
  );
}
