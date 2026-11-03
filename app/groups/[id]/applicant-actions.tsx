"use client";

import { useTransition } from "react";
import { Check, X, Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useT } from "@/lib/i18n";
import { respondToApplication } from "@/app/groups/actions";

/**
 * Organizer only accept / reject controls for a pending application.
 * `embedded` renders the console's pills instead of the marketing buttons.
 */
export function ApplicantActions({
  groupId,
  applicationId,
  embedded = false,
}: {
  groupId: string;
  applicationId: string;
  embedded?: boolean;
}) {
  const t = useT();
  const [pending, startTransition] = useTransition();

  const accept = () =>
    startTransition(async () => {
      await respondToApplication(groupId, applicationId, true);
    });
  const reject = () =>
    startTransition(async () => {
      await respondToApplication(groupId, applicationId, false);
    });

  if (embedded) {
    return (
      <div className="flex items-center gap-2">
        <button
          type="button"
          className="pk-btn pk-btn--primary pk-btn--sm"
          disabled={pending}
          onClick={accept}
        >
          {pending ? (
            <Loader2 className="h-3.5 w-3.5 animate-spin" />
          ) : (
            <Check className="h-3.5 w-3.5" />
          )}
          {t("Accept", "ተቀበል")}
        </button>
        <button
          type="button"
          className="pk-btn pk-btn--secondary pk-btn--sm"
          disabled={pending}
          onClick={reject}
        >
          <X className="h-3.5 w-3.5" />
          {t("Reject", "ውድቅ")}
        </button>
      </div>
    );
  }

  return (
    <div className="flex items-center gap-2">
      <Button size="sm" disabled={pending} onClick={accept}>
        {pending ? <Loader2 className="h-4 w-4 animate-spin" /> : <Check className="h-4 w-4" />}{" "}
        {t("Accept", "ተቀበል")}
      </Button>
      <Button size="sm" variant="outline" disabled={pending} onClick={reject}>
        <X className="h-4 w-4" /> {t("Reject", "ውድቅ")}
      </Button>
    </div>
  );
}
