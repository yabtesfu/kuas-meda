"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  useActionState,
  useEffect,
  useMemo,
  useRef,
  useState,
  useTransition,
} from "react";
import {
  AlertCircle,
  Ban,
  Check,
  Crown,
  ShieldCheck,
  Users,
  ChevronLeft,
  ChevronRight,
  Loader2,
  MessageCircle,
  MessageSquareText,
  MoreHorizontal,
  Phone,
  Search,
  Star,
  Undo2,
  UserRound,
  X,
} from "lucide-react";
import { DashboardShell } from "@/components/dashboard-shell";
import { Label } from "@/components/ui/label";
import { SelectMenu } from "@/components/ui/select-menu";
import { Textarea } from "@/components/ui/textarea";
import { adminNav } from "@/lib/nav";
import { useT } from "@/lib/i18n";
import { cn, formatDate, formatDateTime, initials } from "@/lib/utils";
import type { Profile, UserRole } from "@/types/database";
import { banUser, unbanUser, type ActionState } from "../actions";

const INITIAL: ActionState = { ok: false };
const PAGE = 12;

type Sort = "joined-desc" | "joined-asc" | "name" | "reliability";

const ROLE_LABEL: Record<UserRole, string> = {
  player: "Player",
  field_operator: "Field operator",
  admin: "Admin",
};

export default function AdminUsersClient({
  profiles,
  currentAdminId,
  initialStatus = "all",
  initialRole = "all",
  initialQuery = "",
}: {
  profiles: Profile[];
  currentAdminId: string;
  initialStatus?: "all" | "active" | "banned";
  initialRole?: UserRole | "all";
  initialQuery?: string;
}) {
  const t = useT();
  const router = useRouter();
  const [query, setQuery] = useState(initialQuery);
  const [roleFilter, setRoleFilter] = useState<UserRole | "all">(initialRole);
  const [statusFilter, setStatusFilter] = useState<"all" | "active" | "banned">(initialStatus);
  const [sort, setSort] = useState<Sort>("joined-desc");
  const [page, setPage] = useState(0);
  const [picked, setPicked] = useState<string[]>([]);
  const [openId, setOpenId] = useState<string | null>(null);
  const [bulkBan, setBulkBan] = useState(false);
  const [bulkReason, setBulkReason] = useState("");
  const [bulkError, setBulkError] = useState<string | null>(null);
  const [bulkBusy, startBulk] = useTransition();

  // The URL is the source of truth for the filters. Same-route navigations
  // (back/forward, the overview's "Banned accounts" tile while already here)
  // don't remount this component, so prop changes must flow back into state.
  useEffect(() => {
    setStatusFilter(initialStatus);
  }, [initialStatus]);
  useEffect(() => {
    setRoleFilter(initialRole);
  }, [initialRole]);
  useEffect(() => {
    setQuery(initialQuery);
  }, [initialQuery]);

  // ...and filter changes flow back into the URL, so refresh/share/back all
  // land on what's actually shown.
  function applyFilters(
    nextRole: UserRole | "all",
    nextStatus: "all" | "active" | "banned",
  ) {
    setRoleFilter(nextRole);
    setStatusFilter(nextStatus);
    setPage(0);
    const params = new URLSearchParams();
    if (nextRole !== "all") params.set("role", nextRole);
    if (nextStatus !== "all") params.set("status", nextStatus);
    if (query.trim()) params.set("q", query.trim());
    const qs = params.toString();
    router.replace(qs ? `/dashboard/admin/users?${qs}` : "/dashboard/admin/users", {
      scroll: false,
    });
  }

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    const list = profiles.filter((p) => {
      if (roleFilter !== "all" && p.role !== roleFilter) return false;
      if (statusFilter !== "all" && p.account_status !== statusFilter) return false;
      if (!q) return true;
      return (
        p.full_name.toLowerCase().includes(q) ||
        (p.username ?? "").toLowerCase().includes(q) ||
        (p.phone_number ?? "").toLowerCase().includes(q)
      );
    });
    return [...list].sort((a, b) =>
      sort === "name"
        ? a.full_name.localeCompare(b.full_name)
        : sort === "reliability"
          ? b.reliability_score - a.reliability_score
          : sort === "joined-asc"
            ? Date.parse(a.created_at) - Date.parse(b.created_at)
            : Date.parse(b.created_at) - Date.parse(a.created_at),
    );
  }, [profiles, query, roleFilter, statusFilter, sort]);

  const pages = Math.max(1, Math.ceil(filtered.length / PAGE));
  const at = Math.min(page, pages - 1);
  const rows = filtered.slice(at * PAGE, (at + 1) * PAGE);
  const open = profiles.find((p) => p.id === openId) ?? null;

  const canBan = (p: Profile) => p.id !== currentAdminId && p.role !== "admin";
  const pickedProfiles = profiles.filter((p) => picked.includes(p.id));
  const toBan = pickedProfiles.filter((p) => canBan(p) && p.account_status !== "banned");
  const toLift = pickedProfiles.filter((p) => p.account_status === "banned");
  const allOnPage = rows.length > 0 && rows.every((p) => picked.includes(p.id));

  function togglePick(id: string) {
    setPicked((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]));
  }

  function togglePage() {
    const ids = rows.map((p) => p.id);
    setPicked((prev) => (allOnPage ? prev.filter((x) => !ids.includes(x)) : [...new Set([...prev, ...ids])]));
  }

  function liftMany() {
    const ids = toLift.map((p) => p.id);
    startBulk(async () => {
      for (const id of ids) await unbanUser(id);
      setPicked([]);
      router.refresh();
    });
  }

  function banMany() {
    const reason = bulkReason.trim();
    if (!reason) {
      setBulkError(t("Give a reason: the users see it."));
      return;
    }
    const ids = toBan.map((p) => p.id);
    startBulk(async () => {
      for (const id of ids) {
        const form = new FormData();
        form.set("user_id", id);
        form.set("reason", reason);
        const result = await banUser(INITIAL, form);
        if (!result.ok) {
          setBulkError(result.error ?? t("Could not ban every user."));
          router.refresh();
          return;
        }
      }
      setBulkBan(false);
      setBulkReason("");
      setBulkError(null);
      setPicked([]);
      router.refresh();
    });
  }

  const count = (role: UserRole) => profiles.filter((p) => p.role === role).length;
  const bannedCount = profiles.filter((p) => p.account_status === "banned").length;

  const panel = open && (
    <UserPanel
      key={open.id}
      profile={open}
      canBan={canBan(open)}
      isSelf={open.id === currentAdminId}
      onClose={() => setOpenId(null)}
    />
  );

  return (
    <DashboardShell
      title={t("Users")}
      editorial
      description={t("Everyone registered on Kuas Meda: players, operators, and admins.")}
      nav={adminNav}
      allow={["admin"]}
    >
      <div className="uc-chips" role="tablist" aria-label={t("Who to show")}>
        {(
          [
            { key: "all", label: t("Everyone"), icon: Users, n: profiles.length, on: roleFilter === "all" && statusFilter === "all", go: () => applyFilters("all", "all") },
            { key: "player", label: t("Players"), icon: UserRound, n: count("player"), on: roleFilter === "player", go: () => applyFilters("player", "all") },
            { key: "field_operator", label: t("Field operators"), icon: ShieldCheck, n: count("field_operator"), on: roleFilter === "field_operator", go: () => applyFilters("field_operator", "all") },
            { key: "admin", label: t("Admins"), icon: Crown, n: count("admin"), on: roleFilter === "admin", go: () => applyFilters("admin", "all") },
            { key: "banned", label: t("Banned"), icon: Ban, n: bannedCount, on: roleFilter === "all" && statusFilter === "banned", go: () => applyFilters("all", "banned") },
          ] as const
        ).map((chip) => (
          <button key={chip.key} type="button" role="tab" aria-selected={chip.on} className={cn("uc-chip", `uc-chip--${chip.key}`)} onClick={chip.go}>
            <chip.icon aria-hidden />
            {chip.label}
            <span className="uc-chip__n">{chip.n}</span>
          </button>
        ))}
      </div>

      <div className="uc-bar">
        <label className="uc-search">
          <Search className="h-4 w-4 shrink-0" aria-hidden />
          <input
            value={query}
            onChange={(e) => {
              setQuery(e.target.value);
              setPage(0);
            }}
            placeholder={t("Search by name, username or phone")}
            aria-label={t("Search users")}
          />
        </label>
        <button type="button" className={cn("uc-pickall", allOnPage && "is-on")} onClick={togglePage} aria-pressed={allOnPage}>
          <span className="uc-tick" aria-hidden>
            <Check />
          </span>
          {allOnPage ? t("Unselect page") : t("Select page")}
        </button>
        <div className="uc-sort">
          <SelectMenu
            value={sort}
            onChange={(v) => {
              setSort(v as Sort);
              setPage(0);
            }}
            aria-label={t("Sort users")}
            options={[
              { value: "joined-desc", label: t("Newest first") },
              { value: "joined-asc", label: t("Oldest first") },
              { value: "name", label: t("By name") },
              { value: "reliability", label: t("Most reliable") },
            ]}
          />
        </div>
      </div>

      {picked.length > 0 && (
        <div className="uo-bulk" role="region" aria-label={t("Selected users")}>
          <p>
            <b>{picked.length}</b> {t("selected")}
          </p>
          <div className="uo-bulk__actions">
            {toLift.length > 0 && (
              <button type="button" className="pk-btn pk-btn--secondary pk-btn--sm" disabled={bulkBusy} onClick={liftMany}>
                <Undo2 className="h-4 w-4" /> {t(`Lift ${toLift.length} ban${toLift.length > 1 ? "s" : ""}`)}
              </button>
            )}
            {toBan.length > 0 && !bulkBan && (
              <button type="button" className="uo-ban pk-btn--sm" onClick={() => setBulkBan(true)}>
                <Ban className="h-4 w-4" /> {t(`Ban ${toBan.length}`)}
              </button>
            )}
            <button type="button" className="af-reset" onClick={() => setPicked([])}>
              {t("Clear")}
            </button>
          </div>
          {bulkBan && (
            <div className="uo-bulk__form">
              <Label htmlFor="bulk-reason">{t(`Why are these ${toBan.length} users being banned?`)}</Label>
              <Textarea id="bulk-reason" value={bulkReason} onChange={(e) => setBulkReason(e.target.value)} />
              <p className="mt-1.5 text-xs text-[var(--pk-faint)]">{t("Each user sees this reason when they log in.")}</p>
              {bulkError && (
                <p role="alert" className="mt-2 flex items-center gap-2 text-sm text-[var(--pk-danger)]">
                  <AlertCircle className="h-4 w-4 shrink-0" />
                  {bulkError}
                </p>
              )}
              <div className="mt-3 flex gap-2">
                <button type="button" className="uo-ban" disabled={bulkBusy} onClick={banMany}>
                  {bulkBusy && <Loader2 className="h-4 w-4 animate-spin" />}
                  {t("Confirm ban")}
                </button>
                <button type="button" className="af-reset" onClick={() => setBulkBan(false)}>
                  {t("Cancel")}
                </button>
              </div>
            </div>
          )}
        </div>
      )}

      <div className={cn("uo-work", open && "has-panel")}>
        <div className="uo-box uc-box">
          {rows.length === 0 ? (
            <p className="uc-empty">{t("No users match those filters.")}</p>
          ) : (
            <ul className="uc-grid">
              {rows.map((p) => {
                const banned = p.account_status === "banned";
                return (
                  <li key={p.id} className={cn("uc-card", `uc-card--${p.role}`, banned && "is-banned", p.id === openId && "is-open", picked.includes(p.id) && "is-picked")}>
                    <span className="uc-card__art" aria-hidden>
                      <span>{initials(p.full_name)}</span>
                    </span>
                    <label className="uc-card__check">
                      <input type="checkbox" className="sr-only" checked={picked.includes(p.id)} onChange={() => togglePick(p.id)} aria-label={t(`Select ${p.full_name}`)} />
                      <span className="uc-tick" aria-hidden>
                        <Check />
                      </span>
                    </label>
                    <div className="uc-card__menu">
                      <RowMenu profile={p} canBan={canBan(p)} onOpen={() => setOpenId(p.id)} />
                    </div>
                    <button type="button" className="uc-card__open" onClick={() => setOpenId(p.id)}>
                      <Avatar profile={p} large />
                      <b>{p.full_name}</b>
                      <small>{p.username ? `@${p.username}` : (p.phone_number ?? t("No phone"))}</small>
                    </button>
                    <div className="uc-card__tags">
                      <span className={`uo-pill uo-pill--${p.role}`}>{t(ROLE_LABEL[p.role])}</span>
                      {banned && <span className="uc-banned">{t("Banned")}</span>}
                    </div>
                    <div className="uc-card__foot">
                      <span className="uc-rel" style={{ "--rel": `${p.reliability_score}%` } as React.CSSProperties}>
                        <i aria-hidden />
                        {t(`${p.reliability_score}% reliable`)}
                      </span>
                      <span>{t(`Joined ${formatDate(p.created_at.slice(0, 10))}`)}</span>
                    </div>
                  </li>
                );
              })}
            </ul>
          )}
          <div className="ov-ufoot">
            <span>
              {filtered.length > 0
                ? t(`Showing ${at * PAGE + 1} to ${Math.min((at + 1) * PAGE, filtered.length)} of ${filtered.length}`)
                : t(`0 of ${profiles.length} users`)}
            </span>
            <span className="flex gap-1">
              <button type="button" className="af-icon" aria-label={t("Previous page")} disabled={at === 0} onClick={() => setPage(at - 1)}>
                <ChevronLeft className="h-4 w-4" />
              </button>
              <button type="button" className="af-icon" aria-label={t("Next page")} disabled={at >= pages - 1} onClick={() => setPage(at + 1)}>
                <ChevronRight className="h-4 w-4" />
              </button>
            </span>
          </div>
        </div>

        {open && (
          <aside className="af-panel uo-panel--side" aria-label={t("User details")}>
            {panel}
          </aside>
        )}
      </div>

      {open && (
        <div className="admin-overlay af-drawer uo-drawer" onClick={() => setOpenId(null)}>
          <aside
            role="dialog"
            aria-modal="true"
            aria-label={open.full_name}
            className="af-panel af-panel--drawer"
            onClick={(e) => e.stopPropagation()}
          >
            {panel}
          </aside>
        </div>
      )}
    </DashboardShell>
  );
}

function Avatar({ profile, large = false }: { profile: Profile; large?: boolean }) {
  return profile.avatar_url ? (
    // eslint-disable-next-line @next/next/no-img-element
    <img src={profile.avatar_url} alt="" className={cn("uo-avatar", large && "uo-avatar--lg")} />
  ) : (
    <span aria-hidden className={cn("uo-avatar", large && "uo-avatar--lg")}>
      {initials(profile.full_name)}
    </span>
  );
}

function RowMenu({ profile, canBan, onOpen }: { profile: Profile; canBan: boolean; onOpen: () => void }) {
  const t = useT();
  const [open, setOpen] = useState(false);
  const [busy, startTransition] = useTransition();
  const ref = useRef<HTMLDivElement>(null);
  const banned = profile.account_status === "banned";

  useEffect(() => {
    if (!open) return;
    const onDown = (e: MouseEvent) => {
      if (ref.current && !ref.current.contains(e.target as Node)) setOpen(false);
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setOpen(false);
    };
    document.addEventListener("mousedown", onDown);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("mousedown", onDown);
      document.removeEventListener("keydown", onKey);
    };
  }, [open]);

  return (
    <div ref={ref} className="uo-menu">
      <button type="button" className="af-icon" aria-haspopup="menu" aria-expanded={open} aria-label={t(`Actions for ${profile.full_name}`)} onClick={() => setOpen((v) => !v)}>
        <MoreHorizontal className="h-4 w-4" />
      </button>
      {open && (
        <div className="uo-menu__list" role="menu">
          <button type="button" role="menuitem" onClick={() => { setOpen(false); onOpen(); }}>
            {t("Show details")}
          </button>
          <Link href={`/dashboard/admin/users/${profile.id}`} role="menuitem">
            {t("Open profile")}
          </Link>
          {banned ? (
            <button
              type="button"
              role="menuitem"
              disabled={busy}
              onClick={() => startTransition(async () => {
                await unbanUser(profile.id);
                setOpen(false);
              })}
            >
              {t("Lift ban")}
            </button>
          ) : canBan ? (
            <button type="button" role="menuitem" className="is-bad" onClick={() => { setOpen(false); onOpen(); }}>
              {t("Ban")}
            </button>
          ) : null}
        </div>
      )}
    </div>
  );
}

function UserPanel({
  profile,
  canBan,
  isSelf,
  onClose,
}: {
  profile: Profile;
  canBan: boolean;
  isSelf: boolean;
  onClose: () => void;
}) {
  const t = useT();
  const [showBan, setShowBan] = useState(false);
  const [busy, startTransition] = useTransition();
  const [state, formAction, pending] = useActionState(banUser, INITIAL);
  const banned = profile.account_status === "banned";
  const digits = (profile.phone_number ?? "").replace(/[^\d]/g, "");

  // Without this, the form survives a successful ban and pops back open the
  // moment "Lift ban" flips `banned` false again.
  useEffect(() => {
    if (banned) setShowBan(false);
  }, [banned]);

  return (
    <>
      <div className="af-panel__head">
        <div className="min-w-0">
          <p>{t("User")} <span className="uo-hash">#{profile.id.slice(0, 6).toUpperCase()}</span></p>
          <p className="uo-sub">
            <span className={cn("uo-state", banned && "is-bad")}>{banned ? t("Banned") : t("Active")}</span>
            <span>{t("Joined")} {formatDateTime(profile.created_at)}</span>
          </p>
        </div>
        <button type="button" className="af-icon" aria-label={t("Close details")} onClick={onClose}>
          <X className="h-4 w-4" />
        </button>
      </div>

      <div className="af-panel__body ax-scroll">
        <div className="uo-card">
          <Avatar profile={profile} large />
          <p className="uo-card__name">{profile.full_name}</p>
          <p className="uo-card__meta">
            <span className={`uo-pill uo-pill--${profile.role}`}>{t(ROLE_LABEL[profile.role])}</span>
            {profile.username && <span>@{profile.username}</span>}
          </p>
          {digits ? (
            <div className="uo-contact">
              <a href={`tel:${profile.phone_number}`} aria-label={t(`Call ${profile.full_name}`)} title={t("Call")}>
                <Phone className="h-4 w-4" />
              </a>
              <a href={`sms:${profile.phone_number}`} aria-label={t(`Text ${profile.full_name}`)} title={t("Text message")}>
                <MessageSquareText className="h-4 w-4" />
              </a>
              <a href={`https://wa.me/${digits}`} target="_blank" rel="noreferrer" aria-label={t(`WhatsApp ${profile.full_name}`)} title="WhatsApp">
                <MessageCircle className="h-4 w-4" />
              </a>
            </div>
          ) : (
            <p className="uo-card__none">{t("No phone number on file")}</p>
          )}
        </div>

        <p className="af-panel__section">{t("Details")}</p>
        <dl className="uo-facts">
          <div>
            <dt>{t("Phone")}</dt>
            <dd>{profile.phone_number ?? t("Not set")}</dd>
          </div>
          <div>
            <dt>{t("Rating")}</dt>
            <dd className="flex items-center gap-1">
              <Star className="h-3.5 w-3.5 fill-amber-400 text-amber-400" />
              {profile.rating.toFixed(1)}
              {profile.rating_count > 0 && <span className="text-[var(--pk-faint)]">({profile.rating_count})</span>}
            </dd>
          </div>
          <div>
            <dt>{t("Reliability")}</dt>
            <dd>{profile.reliability_score}%</dd>
          </div>
          {profile.role === "field_operator" && (
            <div>
              <dt>{t("Sub city")}</dt>
              <dd>{profile.operator_sub_city ?? t("Not set")}</dd>
            </div>
          )}
          {profile.role === "player" && profile.preferred_position && (
            <div>
              <dt>{t("Position")}</dt>
              <dd>{profile.preferred_position}</dd>
            </div>
          )}
        </dl>

        {banned && profile.ban_reason && (
          <div className="uo-reason">
            <p className="font-semibold">{t("Ban reason")}</p>
            <p>{profile.ban_reason}</p>
            {profile.banned_at && <p className="opacity-70">{formatDateTime(profile.banned_at)}</p>}
          </div>
        )}

        {showBan && !banned && (
          <form id={`ban-${profile.id}`} action={formAction} className="uo-banform">
            <input type="hidden" name="user_id" value={profile.id} />
            {state.error && (
              <p role="alert" className="mb-3 flex items-start gap-2 text-sm text-[var(--pk-danger)]">
                <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
                <span>{state.error}</span>
              </p>
            )}
            <Label htmlFor={`reason-${profile.id}`}>{t("Why are they being banned?")}</Label>
            <Textarea
              id={`reason-${profile.id}`}
              name="reason"
              required
              placeholder={t("e.g. Repeated no shows and abusive behaviour reported by two groups.")}
            />
            <p className="mt-1.5 text-xs text-[var(--pk-faint)]">{t("The user sees this reason when they log in.")}</p>
          </form>
        )}
      </div>

      <div className="af-panel__foot">
        <div className="af-panel__row">
          <Link href={`/dashboard/admin/users/${profile.id}`} className="pk-btn uo-dark">
            <UserRound className="h-4 w-4" /> {t("View profile")}
          </Link>
          {banned ? (
            <button type="button" className="pk-btn uo-soft" disabled={busy} onClick={() => startTransition(() => unbanUser(profile.id))}>
              {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <Undo2 className="h-4 w-4" />} {t("Lift ban")}
            </button>
          ) : !canBan ? (
            <span className="uo-note">{isSelf ? t("This is you") : t("Admins can't be banned")}</span>
          ) : showBan ? (
            <button type="submit" form={`ban-${profile.id}`} className="pk-btn uo-ban" disabled={pending}>
              {pending ? <Loader2 className="h-4 w-4 animate-spin" /> : <Ban className="h-4 w-4" />} {t("Confirm ban")}
            </button>
          ) : (
            <button type="button" className="pk-btn uo-ban" onClick={() => setShowBan(true)}>
              <Ban className="h-4 w-4" /> {t("Ban")}
            </button>
          )}
        </div>
        {showBan && !banned && (
          <button type="button" className="af-reset justify-center" onClick={() => setShowBan(false)}>
            {t("Cancel")}
          </button>
        )}
      </div>
    </>
  );
}
