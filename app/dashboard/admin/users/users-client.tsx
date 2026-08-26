"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  useActionState,
  useEffect,
  useMemo,
  useState,
  useTransition,
} from "react";
import {
  Users,
  UserX,
  ShieldCheck,
  Search,
  Star,
  Ban,
  Undo2,
  Loader2,
  AlertCircle,
  UserRound,
} from "lucide-react";
import { DashboardShell } from "@/components/dashboard-shell";
import { StatCard } from "@/components/stat-card";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select } from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { RoleBadge, AccountStatusBadge } from "@/components/status-badges";
import { adminNav } from "@/lib/nav";
import { useT } from "@/lib/i18n";
import { cn, formatDateTime, initials } from "@/lib/utils";
import type { Profile, UserRole } from "@/types/database";
import { banUser, unbanUser, type ActionState } from "../actions";

const INITIAL: ActionState = { ok: false };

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
    return profiles.filter((p) => {
      if (roleFilter !== "all" && p.role !== roleFilter) return false;
      if (statusFilter !== "all" && p.account_status !== statusFilter) return false;
      if (!q) return true;
      return (
        p.full_name.toLowerCase().includes(q) ||
        (p.phone_number ?? "").toLowerCase().includes(q)
      );
    });
  }, [profiles, query, roleFilter, statusFilter]);

  return (
    <DashboardShell
      title={t("Users", "ተጠቃሚዎች")}
      description={t(
        "Everyone registered on Kuas Meda: players, operators, and admins.",
        "በ Kuas Meda የተመዘገቡ ሁሉም፣ ተጫዋቾች፣ አንቀሳቃሾች እና አስተዳዳሪዎች።",
      )}
      nav={adminNav}
      allow={["admin"]}
    >
      <div className="grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-4">
        <StatCard label={t("All users", "ሁሉም ተጠቃሚዎች")} value={profiles.length} icon={Users} />
        <StatCard
          label={t("Players", "ተጫዋቾች")}
          value={profiles.filter((p) => p.role === "player").length}
          icon={Users}
        />
        <StatCard
          label={t("Field operators", "የሜዳ አንቀሳቃሾች")}
          value={profiles.filter((p) => p.role === "field_operator").length}
          icon={ShieldCheck}
        />
        <StatCard
          label={t("Banned", "የታገዱ")}
          value={profiles.filter((p) => p.account_status === "banned").length}
          icon={UserX}
        />
      </div>

      {/* Filters */}
      <div className="mt-8 grid gap-3 sm:grid-cols-2 lg:grid-cols-[1fr_auto_auto]">
        <div className="relative sm:col-span-2 lg:col-span-1">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
          <Input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder={t("Search by name or phone…", "በስም ወይም በስልክ ይፈልጉ…")}
            className="pl-9"
            aria-label={t("Search users", "ተጠቃሚዎችን ይፈልጉ")}
          />
        </div>
        <Select
          value={roleFilter}
          onChange={(e) =>
            applyFilters(e.target.value as UserRole | "all", statusFilter)
          }
          aria-label={t("Filter by role", "በሚና ያጣሩ")}
        >
          <option value="all">{t("All roles", "ሁሉም ሚናዎች")}</option>
          <option value="player">{t("Players", "ተጫዋቾች")}</option>
          <option value="field_operator">{t("Field operators", "የሜዳ አንቀሳቃሾች")}</option>
          <option value="admin">{t("Admins", "አስተዳዳሪዎች")}</option>
        </Select>
        <Select
          value={statusFilter}
          onChange={(e) =>
            applyFilters(roleFilter, e.target.value as "all" | "active" | "banned")
          }
          aria-label={t("Filter by status", "በሁኔታ ያጣሩ")}
        >
          <option value="all">{t("All statuses", "ሁሉም ሁኔታዎች")}</option>
          <option value="active">{t("Active", "ንቁ")}</option>
          <option value="banned">{t("Banned", "የታገዱ")}</option>
        </Select>
      </div>

      <section className="mt-6 space-y-3">
        {filtered.length > 0 ? (
          filtered.map((p) => (
            <UserRow key={p.id} profile={p} isSelf={p.id === currentAdminId} />
          ))
        ) : (
          <div className="rounded-2xl border border-dashed border-border p-10 text-center text-sm text-muted-foreground">
            {t("No users match those filters.", "በእነዚህ ማጣሪያዎች የሚዛመድ ተጠቃሚ የለም።")}
          </div>
        )}
      </section>
    </DashboardShell>
  );
}

function UserRow({ profile, isSelf }: { profile: Profile; isSelf: boolean }) {
  const t = useT();
  const [showBan, setShowBan] = useState(false);
  const [busy, startTransition] = useTransition();
  const [state, formAction, pending] = useActionState(banUser, INITIAL);

  const banned = profile.account_status === "banned";
  const canBan = !isSelf && profile.role !== "admin";

  // Without this, the form silently survives a successful ban and pops back
  // open on its own the moment "Lift ban" flips `banned` false again.
  useEffect(() => {
    if (banned) setShowBan(false);
  }, [banned]);

  return (
    <Card
      className={cn(
        "admin-card overflow-hidden",
        banned && "border-red-300 dark:border-red-500/40",
      )}
    >
      <CardContent className="p-4">
        <div className="flex flex-wrap items-start justify-between gap-3 sm:gap-4">
          <div className="flex w-full min-w-0 items-center gap-3 sm:w-auto">
            <Link
              href={`/dashboard/admin/users/${profile.id}`}
              className="shrink-0"
              aria-label={t(
                `Open ${profile.full_name}'s profile`,
                `የ${profile.full_name} መገለጫ ክፈት`,
              )}
            >
              {profile.avatar_url ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img
                  src={profile.avatar_url}
                  alt=""
                  className="h-10 w-10 rounded-full object-cover"
                />
              ) : (
                <span className="grid h-10 w-10 place-items-center rounded-full bg-pitch-100 font-bold text-pitch-dark dark:bg-pitch/15 dark:text-pitch-light">
                  {initials(profile.full_name)}
                </span>
              )}
            </Link>
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <Link
                  href={`/dashboard/admin/users/${profile.id}`}
                  className="font-semibold text-foreground hover:text-pitch"
                >
                  {profile.full_name}
                </Link>
                <RoleBadge role={profile.role} />
                <AccountStatusBadge status={profile.account_status} />
              </div>
              <p className="mt-0.5 flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
                {profile.phone_number && <span>{profile.phone_number}</span>}
                <span className="flex items-center gap-1">
                  <Star className="h-3 w-3 fill-amber-400 text-amber-400" />
                  {profile.rating.toFixed(1)}
                  {profile.rating_count > 0 && ` (${profile.rating_count})`}
                </span>
                <span>
                  {t("Reliability", "ታማኝነት")} {profile.reliability_score}%
                </span>
                <span>
                  {t("Joined", "የተቀላቀለው")} {formatDateTime(profile.created_at)}
                </span>
              </p>
            </div>
          </div>

          <div className="flex w-full flex-wrap items-center justify-end gap-2 sm:w-auto">
            <Button asChild size="sm" variant="ghost">
              <Link href={`/dashboard/admin/users/${profile.id}`}>
                <UserRound className="h-4 w-4" /> {t("Profile", "መገለጫ")}
              </Link>
            </Button>
            {banned ? (
              <Button
                size="sm"
                variant="outline"
                disabled={busy}
                onClick={() => startTransition(() => unbanUser(profile.id))}
              >
                <Undo2 className="h-4 w-4" /> {t("Lift ban", "እገዳን አንሳ")}
              </Button>
            ) : canBan ? (
              <Button size="sm" variant="outline" onClick={() => setShowBan((v) => !v)}>
                <Ban className="h-4 w-4" /> {t("Ban", "አግድ")}
              </Button>
            ) : (
              <span className="text-xs text-muted-foreground">
                {isSelf ? t("This is you", "ይህ እርስዎ ነዎት") : t("Admin", "አስተዳዳሪ")}
              </span>
            )}
          </div>
        </div>

        {banned && profile.ban_reason && (
          <p className="mt-3 rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-700 dark:border-red-500/30 dark:bg-red-500/10 dark:text-red-300">
            <span className="font-semibold">{t("Reason", "ምክንያት")}:</span>{" "}
            {profile.ban_reason}
            {profile.banned_at && (
              <span className="ml-2 opacity-70">
                ({formatDateTime(profile.banned_at)})
              </span>
            )}
          </p>
        )}

        {showBan && !banned && (
          <form action={formAction} className="mt-4 rounded-xl border border-border bg-muted/40 p-4">
            <input type="hidden" name="user_id" value={profile.id} />
            {state.error && (
              <div
                role="alert"
                className="mb-3 flex items-start gap-2 rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-700 dark:border-red-900/50 dark:bg-red-950/40 dark:text-red-300"
              >
                <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
                <span>{state.error}</span>
              </div>
            )}
            <Label htmlFor={`reason-${profile.id}`}>
              {t("Why are they being banned?", "ለምን እየታገዱ ነው?")}
            </Label>
            <Textarea
              id={`reason-${profile.id}`}
              name="reason"
              required
              placeholder={t(
                "e.g. Repeated no shows and abusive behaviour reported by two groups.",
                "ለምሳሌ ተደጋጋሚ አለመገኘት እና በሁለት ቡድኖች የተዘገበ አግባብ ያልሆነ ባህሪ።",
              )}
            />
            <p className="mt-1.5 text-xs text-muted-foreground">
              {t(
                "The user sees this reason when they log in.",
                "ተጠቃሚው ሲገባ ይህን ምክንያት ያያል።",
              )}
            </p>
            <div className="mt-3 flex gap-2">
              <Button type="submit" size="sm" disabled={pending}>
                {pending && <Loader2 className="h-4 w-4 animate-spin" />}
                <Ban className="h-4 w-4" /> {t("Confirm ban", "እገዳን አረጋግጥ")}
              </Button>
              <Button
                type="button"
                size="sm"
                variant="ghost"
                onClick={() => setShowBan(false)}
              >
                {t("Cancel", "ይቅር")}
              </Button>
            </div>
          </form>
        )}
      </CardContent>
    </Card>
  );
}
