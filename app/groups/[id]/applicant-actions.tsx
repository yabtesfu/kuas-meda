"use client";

import { useTransition } from "react";
import { Check, X, Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useT } from "@/lib/i18n";
import { respondToApplication } from "@/app/groups/actions";

/** Organizer-only accept / reject controls for a pending application. */
export function ApplicantActions({ applicationId }: { applicationId: string }) {
  const t = useT();
  const [pending, startTransition] = useTransition();

  return (
    <div className="flex items-center gap-2">
      <Button
        size="sm"
        disabled={pending}
        onClick={() =>
          startTransition(() => respondToApplication(applicationId, "accepted"))
        }
      >
        {pending ? <Loader2 className="h-4 w-4 animate-spin" /> : <Check className="h-4 w-4" />}{" "}
        {t("Accept", "ተቀበል")}
      </Button>
      <Button
        size="sm"
        variant="outline"
        disabled={pending}
        onClick={() =>
          startTransition(() => respondToApplication(applicationId, "rejected"))
        }
      >
        <X className="h-4 w-4" /> {t("Reject", "ውድቅ")}
      </Button>
    </div>
  );
}
