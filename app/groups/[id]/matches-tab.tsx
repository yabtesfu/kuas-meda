"use client";

import Link from "next/link";
import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { CalendarClock, Loader2, Star, Trophy } from "lucide-react";
import { ratePlayer } from "@/app/groups/actions";
import { useLanguage } from "@/lib/i18n";
import { cn, initials } from "@/lib/utils";
import type { CallupInfo } from "@/components/player/group-chat";
import type { GroupPage } from "@/lib/data/groups";
import type { GroupMatch, Profile, Rating } from "@/types/database";

const SCORES = [
  ["attendance_score", "On time", "በሰዓቱ"],
  ["behavior_score", "Behaviour", "ባህሪ"],
  ["teamwork_score", "Teamwork", "የቡድን ስራ"],
  ["payment_score", "Paid their share", "ድርሻቸውን ከፍለዋል"],
] as const;

/** Upcoming matches with the call up, and played ones with reviews of the teammates who were In. */
export function MatchesTab({
  page,
  viewer,
  myRatings,
  callups,
}: {
  page: GroupPage;
  viewer: Profile;
  myRatings: Rating[];
  callups: Record<string, CallupInfo>;
}) {
  const { lang, t } = useLanguage();
  const people = new Map(page.members.map((m) => [m.player_id, m.player]));
  const day = (iso: string) =>
    new Date(`${iso}T12:00:00Z`).toLocaleDateString(lang === "am" ? "am-ET" : "en-US", {
      weekday: "short",
      month: "short",
      day: "numeric",
      timeZone: "UTC",
    });
  const label = (m: GroupMatch) =>
    m.slot ? `${day(m.slot.date)} · ${m.slot.start_time.slice(0, 5)} ${t("to", "እስከ")} ${m.slot.end_time.slice(0, 5)}` : "";

  return (
    <div className="grid gap-5">
      <section className="pk-card">
        <div className="pk-card__head">
          <span className="pk-card__icon">
            <CalendarClock className="h-3.5 w-3.5" />
          </span>
          <h2 className="pk-card__title">{t("Booked", "የተያዙ")}</h2>
        </div>
        {page.upcoming.length === 0 ? (
          <p className="pk-help !mt-0">{t("No match booked yet.", "ገና ጨዋታ አልተያዘም።")}</p>
        ) : (
          <div className="pk-gp__matches">
            {page.upcoming.map((m) => {
              const c = callups[m.id];
              return (
                <div key={m.id} className="pk-gp__match">
                  <span className="min-w-0 flex-1">
                    <b>{label(m)}</b>
                    <small>
                      <Link href={`/fields/${m.field?.id ?? page.group.field_id}`} className="pk-playerlink">
                        {m.field?.name ?? page.group.field?.name}
                      </Link>
                      {c && ` · ${t(`${c.inCount} in, ${c.outCount} out`, `${c.inCount} ይመጣሉ፣ ${c.outCount} አይመጡም`)}`}
                    </small>
                  </span>
                  {c?.mine && (
                    <span className={cn("pk-badge", c.mine === "in" ? "pk-badge--success" : "pk-badge--muted")}>
                      {c.mine === "in" ? t("You're in", "ይመጣሉ") : t("You're out", "አይመጡም")}
                    </span>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </section>

      <section className="pk-card">
        <div className="pk-card__head">
          <span className="pk-card__icon">
            <Trophy className="h-3.5 w-3.5" />
          </span>
          <h2 className="pk-card__title">{t("Played", "የተደረጉ")}</h2>
        </div>
        {page.played.length === 0 ? (
          <p className="pk-help !mt-0">{t("Played matches show here, with your teammates to review.", "የተደረጉ ጨዋታዎች እዚህ ይታያሉ፣ የሚገመግሟቸው የቡድን አጋሮችዎ ጋር።")}</p>
        ) : (
          <div className="pk-gp__matches">
            {page.played.map((m) => {
              const ins = (m.responses ?? []).filter((r) => r.response === "in").map((r) => r.player_id);
              const wasIn = ins.includes(viewer.id);
              const teammates = ins.filter((id) => id !== viewer.id);
              return (
                <div key={m.id} className="pk-gp__match pk-gp__match--played">
                  <span className="min-w-0 flex-1">
                    <b>{label(m)}</b>
                    <small>
                      {m.field?.name ?? page.group.field?.name} · {t(`${ins.length} played`, `${ins.length} ተጫውተዋል`)}
                    </small>
                  </span>
                  {wasIn && teammates.length > 0 && (
                    <div className="pk-gp__rate w-full">
                      {teammates.map((id) => (
                        <RateRow
                          key={id}
                          groupId={page.group.id}
                          matchId={m.id}
                          player={people.get(id)}
                          playerId={id}
                          done={myRatings.some((r) => r.match_id === m.id && r.rated_player_id === id)}
                        />
                      ))}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </section>
    </div>
  );
}

function RateRow({
  groupId,
  matchId,
  playerId,
  player,
  done,
}: {
  groupId: string;
  matchId: string;
  playerId: string;
  player?: Profile;
  done: boolean;
}) {
  const { t } = useLanguage();
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [scores, setScores] = useState<Record<string, number>>({});
  const [saved, setSaved] = useState(done);
  const [error, setError] = useState<string | null>(null);
  const [pending, start] = useTransition();
  const name = player?.full_name ?? t("Teammate", "የቡድን አጋር");
  const complete = SCORES.every(([key]) => scores[key]);

  const save = () =>
    start(async () => {
      const fd = new FormData();
      fd.set("group_id", groupId);
      fd.set("match_id", matchId);
      fd.set("rated_player_id", playerId);
      for (const [key] of SCORES) fd.set(key, String(scores[key]));
      const res = await ratePlayer({ ok: false }, fd);
      if (res.ok) {
        setSaved(true);
        setOpen(false);
        router.refresh();
      } else setError(res.error ?? t("Could not save.", "ማስቀመጥ አልተቻለም።"));
    });

  return (
    <div className="pk-gp__raterow">
      <div className="pk-gp__row">
        <span className="pk-friend__avatar">{player?.avatar_url ? <img src={player.avatar_url} alt="" /> : initials(name)}</span>
        <span className="min-w-0 flex-1 truncate font-semibold">{name}</span>
        {saved ? (
          <span className="pk-badge pk-badge--success">{t("Reviewed", "ተገምግመዋል")}</span>
        ) : (
          <button type="button" className="pk-btn pk-btn--sm pk-btn--secondary" aria-expanded={open} onClick={() => setOpen((v) => !v)}>
            <Star className="h-3.5 w-3.5" />
            {t("Rate", "ይገምግሙ")}
          </button>
        )}
      </div>
      {open && !saved && (
        <div className="pk-gp__panel grid gap-2">
          {SCORES.map(([key, en, am]) => (
            <div key={key} className="pk-gp__scorerow">
              <span>{t(en, am)}</span>
              <span className="inline-flex gap-1" role="radiogroup" aria-label={t(en, am)}>
                {[1, 2, 3, 4, 5].map((n) => (
                  <button
                    key={n}
                    type="button"
                    role="radio"
                    aria-checked={scores[key] === n}
                    className={cn("pk-gp__dot", (scores[key] ?? 0) >= n && "is-on")}
                    onClick={() => setScores((s) => ({ ...s, [key]: n }))}
                  >
                    {n}
                  </button>
                ))}
              </span>
            </div>
          ))}
          <div>
            <button type="button" className="pk-btn pk-btn--sm pk-btn--primary" disabled={!complete || pending} onClick={save}>
              {pending && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
              {t("Save review", "ግምገማውን ያስቀምጡ")}
            </button>
          </div>
          {error && <p className="pk-fd__error" role="alert">{error}</p>}
        </div>
      )}
    </div>
  );
}
