"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { Check, ChevronRight, ChevronsUpDown, Search } from "lucide-react";
import { DisplayTitle } from "@/components/display-title";
import { RoleBadge, AccountStatusBadge } from "@/components/status-badges";
import { useT } from "@/lib/i18n";
import { cn, formatBirr, formatDate, formatDateTime, initials } from "@/lib/utils";
import type { AdminOverview, BoardField, BoardState } from "@/lib/data/admin";

const STATES: { state: BoardState; label: string }[] = [
  { state: "available", label: "Available" },
  { state: "occupied", label: "Occupied" },
  { state: "maintenance", label: "Maintenance" },
  { state: "inactive", label: "Inactive" },
];

type Filter = "all" | "unassigned" | "down";
type SortKey = "name" | "sub_city" | "price";

const PAGE_SIZE = 12;
const fieldHref = (id: string) => `/dashboard/admin/fields?field=${id}`;

export default function AdminOverviewClient({
  stats,
  recentUsers,
  board,
  today,
  failed,
}: AdminOverview) {
  const t = useT();
  const [query, setQuery] = useState("");
  const [filter, setFilter] = useState<Filter>("all");
  const [sort, setSort] = useState<{ key: SortKey; desc: boolean }>({ key: "sub_city", desc: false });
  const [page, setPage] = useState(0);
  const searchRef = useRef<HTMLInputElement>(null);

  // "/" jumps to the field search from anywhere on the page.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== "/" || e.metaKey || e.ctrlKey || e.altKey) return;
      const target = e.target as HTMLElement | null;
      if (target && /^(INPUT|TEXTAREA|SELECT)$/.test(target.tagName)) return;
      e.preventDefault();
      searchRef.current?.focus();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  const count = (state: BoardState) => board.filter((f) => f.state === state).length;
  const operational = count("available") + count("occupied");
  const subCities = new Set(board.map((f) => f.sub_city)).size;
  const upcoming = today.openSlots + today.bookedSlots;
  const occupancy = upcoming > 0 ? Math.round((today.bookedSlots / upcoming) * 100) : 0;

  const unassigned = board.filter((f) => !f.operator);
  const down = board.filter((f) => f.state === "maintenance" || f.state === "inactive");
  const bySubCity = new Map<string, number>();
  for (const f of unassigned) bySubCity.set(f.sub_city, (bySubCity.get(f.sub_city) ?? 0) + 1);
  const unassignedWhere = [...bySubCity.entries()]
    .sort((a, b) => b[1] - a[1])
    .map(([name, n]) => `${name} ${n}`)
    .join(", ");

  const q = query.trim().toLowerCase();
  const rows = (filter === "unassigned" ? unassigned : filter === "down" ? down : board)
    .filter(
      (f) =>
        !q ||
        f.name.toLowerCase().includes(q) ||
        f.sub_city.toLowerCase().includes(q) ||
        f.location_name.toLowerCase().includes(q) ||
        (f.operator ?? "").toLowerCase().includes(q),
    )
    .sort((a, b) => {
      const diff =
        sort.key === "price"
          ? a.price_per_hour - b.price_per_hour
          : sort.key === "name"
            ? a.name.localeCompare(b.name)
            : a.sub_city.localeCompare(b.sub_city) || a.name.localeCompare(b.name);
      return sort.desc ? -diff : diff;
    });
  const pages = Math.max(1, Math.ceil(rows.length / PAGE_SIZE));
  const current = Math.min(page, pages - 1);
  const shown = rows.slice(current * PAGE_SIZE, (current + 1) * PAGE_SIZE);

  const sortBy = (key: SortKey) => {
    setSort((s) => ({ key, desc: s.key === key ? !s.desc : false }));
    setPage(0);
  };
  const ariaSort = (key: SortKey) =>
    sort.key === key ? (sort.desc ? "descending" : "ascending") : undefined;

  const tasks = [
    unassigned.length > 0 && {
      tone: "warn",
      title: t(`${unassigned.length} field${unassigned.length > 1 ? "s have" : " has"} no operator`),
      detail: unassignedWhere,
      cta: t("Assign operators"),
      href: "/dashboard/admin/fields",
    },
    stats.operators === 0 && {
      tone: "warn",
      title: t("No operator logins yet"),
      detail: t("Operators never sign up: you create their login."),
      cta: t("Create operator"),
      href: "/dashboard/admin/operators",
    },
    stats.pendingOperators > 0 && {
      tone: "warn",
      title: t(`${stats.pendingOperators} operator${stats.pendingOperators > 1 ? "s are" : " is"} waiting for approval`),
      detail: t("Approve them before they can run a field."),
      cta: t("Review"),
      href: "/dashboard/admin/operators",
    },
    stats.pendingReports > 0 && {
      tone: "bad",
      title: t(`${stats.pendingReports} dispute${stats.pendingReports > 1 ? "s need" : " needs"} a ruling`),
      detail: t("Reports from players and escalations from field operators."),
      cta: t("Investigate"),
      href: "/dashboard/admin/reports",
    },
  ].filter(Boolean) as { tone: "warn" | "bad"; title: string; detail: string; cta: string; href: string }[];

  return (
    <div className="flex flex-col gap-10 pb-6">
      <header className="ax-head">
        <div className="min-w-0">
          <DisplayTitle as="h1" text={t("Overview")} className="ax-title" />
          <p className="ax-lead">
            {tasks.length > 0
              ? t(`Selam, admin. ${tasks.length} thing${tasks.length > 1 ? "s are" : " is"} waiting on your ruling.`)
              : t("Selam, admin. Nothing is waiting on you.")}
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Link href="/dashboard/admin/fields?new=1" className="pk-btn pk-btn--secondary">
            {t("Register field")}
          </Link>
          <Link href="/dashboard/admin/operators?new=1" className="pk-btn pk-btn--primary">
            {t("Create operator")} <span aria-hidden>→</span>
          </Link>
        </div>
      </header>

      <section aria-labelledby="ov-ops" className="ov-panel">
        <div className="ov-panel__main">
          <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
            <h2 id="ov-ops" className="ax-h2">{t("City wide operations")}</h2>
            <p className="text-[0.875rem] text-[var(--pk-faint)]">
              {[
                formatDate(today.date),
                today.time ? t(`updated ${today.time}`) : "",
                subCities > 0 ? t(`${subCities} sub cit${subCities > 1 ? "ies" : "y"}`) : "",
              ]
                .filter(Boolean)
                .join(" · ")}
            </p>
          </div>
          <div>
            <p className="ov-count">
              {operational}
              <span>/ {board.length}</span>
            </p>
            <p className="mt-2 text-[1rem] text-[var(--pk-muted)]">
              {t("registered fields are operational right now")}
            </p>
          </div>

          {failed ? (
            <p role="alert" className="text-sm font-semibold text-[var(--pk-danger)]">
              {t("Could not load fields. Refresh the page to try again.")}
            </p>
          ) : board.length === 0 ? (
            <div className="flex flex-wrap items-center gap-4">
              <p className="text-sm text-[var(--pk-muted)]">{t("No fields registered yet.")}</p>
              <Link href="/dashboard/admin/fields?new=1" className="pk-btn pk-btn--secondary">
                {t("Register a field")}
              </Link>
            </div>
          ) : (
            <>
              <ul className="ov-sqgrid" aria-label={t("Registered fields, one square each")}>
                {board.map((f, i) => (
                  <li key={f.id} className={i >= board.length / 2 ? "ov-sq-end" : undefined}>
                    <Link href={fieldHref(f.id)} className={cn("ov-sq", `ov-sq--${f.state}`)}>
                      <span className="sr-only">
                        {`${f.name}, ${f.sub_city}, ${t(label(f.state))}, ${f.operator ? t(`run by ${f.operator}`) : t("no operator")}`}
                      </span>
                    </Link>
                    <span className="ov-tip" aria-hidden>
                      <b>{f.name}</b>
                      <span>{f.location_name ? `${f.sub_city} · ${f.location_name}` : f.sub_city}</span>
                      <span>
                        <i className={`ov-tip__state ov-tip__state--${f.state}`}>{t(label(f.state))}</i>
                        {` · ${f.field_type} · ${formatBirr(f.price_per_hour)}${t("/hr")}`}
                      </span>
                      <span className={f.operator ? undefined : "ov-tip__none"}>
                        {f.operator ? t(`Operator: ${f.operator}`) : t("No operator assigned")}
                      </span>
                    </span>
                  </li>
                ))}
              </ul>
              <ul className="ov-legend" aria-label={t("Legend")}>
                {STATES.map(({ state, label }) => (
                  <li key={state}>
                    <span aria-hidden className={cn("ov-sq ov-sq--key", `ov-sq--${state}`)} />
                    {t(label)}
                    <b className="font-semibold tabular-nums text-[var(--pk-ink)]">{count(state)}</b>
                  </li>
                ))}
              </ul>
            </>
          )}
        </div>

        <dl className="ov-stats ov-panel__side">
          <div className="ov-stat">
            <dt>
              <span>{t("Today's bookings")}</span>
              <small>{t(`${stats.bookings} all time`)}</small>
            </dt>
            <dd>{today.bookings}</dd>
          </div>
          <div className="ov-stat">
            <dt>
              <span>{t("Field occupancy")}</span>
              <small>
                {upcoming > 0
                  ? t(`${today.bookedSlots} of ${upcoming} upcoming slots booked`)
                  : t("No upcoming slots published")}
              </small>
              {upcoming > 0 && (
                <span className="ov-meter" aria-hidden>
                  <span style={{ width: `${occupancy}%` }} />
                </span>
              )}
            </dt>
            <dd>{occupancy}%</dd>
          </div>
          <div className="ov-stat">
            <dt>
              <span>{t("Active players")}</span>
              <small>{t(`of ${stats.players} registered, ${today.newPlayers} new this week`)}</small>
            </dt>
            <dd>{today.activePlayers}</dd>
          </div>
        </dl>
      </section>

      <section aria-labelledby="ov-wait">
        <h2 id="ov-wait" className="ax-h2">{t("Waiting on you")}</h2>
        {tasks.length > 0 ? (
          <ul className="mt-4 border-t border-[var(--pk-line-2)]">
            {tasks.map((task) => (
              <li key={task.title} className="flex flex-wrap items-center gap-x-5 gap-y-2 border-b border-[var(--pk-line)] py-4">
                <span aria-hidden className={cn("ov-dot", task.tone === "bad" ? "ov-dot--bad" : "ov-dot--warn")} />
                <span className="min-w-0 flex-[1_1_18rem]">
                  <span className="block text-[0.95rem] font-semibold text-[var(--pk-ink)]">{task.title}</span>
                  <span className="block text-[0.82rem] text-[var(--pk-muted)]">{task.detail}</span>
                </span>
                <Link href={task.href} className="pk-btn pk-btn--secondary ov-task-cta">
                  {task.cta} <span aria-hidden>→</span>
                </Link>
              </li>
            ))}
          </ul>
        ) : (
          <p className="mt-4 flex items-center gap-2 border-y border-[var(--pk-line)] py-4 text-sm text-[var(--pk-muted)]">
            <Check aria-hidden className="h-4 w-4 text-[var(--pk-ok-ink)]" />
            {t("Nothing is waiting on you.")}
          </p>
        )}
      </section>

      {board.length > 0 && (
        <section aria-labelledby="ov-board">
          <div className="flex flex-wrap items-end justify-between gap-4">
            <h2 id="ov-board" className="ax-h2">{t("Field board")}</h2>
            <Link href="/dashboard/admin/fields" className="ov-link">
              {t("All fields")} <span aria-hidden>→</span>
            </Link>
          </div>

          <div className="mt-5 flex flex-wrap items-center gap-3">
            <div className="relative min-w-[14rem] flex-[1_1_18rem]">
              <Search aria-hidden className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[var(--pk-faint)]" />
              <input
                ref={searchRef}
                type="search"
                value={query}
                onChange={(e) => {
                  setQuery(e.target.value);
                  setPage(0);
                }}
                placeholder={t("Search fields")}
                aria-label={t("Search the field board")}
                className="pk-input ov-search"
              />
              <kbd aria-hidden className="ov-kbd">/</kbd>
            </div>
            <div className="ov-filters" role="group" aria-label={t("Show")}>
              {(
                [
                  ["all", t("All"), board.length],
                  ["unassigned", t("Needs an operator"), unassigned.length],
                  ["down", t("Not bookable"), down.length],
                ] as const
              ).map(([value, text, n]) => (
                <button
                  key={value}
                  type="button"
                  aria-pressed={filter === value}
                  onClick={() => {
                    setFilter(value);
                    setPage(0);
                  }}
                  className="ov-chip"
                >
                  {text} <span className="tabular-nums">{n}</span>
                </button>
              ))}
            </div>
          </div>

          <div className="ov-tablebox mt-4">
            <table className="ov-table">
              <thead>
                <tr>
                  <th scope="col" aria-sort={ariaSort("name")}>
                    <button type="button" onClick={() => sortBy("name")}>
                      {t("Field")} <ChevronsUpDown aria-hidden />
                    </button>
                  </th>
                  <th scope="col" aria-sort={ariaSort("sub_city")} className="ov-c-sub">
                    <button type="button" onClick={() => sortBy("sub_city")}>
                      {t("Sub city")} <ChevronsUpDown aria-hidden />
                    </button>
                  </th>
                  <th scope="col" className="ov-c-format">{t("Format")}</th>
                  <th scope="col" className="ov-c-op">{t("Operator")}</th>
                  <th scope="col" className="ov-c-slots">{t("Upcoming slots")}</th>
                  <th scope="col" aria-sort={ariaSort("price")} className="text-right">
                    <button type="button" onClick={() => sortBy("price")} className="ml-auto">
                      {t("Price")} <ChevronsUpDown aria-hidden />
                    </button>
                  </th>
                </tr>
              </thead>
              <tbody>
                {shown.map((f) => (
                  <BoardRow key={f.id} field={f} />
                ))}
                {shown.length === 0 && (
                  <tr>
                    <td colSpan={6} className="py-10 text-center text-sm text-[var(--pk-muted)]">
                      {t("No fields match.")}
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>

          {pages > 1 && (
            <nav aria-label={t("Field board pages")} className="mt-4 flex flex-wrap items-center justify-between gap-3 text-[0.82rem] text-[var(--pk-muted)]">
              <span>
                {t(`Showing ${current * PAGE_SIZE + 1} to ${Math.min((current + 1) * PAGE_SIZE, rows.length)} of ${rows.length}`)}
              </span>
              <span className="flex gap-2">
                <button type="button" className="pk-btn pk-btn--secondary" disabled={current === 0} onClick={() => setPage(current - 1)}>
                  {t("Previous")}
                </button>
                <button type="button" className="pk-btn pk-btn--secondary" disabled={current >= pages - 1} onClick={() => setPage(current + 1)}>
                  {t("Next")}
                </button>
              </span>
            </nav>
          )}
        </section>
      )}

      <section aria-labelledby="ov-users">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <h2 id="ov-users" className="ax-h2">{t("Newest users")}</h2>
          <Link href="/dashboard/admin/users" className="ov-link">
            {t("All users")} <span aria-hidden>→</span>
          </Link>
        </div>
        {recentUsers.length > 0 ? (
          <ul className="mt-4 border-t border-[var(--pk-line-2)]">
            {recentUsers.map((u) => (
              <li key={u.id}>
                <Link href={`/dashboard/admin/users/${u.id}`} className="ov-userrow">
                  {u.avatar_url ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img src={u.avatar_url} alt="" className="h-9 w-9 shrink-0 rounded-full object-cover" />
                  ) : (
                    <span aria-hidden className="ov-initials">{initials(u.full_name)}</span>
                  )}
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-sm font-semibold text-[var(--pk-ink)]">{u.full_name}</span>
                    <span className="block truncate text-xs text-[var(--pk-faint)]">
                      {t("Joined")} {formatDateTime(u.created_at)}
                    </span>
                  </span>
                  <span className="flex flex-wrap items-center justify-end gap-1.5">
                    <RoleBadge role={u.role} />
                    {u.account_status === "banned" && <AccountStatusBadge status={u.account_status} />}
                  </span>
                  <ChevronRight aria-hidden className="h-4 w-4 shrink-0 text-[var(--pk-faint)]" />
                </Link>
              </li>
            ))}
          </ul>
        ) : (
          <p className="mt-4 border-y border-[var(--pk-line)] py-4 text-sm text-[var(--pk-muted)]">{t("No users yet.")}</p>
        )}
      </section>
    </div>
  );
}

function label(state: BoardState) {
  return STATES.find((s) => s.state === state)?.label ?? state;
}

function BoardRow({ field: f }: { field: BoardField }) {
  const t = useT();
  const slots = f.open_slots + f.booked_slots;
  return (
    <tr>
      <td>
        <Link href={fieldHref(f.id)} className="ov-fieldcell">
          <span aria-hidden className={cn("ov-sq ov-sq--key", `ov-sq--${f.state}`)} />
          <span className="min-w-0">
            <b>{f.name}</b>
            <small>
              {[f.state === "available" ? "" : t(label(f.state)), f.location_name].filter(Boolean).join(" · ")}
            </small>
            <small className="ov-sm">
              {`${f.sub_city} · ${f.field_type} · `}
              {f.operator ?? <i>{t("Assign an operator")} <span aria-hidden>→</span></i>}
            </small>
          </span>
        </Link>
      </td>
      <td className="ov-c-sub">{f.sub_city}</td>
      <td className="ov-c-format">{f.field_type}</td>
      <td className="ov-c-op">
        {f.operator ?? (
          <Link href={fieldHref(f.id)} className="ov-pill">
            {t("Assign")} <span aria-hidden>→</span>
          </Link>
        )}
      </td>
      <td className="ov-c-slots">
        {slots > 0 ? (
          <span className="flex items-center gap-3">
            <span className="ov-meter ov-meter--row" aria-hidden>
              <span style={{ width: `${Math.round((f.booked_slots / slots) * 100)}%` }} />
            </span>
            <span className="whitespace-nowrap tabular-nums">{t(`${f.booked_slots} of ${slots} booked`)}</span>
          </span>
        ) : (
          <span className="text-[var(--pk-faint)]">{t("None published")}</span>
        )}
      </td>
      <td className="whitespace-nowrap text-right tabular-nums">
        {formatBirr(f.price_per_hour)}
        <small className="ml-1 text-[var(--pk-faint)]">{t("/hr")}</small>
      </td>
    </tr>
  );
}
