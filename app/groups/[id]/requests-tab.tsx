"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Check, ClipboardList, Loader2, Mail, X } from "lucide-react";
import { FriendRow } from "@/components/player/friends";
import { cancelInvite, respondToApplication } from "@/app/groups/actions";
import { groupErrorCopy } from "@/lib/groups/errors";
import { useLanguage } from "@/lib/i18n";
import type { GroupPage } from "@/lib/data/groups";
import type { Profile, Rating } from "@/types/database";

/** For the owner and admins: who wants in, and who was invited. */
export function RequestsTab({ page, applicantRatings }: { page: GroupPage; applicantRatings: Rating[] }) {
  const { lang, t } = useLanguage();
  const router = useRouter();
  const [busy, start] = useTransition();
  const [working, setWorking] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const groupId = page.group.id;

  const run = (id: string, fn: () => Promise<{ ok: boolean; error?: string }>) =>
    start(async () => {
      setWorking(id);
      setError(null);
      const res = await fn();
      setWorking(null);
      if (res.ok) router.refresh();
      else setError(groupErrorCopy(res.error, t, lang));
    });

  const summary = (playerId: string) => {
    const rows = applicantRatings.filter((r) => r.rated_player_id === playerId);
    if (rows.length === 0) return t("No reviews yet", "ገና ግምገማ የለም");
    const avg = rows.reduce((n, r) => n + (r.behavior_score + r.teamwork_score + r.attendance_score) / 3, 0) / rows.length;
    return t(`${avg.toFixed(1)} from ${rows.length} reviews`, `${avg.toFixed(1)} ከ${rows.length} ግምገማዎች`);
  };

  return (
    <div className="grid gap-5">
      <section className="pk-card">
        <div className="pk-card__head">
          <span className="pk-card__icon">
            <ClipboardList className="h-3.5 w-3.5" />
          </span>
          <h2 className="pk-card__title">{t("Applications", "ማመልከቻዎች")}</h2>
        </div>
        {page.applications.length === 0 ? (
          <p className="pk-help !mt-0">{t("Nobody is waiting. New applications land here.", "ማንም አይጠብቅም። አዲስ ማመልከቻዎች እዚህ ይደርሳሉ።")}</p>
        ) : (
          <div className="pk-friends">
            {page.applications.map((a) => (
              <div key={a.id} className="pk-gp__member">
                <FriendRow player={a.player ?? ({ id: a.player_id, full_name: t("Player", "ተጫዋች"), username: null, avatar_url: null, reliability_score: 0 } as unknown as Profile)}>
                  <button type="button" className="pk-btn pk-btn--sm pk-btn--primary" disabled={busy} onClick={() => run(a.id, () => respondToApplication(groupId, a.id, true))}>
                    {working === a.id ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Check className="h-3.5 w-3.5" />}
                    {t("Accept", "ተቀበል")}
                  </button>
                  <button type="button" className="pk-btn pk-btn--sm pk-btn--secondary" disabled={busy} aria-label={t("Reject", "ውድቅ")} onClick={() => run(a.id, () => respondToApplication(groupId, a.id, false))}>
                    <X className="h-3.5 w-3.5" />
                  </button>
                </FriendRow>
                <p className="pk-gp__note">
                  {summary(a.player_id)}
                  {a.message ? ` · “${a.message}”` : ""}
                </p>
              </div>
            ))}
          </div>
        )}
      </section>

      <section className="pk-card">
        <div className="pk-card__head">
          <span className="pk-card__icon">
            <Mail className="h-3.5 w-3.5" />
          </span>
          <h2 className="pk-card__title">{t("Invites sent", "የተላኩ ግብዣዎች")}</h2>
        </div>
        {page.invites.length === 0 ? (
          <p className="pk-help !mt-0">{t("Invite friends from the Overview tab.", "ከአጠቃላይ ገጹ ጓደኞችን ይጋብዙ።")}</p>
        ) : (
          <div className="pk-friends">
            {page.invites.map((i) => (
              <FriendRow key={i.id} player={i.player ?? ({ id: i.player_id, full_name: t("Player", "ተጫዋች"), username: null, avatar_url: null, reliability_score: 0 } as unknown as Profile)}>
                <button type="button" className="pk-btn pk-btn--sm pk-btn--secondary" disabled={busy} onClick={() => run(i.id, () => cancelInvite(groupId, i.id))}>
                  {working === i.id && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
                  {t("Cancel invite", "ግብዣውን ይሰርዙ")}
                </button>
              </FriendRow>
            ))}
          </div>
        )}
        {error && <p className="pk-fd__error" role="alert">{error}</p>}
      </section>
    </div>
  );
}
