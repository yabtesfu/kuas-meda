"use client";

import Link from "next/link";
import { useEffect, useRef, useState, type CSSProperties, type ReactNode } from "react";
import {
  ArrowDownRight,
  ArrowUpRight,
  CalendarCheck,
  CalendarDays,
  ChevronRight,
  Eye,
  Gauge,
  History,
  MapPin,
  Phone,
  ShieldAlert,
  UserPlus,
  Users,
  type LucideIcon,
} from "lucide-react";
import { DisplayTitle } from "@/components/display-title";
import { useSession } from "@/lib/auth";
import { useT } from "@/lib/i18n";
import { cn, formatDateTime, initials } from "@/lib/utils";
import type { AdminOverview, AttentionItem, AttentionKind } from "@/lib/data/admin";
import type { Profile, SkillLevel, UserRole } from "@/types/database";

/** The landing hero's photo set, public/img/hero/layered/, opening on a daylight one. */
const HERO_PHOTOS = ["day-throw", "team1", "white", "couch", "running", "team2", "tegbared"];

const ROLE_LABEL: Record<UserRole, string> = { player: "Player", field_operator: "Operator", admin: "Admin" };

const LEVELS: { level: SkillLevel; label: string; color: string }[] = [
  { level: "beginner", label: "Beginner", color: "#38bdf8" },
  { level: "intermediate", label: "Intermediate", color: "#22c55e" },
  { level: "advanced", label: "Advanced", color: "#f59e0b" },
  { level: "mixed", label: "Mixed", color: "#a78bfa" },
];

const KINDS: { kind: AttentionKind | "all"; label: string }[] = [
  { kind: "all", label: "All" },
  { kind: "dispute", label: "Disputes" },
  { kind: "approve", label: "Operators" },
  { kind: "booking", label: "Bookings" },
  { kind: "new_field", label: "Fields" },
];

const TAG: Record<AttentionKind, string> = {
  dispute: "Dispute",
  approve: "Approve",
  unplaced: "No field",
  booking: "Booked",
  new_field: "New field",
};

const KIND_ICON: Record<AttentionKind, LucideIcon> = {
  dispute: ShieldAlert,
  approve: UserPlus,
  unplaced: Users,
  booking: CalendarCheck,
  new_field: MapPin,
};

/** "+12% than last week", or the raw difference when there is nothing to compare with. */
function change(now: number, before: number) {
  if (before === 0) return { up: now >= 0, text: now === 0 ? "0" : `+${now}` };
  const pct = Math.round(((now - before) / before) * 100);
  return { up: pct >= 0, text: `${pct >= 0 ? "+" : ""}${pct}%` };
}

export default function AdminOverviewClient({
  stats,
  recentUsers,
  today,
  trend,
  bookingDays,
  skills,
  attention,
}: AdminOverview) {
  const t = useT();
  const { user } = useSession();
  const firstName = user?.full_name?.trim().split(/\s+/)[0] || t("admin");

  // The landing's seven photos turn behind the hero; only the shown and the next one load.
  const [photo, setPhoto] = useState(0);
  const heroRef = useRef<HTMLElement>(null);
  useEffect(() => {
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    let seen = true;
    const io = new IntersectionObserver(([e]) => (seen = e.isIntersecting));
    if (heroRef.current) io.observe(heroRef.current);
    const id = window.setInterval(() => {
      if (seen && !document.hidden) setPhoto((p) => (p + 1) % HERO_PHOTOS.length);
    }, 7000);
    return () => {
      window.clearInterval(id);
      io.disconnect();
    };
  }, []);

  const upcoming = today.openSlots + today.bookedSlots;
  const occupancy = upcoming > 0 ? Math.round((today.bookedSlots / upcoming) * 100) : 0;
  const week = bookingDays.slice(-7);
  const weekTop = Math.max(1, ...week.map((d) => d.booked));
  const tiles: { value: string; label: string; icon: LucideIcon; hue: string; delta?: ReturnType<typeof change>; note: string; art: ReactNode }[] = [
    {
      value: String(today.bookings),
      label: t("Today's bookings"),
      icon: CalendarDays,
      hue: "sky",
      delta: change(today.bookings, trend.bookingsYesterday),
      note: t("than yesterday"),
      art: (
        <span className="ov2-tile__orb" aria-hidden>
          <i />
        </span>
      ),
    },
    {
      value: String(trend.usersThisMonth),
      label: t("New users this month"),
      icon: Users,
      hue: "violet",
      delta: change(trend.usersThisMonth, trend.usersLastMonth),
      note: t("than last month"),
      art: (
        <span className="ov2-tile__faces" aria-hidden>
          {recentUsers.slice(0, 3).map((u) => (
            <i key={u.id}>{initials(u.full_name)}</i>
          ))}
        </span>
      ),
    },
    {
      value: String(trend.bookingsThisWeek),
      label: t("Bookings this week"),
      icon: CalendarCheck,
      hue: "green",
      delta: change(trend.bookingsThisWeek, trend.bookingsLastWeek),
      note: t("than last week"),
      art: (
        <span className="ov2-tile__week" aria-hidden>
          {week.map((d) => (
            <i key={d.date} style={{ height: `${Math.max(10, (d.booked / weekTop) * 100)}%` }} />
          ))}
        </span>
      ),
    },
    {
      value: `${occupancy}%`,
      label: t("Slot occupancy"),
      icon: Gauge,
      hue: "amber",
      note: upcoming > 0 ? t(`${today.bookedSlots} of ${upcoming} upcoming slots booked`) : t("No upcoming slots published"),
      art: (
        <svg className="ov2-tile__ring" viewBox="0 0 48 48" aria-hidden>
          <circle cx="24" cy="24" r="19" />
          <circle cx="24" cy="24" r="19" pathLength={100} strokeDasharray={`${occupancy} 100`} />
        </svg>
      ),
    },
  ];

  return (
    <div className="ov2">
      <section ref={heroRef} aria-labelledby="ov2-hello" className="ov2-hero">
        {HERO_PHOTOS.map((name, k) => {
          const near = k === photo || k === (photo + 1) % HERO_PHOTOS.length;
          return (
            <span
              key={name}
              aria-hidden
              className={cn("pk-hm3__photo", k === photo && "is-on")}
              style={
                near
                  ? ({
                      "--photo": `image-set(url(/img/hero/layered/${name}-1280.webp) 1x, url(/img/hero/layered/${name}-1920.webp) 2x)`,
                      "--photo-phone": `url(/img/hero/layered/${name}-phone-1080.webp)`,
                    } as CSSProperties)
                  : undefined
              }
            />
          );
        })}
        <div className="ov2-hero__copy">
          <p className="ov2-hero__hello">{t(`Welcome back, ${firstName}`)}</p>
          <div id="ov2-hello">
            <DisplayTitle as="h1" text={t("What's happening on the pitches today")} className="ov2-hero__title" />
          </div>
        </div>
        <ul className="ov2-tiles">
          {tiles.map((tile) => (
            <li key={tile.label} className={`ov2-tile ov2-tile--${tile.hue}`}>
              <span className="ov2-tile__shape" aria-hidden />
              <div className="ov2-tile__top">
                <span className="ov2-tile__badge" aria-hidden>
                  <tile.icon />
                </span>
                {tile.art}
              </div>
              <p className="ov2-tile__n">{tile.value}</p>
              <p className="ov2-tile__label">{tile.label}</p>
              <p className="ov2-tile__note">
                {tile.delta && (
                  <span className={cn("ov2-tile__delta", tile.delta.up ? "is-up" : "is-down")}>
                    {tile.delta.up ? <ArrowUpRight aria-hidden /> : <ArrowDownRight aria-hidden />}
                    {tile.delta.text}
                  </span>
                )}
                {tile.note}
              </p>
            </li>
          ))}
        </ul>
      </section>

      <div className="ov2-grid">
        <NewUsers users={recentUsers} />
        <Attention items={attention} />
        <BookingsChart days={bookingDays} />
        <LevelsDonut skills={skills} players={stats.players} operators={stats.operators} />
      </div>
    </div>
  );
}

function NewUsers({ users }: { users: Profile[] }) {
  const t = useT();
  const shown = users.slice(0, 8);
  const week = users.filter((u) => Date.now() - Date.parse(u.created_at) < 7 * 86_400_000).length;
  return (
    <section aria-labelledby="ov2-new" className="ov2-card ov2-new">
      <div className="ov2-card__head">
        <h2 id="ov2-new">
          {t("New users")}
          {week > 0 && <span className="ov2-count">{week}</span>}
        </h2>
        <Link href="/dashboard/admin/users" className="ov2-more">
          {t("View all")} <ChevronRight className="h-4 w-4" />
        </Link>
      </div>
      {shown.length === 0 ? (
        <p className="ov2-empty">{t("No one has signed up yet.")}</p>
      ) : (
        <ul className="ov2-people">
          {shown.map((u) => (
            <li key={u.id} className="ov2-person">
              <div className="ov2-person__top">
                {u.avatar_url ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img src={u.avatar_url} alt="" className="ov2-face" />
                ) : (
                  <span aria-hidden className="ov2-face">{initials(u.full_name)}</span>
                )}
                <div className="min-w-0">
                  <p className="ov2-person__name">
                    <span>{u.full_name}</span>
                    <i className={`ov2-tag ov2-tag--${u.role}`}>{t(ROLE_LABEL[u.role])}</i>
                  </p>
                  <p className="ov2-person__when">
                    <CalendarDays className="h-3.5 w-3.5" aria-hidden />
                    {formatDateTime(u.created_at)}
                  </p>
                </div>
              </div>
              <p className="ov2-person__about">{t(about(u))}</p>
              <div className="ov2-person__acts">
                <Link href={`/dashboard/admin/users/${u.id}`} className="pk-btn ov2-act ov2-act--sky">
                  <Eye className="h-4 w-4" /> {t("View")}
                </Link>
                {u.role === "field_operator" ? (
                  <Link href={u.operator_status === "pending" ? "/dashboard/admin/operators" : "/dashboard/admin/fields"} className="pk-btn ov2-act ov2-act--green">
                    <MapPin className="h-4 w-4" /> {u.operator_status === "pending" ? t("Review") : t("Assign field")}
                  </Link>
                ) : u.phone_number ? (
                  <a href={`tel:${u.phone_number}`} className="pk-btn ov2-act ov2-act--green">
                    <Phone className="h-4 w-4" /> {t("Call")}
                  </a>
                ) : null}
              </div>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

function about(u: Profile) {
  if (u.account_status === "banned") return "Banned from Kuas Meda.";
  if (u.role === "admin") return "Admin account with full access.";
  if (u.role === "field_operator") {
    if (u.operator_status === "pending") return "Signed up as a field operator and waits for your approval.";
    return u.operator_sub_city ? `Runs fields in ${u.operator_sub_city}.` : "Approved operator with no sub city yet.";
  }
  const level = LEVELS.find((l) => l.level === u.skill_level)?.label ?? "New";
  return u.preferred_position ? `${level} player who likes to play ${u.preferred_position}.` : `${level} player, no position picked yet.`;
}

function Attention({ items }: { items: AttentionItem[] }) {
  const t = useT();
  const [kind, setKind] = useState<AttentionKind | "all">("all");
  const shown = items.filter(
    (i) => kind === "all" || i.kind === kind || (kind === "approve" && i.kind === "unplaced"),
  );
  const todayIso = new Date().toLocaleDateString("en-CA", { timeZone: "Africa/Addis_Ababa" });
  const when = (iso: string) => {
    const d = new Date(iso);
    return d.toLocaleDateString("en-CA", { timeZone: "Africa/Addis_Ababa" }) === todayIso
      ? d.toLocaleTimeString("en-GB", { timeZone: "Africa/Addis_Ababa", hour: "2-digit", minute: "2-digit", hourCycle: "h23" })
      : d.toLocaleDateString("en-US", { timeZone: "Africa/Addis_Ababa", month: "short", day: "numeric" });
  };
  return (
    <section aria-labelledby="ov2-att" className="ov2-card ov2-att">
      <div className="ov2-card__head">
        <h2 id="ov2-att">{t("Needs your eye")}</h2>
      </div>
      <div className="ov2-kinds" role="group" aria-label={t("Show")}>
        {KINDS.map((k) => (
          <button key={k.kind} type="button" aria-pressed={kind === k.kind} onClick={() => setKind(k.kind)}>
            {t(k.label)}
          </button>
        ))}
      </div>
      {shown.length === 0 ? (
        <p className="ov2-empty">{t("Nothing here right now.")}</p>
      ) : (
        <ol className="ov2-feed">
          {shown.map((item) => {
            const Icon = KIND_ICON[item.kind];
            return (
              <li key={item.id}>
                <time dateTime={item.at}>{when(item.at)}</time>
                <span className="ov2-feed__dot" aria-hidden />
                <Link href={item.href} className="ov2-feed__row">
                  {item.avatar ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img src={item.avatar} alt="" className="ov2-feed__face" />
                  ) : (
                    <span aria-hidden className={`ov2-feed__face ov2-chip ov2-chip--${item.kind}`}>
                      <Icon className="h-4 w-4" />
                    </span>
                  )}
                  <span className="min-w-0 flex-1">
                    <b>{item.title}</b>
                    <small>{t(item.detail)}</small>
                  </span>
                  <i className={`ov2-tag ov2-tag--${item.kind}`}>{t(TAG[item.kind])}</i>
                </Link>
              </li>
            );
          })}
        </ol>
      )}
      <Link href="/dashboard/admin/activity" className="pk-btn ov2-full">
        <History className="h-4 w-4" /> {t("Open the activity log")}
      </Link>
    </section>
  );
}

function BookingsChart({ days }: { days: AdminOverview["bookingDays"] }) {
  const t = useT();
  const max = Math.max(1, ...days.map((d) => d.booked + d.cancelled));
  const booked = days.reduce((s, d) => s + d.booked, 0);
  const label = (ymd: string) =>
    new Intl.DateTimeFormat("en", { timeZone: "UTC", month: "short", day: "numeric" }).format(new Date(`${ymd}T12:00:00Z`));
  return (
    <section aria-labelledby="ov2-book" className="ov2-card ov2-book">
      <div className="ov2-card__head">
        <h2 id="ov2-book">{t("Bookings")}</h2>
        <span className="ov2-more ov2-more--quiet">{t("Last 30 days")}</span>
      </div>
      <ol className="ov2-bars" aria-label={t("Bookings per day")}>
        {days.map((d, i) => {
          const total = d.booked + d.cancelled;
          return (
            <li key={d.date} title={`${label(d.date)}: ${d.booked} ${t("booked")}, ${d.cancelled} ${t("cancelled")}`}>
              <span className="ov2-bars__col" style={{ height: `${Math.max(3, (total / max) * 100)}%` }}>
                {d.cancelled > 0 && <span className="ov2-bars__off" style={{ flexGrow: d.cancelled }} />}
                {d.booked > 0 && <span className="ov2-bars__on" style={{ flexGrow: d.booked }} />}
              </span>
              <span className="sr-only">{`${label(d.date)}: ${d.booked} ${t("booked")}, ${d.cancelled} ${t("cancelled")}`}</span>
              {i % 7 === 0 && <span className="ov2-bars__day" aria-hidden>{label(d.date)}</span>}
            </li>
          );
        })}
      </ol>
      <div className="ov2-book__foot">
        <p>{t(`${booked} booking${booked === 1 ? "" : "s"} in 30 days`)}</p>
        <ul className="ov2-key">
          <li><i className="ov2-key__on" aria-hidden />{t("Booked")}</li>
          <li><i className="ov2-key__off" aria-hidden />{t("Cancelled")}</li>
        </ul>
      </div>
    </section>
  );
}

function LevelsDonut({ skills, players, operators }: { skills: AdminOverview["skills"]; players: number; operators: number }) {
  const t = useT();
  const total = skills.reduce((s, x) => s + x.count, 0);
  const r = 62;
  const c = 2 * Math.PI * r;
  const gap = total > 0 && skills.filter((x) => x.count > 0).length > 1 ? 14 : 0;
  let start = 0;
  const arcs = LEVELS.map((l) => {
    const n = skills.find((x) => x.level === l.level)?.count ?? 0;
    const len = total > 0 ? (n / total) * c : 0;
    const arc = { ...l, n, dash: Math.max(0.1, len - gap), offset: -(start + gap / 2) };
    start += len;
    return arc;
  });
  const people = players + operators;
  return (
    <section aria-labelledby="ov2-lvl" className="ov2-card ov2-lvl">
      <div className="ov2-card__head">
        <h2 id="ov2-lvl">{t("Players by level")}</h2>
        <span className="ov2-more ov2-more--quiet">{t("All time")}</span>
      </div>
      <div className="ov2-lvl__body">
        <div className="ov2-ring">
          <svg viewBox="0 0 160 160" aria-hidden>
            <circle cx="80" cy="80" r={r} className="ov2-ring__track" />
            {arcs.map(
              (a) =>
                a.n > 0 && (
                  <circle
                    key={a.level}
                    cx="80"
                    cy="80"
                    r={r}
                    className="ov2-ring__arc"
                    stroke={a.color}
                    strokeDasharray={`${a.dash.toFixed(2)} ${c.toFixed(2)}`}
                    strokeDashoffset={a.offset.toFixed(2)}
                    transform="rotate(-90 80 80)"
                  />
                ),
            )}
          </svg>
          <p>
            <b>{total}</b>
            <span>{t("Players")}</span>
          </p>
        </div>
        <ul className="ov2-legend">
          {arcs.map((a) => (
            <li key={a.level}>
              <i style={{ background: a.color }} aria-hidden />
              {t(a.label)}
              <b>{a.n}</b>
            </li>
          ))}
        </ul>
      </div>
      <div className="ov2-split">
        <div className="ov2-split__cell ov2-split__cell--sky">
          <Users className="h-6 w-6" aria-hidden />
          <p>
            <b>{people > 0 ? Math.round((players / people) * 100) : 0}%</b>
            <span>{t(`Players (${players})`)}</span>
          </p>
        </div>
        <div className="ov2-split__cell ov2-split__cell--amber">
          <MapPin className="h-6 w-6" aria-hidden />
          <p>
            <b>{people > 0 ? Math.round((operators / people) * 100) : 0}%</b>
            <span>{t(`Operators (${operators})`)}</span>
          </p>
        </div>
      </div>
    </section>
  );
}
