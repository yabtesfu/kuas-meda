"use client";

// ---------------------------------------------------------------------------
// My applications, on the player console chrome. Same reading order as the
// overview: Anton headline, counters, then the list itself and the credit line.
// Rows carry their own token utilities: globals.css knows .pk-appl only as the
// scroll reveal hook.
// ---------------------------------------------------------------------------

import Link from "next/link";
import { useState, useTransition } from "react";
import {
  CalendarClock,
  CheckCheck,
  ClipboardList,
  Hourglass,
  Loader2,
  MapPin,
  Users,
  XCircle,
} from "lucide-react";
import {
  PlayerShell,
  PlayerPageHead,
  PlayerFootNote,
} from "@/components/player/player-shell";
import { formatDate, formatTimeRange } from "@/lib/utils";
import { useT } from "@/lib/i18n";
import type { PlayerStats } from "@/lib/data/player";
import type {
  ApplicationStatus,
  ApplicationWithRelations,
  Profile,
} from "@/types/database";
import { withdrawApplication } from "@/app/groups/actions";

export function ApplicationsList({
  profile,
  stats,
  applications,
}: {
  profile: Profile;
  stats: PlayerStats;
  applications: ApplicationWithRelations[];
}) {
  const t = useT();
  const [pending, startTransition] = useTransition();
  const [withdrawing, setWithdrawing] = useState<string | null>(null);

  const total = applications.length;
  const count = (status: ApplicationStatus) =>
    applications.filter((a) => a.status === status).length;

  const badge: Record<ApplicationStatus, { cls: string; label: string }> = {
    accepted: { cls: "pk-badge pk-badge--success", label: t("Accepted", "ተቀባይነት አግኝቷል") },
    rejected: { cls: "pk-badge pk-badge--danger", label: t("Not accepted", "ተቀባይነት አላገኘም") },
    pending: { cls: "pk-badge pk-badge--warning", label: t("Waiting", "በመጠባበቅ ላይ") },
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
    <PlayerShell
      profile={profile}
      duesOwed={stats.duesOwed}
      notifCount={stats.notifCount}
      title="My applications"
      titleAm="ማመልከቻዎቼ"
    >
      <PlayerPageHead
        title={t("My applications", "ማመልከቻዎቼ")}
        actions={
          <Link href="/groups" className="pk-ghostbtn">
            <Users className="h-3.5 w-3.5" />
            {t("Find a group", "ቡድን ያግኙ")}
          </Link>
        }
      />

      <div className="pk-tiles">
        <div className="pk-tile pk-tile--pitch">
          <span className="pk-tile__icon">
            <Hourglass className="h-[18px] w-[18px]" />
          </span>
          <p className="pk-tile__value">{count("pending")}</p>
          <p className="pk-tile__label">{t("Waiting on an organizer", "አዘጋጅ በመጠባበቅ ላይ")}</p>
          {/* Strip: the slice of every application still unanswered. */}
          <div className="pk-tile__strip">
            <div style={{ width: `${share(count("pending"), total)}%` }} />
          </div>
        </div>
        <div className="pk-tile pk-tile--teal">
          <span className="pk-tile__icon">
            <CheckCheck className="h-[18px] w-[18px]" />
          </span>
          <p className="pk-tile__value">{count("accepted")}</p>
          <p className="pk-tile__label">{t("Accepted", "ተቀባይነት አግኝቷል")}</p>
          {/* Strip: the slice of every application that earned a seat. */}
          <div className="pk-tile__strip">
            <div style={{ width: `${share(count("accepted"), total)}%` }} />
          </div>
        </div>
        <div className="pk-tile pk-tile--navy">
          <span className="pk-tile__icon">
            <XCircle className="h-[18px] w-[18px]" />
          </span>
          <p className="pk-tile__value">{count("rejected")}</p>
          <p className="pk-tile__label">{t("Not accepted", "ተቀባይነት አላገኘም")}</p>
          {/* Strip: the slice of every application that was turned down. */}
          <div className="pk-tile__strip">
            <div style={{ width: `${share(count("rejected"), total)}%` }} />
          </div>
        </div>
        <div className="pk-tile pk-tile--mint">
          <span className="pk-tile__icon">
            <Users className="h-[18px] w-[18px]" />
          </span>
          <p className="pk-tile__value">{stats.groupsJoined}</p>
          <p className="pk-tile__label">{t("Groups you are in", "ያሉበት ቡድኖች")}</p>
          {/* Strip: seats already theirs against the seats they are still waiting on. */}
          <div className="pk-tile__strip">
            <div
              style={{
                width: `${share(stats.groupsJoined, stats.groupsJoined + count("pending"))}%`,
              }}
            />
          </div>
        </div>
      </div>

      <section className="pk-card">
        <div className="pk-card__head pk-card__head--between">
          <div>
            <span className="pk-card__icon">
              <ClipboardList className="h-3.5 w-3.5" />
            </span>
            <div>
              <h2 className="pk-card__title">{t("Every application", "ሁሉም ማመልከቻዎች")}</h2>
              <p className="pk-card__desc">
                {t(
                  "Newest first. Withdraw one any time before an organizer answers.",
                  "አዲሱ መጀመሪያ። አዘጋጅ ከመመለሱ በፊት በማንኛውም ጊዜ ማንሳት ይችላሉ።",
                )}
              </p>
            </div>
          </div>
          <span className="pk-card__meta">{total}</span>
        </div>

        {total === 0 ? (
          <div className="pk-empty">
            <p className="pk-empty__title">{t("No applications yet", "ገና ማመልከቻ የለም")}</p>
            <p className="pk-empty__sub">
              {t(
                "Apply to an open group and it will show up here while you wait.",
                "ክፍት ቡድን ላይ ያመልክቱ፤ በሚጠብቁበት ጊዜ እዚህ ይታያል።",
              )}
            </p>
            <Link href="/groups" className="pk-btn pk-btn--primary pk-btn--sm">
              {t("Find a group", "ቡድን ያግኙ")}
            </Link>
          </div>
        ) : (
          applications.map((a) => (
            <div
              key={a.id}
              className="pk-appl flex items-start justify-between gap-4 border-b border-[var(--pk-line)] py-3.5 last:border-b-0 last:pb-0"
            >
              <div className="min-w-0">
                <div className="flex flex-wrap items-center gap-2">
                  <Link
                    href={`/groups/${a.group_id}`}
                    className="text-[0.95rem] font-bold text-[var(--pk-ink-2)] no-underline transition-colors hover:text-[var(--pk-green)]"
                  >
                    {a.group?.title}
                  </Link>
                  <span className={badge[a.status].cls}>{badge[a.status].label}</span>
                </div>
                <div className="mt-1 flex flex-wrap items-center gap-x-4 gap-y-1 text-[0.8rem] text-[var(--pk-muted)]">
                  <span className="inline-flex items-center gap-1.5">
                    <MapPin className="h-3.5 w-3.5 shrink-0" />
                    {a.group?.field?.name} · {a.group?.field?.sub_city}
                  </span>
                  {a.group?.slot && (
                    <span className="inline-flex items-center gap-1.5">
                      <CalendarClock className="h-3.5 w-3.5 shrink-0" />
                      {formatDate(a.group.slot.date)} ·{" "}
                      {formatTimeRange(a.group.slot.start_time, a.group.slot.end_time)}
                    </span>
                  )}
                </div>
                {a.message && (
                  <p className="mt-2 border-l-2 border-[var(--pk-line-2)] pl-3 text-[0.82rem] italic leading-relaxed text-[var(--pk-faint)]">
                    “{a.message}”
                  </p>
                )}
              </div>

              {a.status === "pending" && (
                <button
                  type="button"
                  className="pk-btn pk-btn--secondary pk-btn--sm shrink-0"
                  disabled={pending}
                  onClick={() => withdraw(a.id)}
                >
                  {withdrawing === a.id && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
                  {t("Withdraw", "አንሳ")}
                </button>
              )}
            </div>
          ))
        )}
      </section>

      <PlayerFootNote />
    </PlayerShell>
  );
}

/** A counter's strip: this slice of the whole, clamped, empty when there is no whole. */
function share(part: number, whole: number) {
  return whole <= 0 ? 0 : Math.max(0, Math.min(100, Math.round((part / whole) * 100)));
}
