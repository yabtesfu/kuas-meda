"use client";

import Link from "next/link";
import { Clock, ShieldX, Pause } from "lucide-react";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { useT } from "@/lib/i18n";
import type { OperatorStatus } from "@/types/database";

/**
 * What a field operator sees before an admin has approved them (or after being
 * rejected/suspended). They keep their login; the field controls stay locked.
 */
export default function OperatorPendingNotice({
  status,
}: {
  status: OperatorStatus;
}) {
  const t = useT();

  const copy =
    status === "rejected"
      ? {
          icon: ShieldX,
          tone: "text-red-600 dark:text-red-400 bg-red-100 dark:bg-red-500/15",
          title: t("Your operator account wasn't approved", "የአንቀሳቃሽ መለያዎ አልጸደቀም"),
          body: t(
            "An admin reviewed this account and did not approve it. If you think that's a mistake, get in touch and we'll take another look.",
            "አስተዳዳሪ ይህን መለያ ገምግሞ አላጸደቀውም። ስህተት ነው ብለው ካሰቡ ያነጋግሩን፣ እንደገና እንመለከተዋለን።",
          ),
        }
      : status === "suspended"
        ? {
            icon: Pause,
            tone: "text-red-600 dark:text-red-400 bg-red-100 dark:bg-red-500/15",
            title: t("Your operator account is suspended", "የአንቀሳቃሽ መለያዎ ታግዷል"),
            body: t(
              "An admin has paused your access to the field controls while something is reviewed. Your fields stay as they are until this is resolved.",
              "አንድ ጉዳይ እየተገመገመ ባለበት አስተዳዳሪ የሜዳ መቆጣጠሪያ መዳረሻዎን አቁሟል። እስኪፈታ ድረስ ሜዳዎችዎ እንዳሉ ይቆያሉ።",
            ),
          }
        : {
            icon: Clock,
            tone: "text-amber-600 dark:text-amber-400 bg-amber-100 dark:bg-amber-500/15",
            title: t("Waiting for admin approval", "የአስተዳዳሪ ማጽደቅ በመጠበቅ ላይ"),
            body: t(
              "Your operator account has been created. An admin needs to approve it and assign your field before you can start managing it.",
              "የአንቀሳቃሽ መለያዎ ተፈጥሯል። ማስተዳደር ከመጀመርዎ በፊት አስተዳዳሪ ሊያጸድቀውና ሜዳዎን ሊመድብልዎ ይገባል።",
            ),
          };

  const Icon = copy.icon;

  return (
    <div className="mx-auto flex max-w-lg flex-col justify-center py-16 sm:py-20">
      <Card className="p-8 text-center">
        <span className={`mx-auto grid h-14 w-14 place-items-center rounded-full ${copy.tone}`}>
          <Icon className="h-7 w-7" />
        </span>
        <h1 className="mt-5 text-2xl font-extrabold tracking-tight">{copy.title}</h1>
        <p className="mt-2 text-sm text-muted-foreground">{copy.body}</p>
        <div className="mt-6 flex flex-wrap justify-center gap-3">
          <Button asChild>
            <Link href="/dashboard/operator/support">{t("Contact support", "ድጋፍን ያነጋግሩ")}</Link>
          </Button>
          <Button asChild variant="outline">
            <Link href="/profile">{t("My profile", "የእኔ መገለጫ")}</Link>
          </Button>
        </div>
      </Card>
    </div>
  );
}
