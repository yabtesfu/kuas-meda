"use client";

// ---------------------------------------------------------------------------
// The player's applications, shown as a tab inside Matches.
// ---------------------------------------------------------------------------

import Link from "next/link";
import { useState, useTransition } from "react";
import {
  CalendarClock,
  ClipboardList,
  Loader2,
  MapPin,
  Users,
} from "lucide-react";
import { formatDate, formatTimeRange } from "@/lib/utils";
import { useT } from "@/lib/i18n";
import type { ApplicationStatus, ApplicationWithRelations } from "@/types/database";
import { withdrawApplication } from "@/app/groups/actions";
import { MessageButton } from "@/components/player/chat-buttons";

/** Every application the player sent, newest first; shown inside Matches. */
export function ApplicationsSection({ applications }: { applications: ApplicationWithRelations[] }) {
  const t = useT();
  const [pending, startTransition] = useTransition();
  const [withdrawing, setWithdrawing] = useState<string | null>(null);

  const total = applications.length;
  const badge: Record<ApplicationStatus, { cls: string; label: string }> = {
    accepted: { cls: "pk-badge pk-badge--success", label: t("Accepted") },
    rejected: { cls: "pk-badge pk-badge--danger", label: t("Not accepted") },
    pending: { cls: "pk-badge pk-badge--warning", label: t("Waiting") },
    expired: { cls: "pk-badge pk-badge--muted", label: t("Expired") },
    withdrawn: { cls: "pk-badge pk-badge--muted", label: t("Withdrawn") },
  };

  const withdraw = (id: string) => {
    setWithdrawing(id);
    startTransition(async () => {
      try {
        await withdrawApplication(id);
      } finally {
        setWithdrawing(null);
      }
    });
  };

  return (
    <section className="pk-card">
        <div className="pk-card__head pk-card__head--between">
          <div>
            <span className="pk-card__icon">
              <ClipboardList className="h-3.5 w-3.5" />
            </span>
            <div>
              <h2 className="pk-card__title">{t("Every application")}</h2>
              <p className="pk-card__desc">
                {t(
                  "Newest first. Withdraw one any time before an organizer answers.",
                )}
              </p>
            </div>
          </div>
          <span className="pk-card__meta">{total}</span>
        </div>

        {total === 0 ? (
          <div className="pk-empty">
            <p className="pk-empty__title">{t("No applications yet")}</p>
            <p className="pk-empty__sub">
              {t(
                "Apply to an open group and it will show up here while you wait.",
              )}
            </p>
            <Link href="/groups" className="pk-btn pk-btn--primary pk-btn--sm">
              {t("Find a group")}
            </Link>
          </div>
        ) : (
          applications.map((a) => (
            <div key={a.id} className="pk-appl">
              <div className="min-w-0">
                <div className="flex flex-wrap items-center gap-2">
                  <Link href={`/groups/${a.group_id}`} className="pk-appl__title">
                    {a.group?.title}
                  </Link>
                  <span className={badge[a.status].cls}>{badge[a.status].label}</span>
                </div>
                <div className="pk-appl__meta">
                  <span>
                    <MapPin className="h-3.5 w-3.5 shrink-0" />
                    {a.group?.field?.name} · {a.group?.field?.sub_city}
                  </span>
                  <span>
                    <CalendarClock className="h-3.5 w-3.5 shrink-0" />
                    {a.group?.slot
                      ? `${formatDate(a.group.slot.date)} · ${formatTimeRange(a.group.slot.start_time, a.group.slot.end_time)}`
                      : t("No match booked yet")}
                  </span>
                </div>
                {a.message && (
                  <p className="pk-appl__note">
                    “{a.message}”
                  </p>
                )}
              </div>

              <div className="flex shrink-0 flex-wrap items-center justify-end gap-2">
                {(a.status === "pending" || a.status === "accepted") && a.group && (
                  <MessageButton otherId={a.group.created_by} label={t("Message organizer")} />
                )}
                {a.status === "pending" && (
                  <button
                    type="button"
                    className="pk-btn pk-btn--secondary pk-btn--sm"
                    disabled={pending}
                    onClick={() => withdraw(a.id)}
                  >
                    {withdrawing === a.id && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
                    {t("Withdraw")}
                  </button>
                )}
              </div>
            </div>
          ))
        )}
      </section>
  );
}

/** A counter's strip: this slice of the whole, clamped, empty when there is no whole. */