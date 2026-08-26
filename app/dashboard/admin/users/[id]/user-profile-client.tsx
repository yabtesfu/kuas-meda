"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  useActionState,
  useCallback,
  useEffect,
  useState,
  useTransition,
} from "react";
import {
  AlertCircle,
  ArrowLeft,
  ArrowUpRight,
  Ban,
  Building2,
  ChevronLeft,
  ChevronRight,
  Clock3,
  Download,
  Loader2,
  MessageSquare,
  Phone,
  ShieldAlert,
  ShieldCheck,
  ShieldX,
  Star,
  Trash2,
  Undo2,
  X,
} from "lucide-react";
import { Reveal } from "@/components/reveal";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Label } from "@/components/ui/label";
import { Select } from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import {
  RoleBadge,
  AccountStatusBadge,
  ReportStatusBadge,
} from "@/components/status-badges";
import { useT } from "@/lib/i18n";
import { cn, formatDateTime, initials } from "@/lib/utils";
import { SUB_CITIES } from "@/types/database";
import type { Story } from "@/types/database";
import type { AdminUserDetail } from "@/lib/data/admin";
import {
  banUser,
  unbanUser,
  promoteToOperator,
  demoteOperator,
  deleteStoryAsAdmin,
  type ActionState,
} from "../../actions";

const INITIAL: ActionState = { ok: false };

export default function AdminUserProfileClient({
  detail,
  currentAdminId,
}: {
  detail: AdminUserDetail;
  currentAdminId: string;
}) {
  const t = useT();
  const {
    profile,
    stories,
    fieldComments,
    operatorCommentsAuthored,
    operatorCommentsReceived,
    reportsAgainst,
    fieldsRun,
  } = detail;

  const [avatarOpen, setAvatarOpen] = useState(false);
  const [storyIndex, setStoryIndex] = useState<number | null>(null);

  const isSelf = profile.id === currentAdminId;
  const isAdmin = profile.role === "admin";
  const banned = profile.account_status === "banned";

  // Every rating row renders as a card (score-only ones just have no quote),
  // so the badge counts them all — the number always matches the rows below.
  const authoredComments = fieldComments.length + operatorCommentsAuthored.length;

  return (
    <>
      <Button asChild variant="ghost" size="sm" className="mb-4 -ml-2">
        <Link href="/dashboard/admin/users">
          <ArrowLeft /> {t("All users", "ሁሉም ተጠቃሚዎች")}
        </Link>
      </Button>

      <div className="grid items-start gap-6 lg:grid-cols-[minmax(0,1fr)_336px]">
        {/* ---------------------------------------------------------------- */}
        {/* Left: identity, stories, comments, disputes                      */}
        {/* ---------------------------------------------------------------- */}
        <div className="flex min-w-0 flex-col gap-6">
          {/* Identity */}
          <Reveal className="reveal-pop">
            <Card
              className={cn(
                "admin-card overflow-hidden",
                banned && "border-red-300 dark:border-red-500/40",
              )}
            >
              <CardContent className="p-4 sm:p-6">
                <div className="flex flex-wrap items-start gap-4 sm:gap-5">
                  {profile.avatar_url ? (
                    <button
                      type="button"
                      onClick={() => setAvatarOpen(true)}
                      className="group relative shrink-0 overflow-hidden rounded-full outline-none focus-visible:ring-2 focus-visible:ring-pitch"
                      aria-label={t("View profile photo", "የመገለጫ ፎቶ ይመልከቱ")}
                    >
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img
                        src={profile.avatar_url}
                        alt=""
                        className="h-20 w-20 rounded-full object-cover transition-transform group-hover:scale-105 sm:h-24 sm:w-24"
                      />
                      <span className="absolute inset-0 grid place-items-center rounded-full bg-black/0 text-white/0 transition-colors group-hover:bg-black/30 group-hover:text-white">
                        <ArrowUpRight className="h-5 w-5" />
                      </span>
                    </button>
                  ) : (
                    <span className="grid h-20 w-20 shrink-0 place-items-center rounded-full bg-gradient-to-br from-[#3BBE74] to-[#149049] text-2xl font-bold text-white sm:h-24 sm:w-24 sm:text-3xl">
                      {initials(profile.full_name)}
                    </span>
                  )}

                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <h1 className="min-w-0 break-words text-lg font-extrabold tracking-tight sm:text-xl">
                        {profile.full_name}
                      </h1>
                      <RoleBadge role={profile.role} />
                      <AccountStatusBadge status={profile.account_status} />
                      {isSelf && (
                        <span className="text-xs text-muted-foreground">
                          {t("This is you", "ይህ እርስዎ ነዎት")}
                        </span>
                      )}
                    </div>
                    {profile.username && (
                      <p className="mt-0.5 text-sm text-muted-foreground">
                        @{profile.username}
                      </p>
                    )}
                    <div className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-1.5 text-sm text-muted-foreground">
                      {profile.phone_number && (
                        <span className="flex items-center gap-1.5">
                          <Phone className="h-3.5 w-3.5" />
                          {profile.phone_number}
                        </span>
                      )}
                      <span className="flex items-center gap-1">
                        <Star className="h-3.5 w-3.5 fill-amber-400 text-amber-400" />
                        {profile.rating.toFixed(1)}
                        {profile.rating_count > 0 && ` (${profile.rating_count})`}
                      </span>
                      <span>
                        {t("Reliability", "ታማኝነት")} {profile.reliability_score}%
                      </span>
                      <span>
                        {t("Joined", "የተቀላቀለው")} {formatDateTime(profile.created_at)}
                      </span>
                    </div>
                  </div>
                </div>

                {banned && profile.ban_reason && (
                  <p className="mt-4 rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-700 dark:border-red-500/30 dark:bg-red-500/10 dark:text-red-300">
                    <span className="font-semibold">
                      {t("Ban reason", "የእገዳ ምክንያት")}:
                    </span>{" "}
                    {profile.ban_reason}
                    {profile.banned_at && (
                      <span className="ml-2 opacity-70">
                        ({formatDateTime(profile.banned_at)})
                      </span>
                    )}
                  </p>
                )}
              </CardContent>
            </Card>
          </Reveal>

          {/* Stories */}
          <Reveal delay={70} className="reveal-pop">
            <Card className="admin-card overflow-hidden">
              <div className="flex items-center gap-2 border-b border-border px-4 py-4 sm:px-5">
                <h2 className="flex-1 text-base font-bold">
                  {t("Their stories", "የእነሱ ታሪኮች")}
                </h2>
                <Badge variant="muted">{stories.length}</Badge>
              </div>
              <div className="px-4 pb-5 pt-4 sm:px-5">
                {stories.length > 0 ? (
                  <div className="flex flex-wrap gap-4">
                    {stories.map((story, i) => (
                      <StoryTile
                        key={story.id}
                        story={story}
                        index={i}
                        onOpen={() => setStoryIndex(i)}
                      />
                    ))}
                  </div>
                ) : (
                  <p className="text-sm text-muted-foreground">
                    {t("No stories posted.", "እስካሁን ታሪክ አልተለጠፈም።")}
                  </p>
                )}
              </div>
            </Card>
          </Reveal>

          {/* Comments */}
          <Reveal delay={140} className="reveal-pop">
            <Card className="admin-card overflow-hidden">
              <div className="flex items-center gap-2 border-b border-border px-4 py-4 sm:px-5">
                <MessageSquare className="admin-card__icon h-4 w-4 shrink-0 text-pitch" />
                <h2 className="flex-1 text-base font-bold">
                  {t("Comments", "አስተያየቶች")}
                </h2>
                <Badge variant="muted">{authoredComments}</Badge>
              </div>
              <div className="grid gap-5 px-4 pb-5 pt-4 sm:px-5">
                <CommentGroup
                  title={t("On fields (public)", "በሜዳዎች ላይ (ይፋዊ)")}
                  empty={t("No field reviews yet.", "እስካሁን የሜዳ አስተያየት የለም።")}
                  rows={fieldComments.map((c) => ({
                    id: c.id,
                    who: c.field?.name ?? t("Deleted field", "የተሰረዘ ሜዳ"),
                    href: c.field ? `/fields/${c.field.id}` : undefined,
                    score: c.score,
                    comment: c.comment,
                    created_at: c.created_at,
                  }))}
                />
                <CommentGroup
                  title={t(
                    "On operators (admins only see these)",
                    "በአንቀሳቃሾች ላይ (አስተዳዳሪዎች ብቻ ያዩታል)",
                  )}
                  empty={t(
                    "No operator reviews yet.",
                    "እስካሁን የአንቀሳቃሽ አስተያየት የለም።",
                  )}
                  rows={operatorCommentsAuthored.map((c) => ({
                    id: c.id,
                    who: c.operator?.full_name ?? t("Deleted user", "የተሰረዘ ተጠቃሚ"),
                    score: c.score,
                    comment: c.comment,
                    created_at: c.created_at,
                  }))}
                />
                {profile.role === "field_operator" && (
                  <CommentGroup
                    title={t(
                      "What players say about them",
                      "ተጫዋቾች ስለ እነሱ የሚሉት",
                    )}
                    empty={t(
                      "No player reviews about them yet.",
                      "እስካሁን ስለ እነሱ የተጻፈ አስተያየት የለም።",
                    )}
                    rows={operatorCommentsReceived.map((c) => ({
                      id: c.id,
                      who: c.player?.full_name ?? t("Deleted user", "የተሰረዘ ተጠቃሚ"),
                      score: c.score,
                      comment: c.comment,
                      created_at: c.created_at,
                    }))}
                  />
                )}
              </div>
            </Card>
          </Reveal>

          {/* Disputes involving them */}
          <Reveal delay={210} className="reveal-pop">
            <Card className="admin-card overflow-hidden">
              <div className="flex items-center gap-2 border-b border-border px-4 py-4 sm:px-5">
                <ShieldAlert className="admin-card__icon h-4 w-4 shrink-0 text-muted-foreground" />
                <h2 className="flex-1 text-base font-bold">
                  {t("Disputes against them", "በእነሱ ላይ የቀረቡ አለመግባባቶች")}
                </h2>
                <Badge variant={reportsAgainst.length > 0 ? "warning" : "muted"}>
                  {reportsAgainst.length}
                </Badge>
              </div>
              {reportsAgainst.length > 0 ? (
                <div className="divide-y divide-border">
                  {reportsAgainst.map((r) => (
                    <div key={r.id} className="px-4 py-3 sm:px-5">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <p className="text-sm font-semibold">{r.reason}</p>
                        <ReportStatusBadge status={r.status} />
                      </div>
                      {r.description && (
                        <p className="mt-1 text-sm text-muted-foreground">
                          {r.description}
                        </p>
                      )}
                      <p className="mt-1 text-xs text-muted-foreground">
                        {formatDateTime(r.created_at)}
                      </p>
                    </div>
                  ))}
                </div>
              ) : (
                <p className="px-4 py-5 text-sm text-muted-foreground sm:px-5">
                  {t(
                    "No disputes involve them.",
                    "እነሱን የሚመለከት አለመግባባት የለም።",
                  )}
                </p>
              )}
            </Card>
          </Reveal>
        </div>

        {/* ---------------------------------------------------------------- */}
        {/* Right rail: moderation controls + operator extras                */}
        {/* ---------------------------------------------------------------- */}
        <aside className="grid gap-5 lg:sticky lg:top-6">
          <Reveal delay={100} className="reveal-pop">
            <ModerationCard
              detail={detail}
              isSelf={isSelf}
              isAdmin={isAdmin}
              banned={banned}
            />
          </Reveal>

          {profile.role === "field_operator" && (
            <Reveal delay={170} className="reveal-pop">
              <Card className="admin-card overflow-hidden">
                <div className="flex items-center gap-2 border-b border-border px-4 py-4 sm:px-5">
                  <Building2 className="admin-card__icon h-4 w-4 shrink-0 text-pitch" />
                  <h2 className="flex-1 text-base font-bold">
                    {t("Fields they run", "የሚያንቀሳቅሷቸው ሜዳዎች")}
                  </h2>
                  <Badge variant="muted">{fieldsRun.length}</Badge>
                </div>
                {fieldsRun.length > 0 ? (
                  <div className="divide-y divide-border">
                    {fieldsRun.map((f) => (
                      <Link
                        key={f.id}
                        href={`/fields/${f.id}`}
                        className="admin-listrow group flex items-center justify-between gap-2 px-4 py-3 text-sm font-medium text-foreground hover:bg-muted/50 sm:px-5"
                      >
                        <span className="min-w-0 truncate">{f.name}</span>
                        <ChevronRight className="h-4 w-4 shrink-0 text-muted-foreground transition-transform group-hover:translate-x-0.5" />
                      </Link>
                    ))}
                  </div>
                ) : (
                  <p className="px-4 py-5 text-sm text-muted-foreground sm:px-5">
                    {t("No fields assigned yet.", "እስካሁን የተመደበ ሜዳ የለም።")}
                  </p>
                )}
              </Card>
            </Reveal>
          )}
        </aside>
      </div>

      {/* Overlays */}
      {avatarOpen && profile.avatar_url && (
        <AvatarLightbox
          url={profile.avatar_url}
          name={profile.full_name}
          onClose={() => setAvatarOpen(false)}
        />
      )}
      {storyIndex !== null && stories[storyIndex] && (
        <AdminStoryViewer
          stories={stories}
          index={storyIndex}
          onIndex={setStoryIndex}
          onClose={() => setStoryIndex(null)}
        />
      )}
    </>
  );
}

// ===========================================================================
// Moderation: ban / lift ban / promote / demote
// ===========================================================================

function ModerationCard({
  detail,
  isSelf,
  isAdmin,
  banned,
}: {
  detail: AdminUserDetail;
  isSelf: boolean;
  isAdmin: boolean;
  banned: boolean;
}) {
  const t = useT();
  const router = useRouter();
  const { profile } = detail;

  const [showBan, setShowBan] = useState(false);
  const [showPromote, setShowPromote] = useState(false);
  const [confirmDemote, setConfirmDemote] = useState(false);
  const [busy, startTransition] = useTransition();

  const [banState, banAction, banPending] = useActionState(banUser, INITIAL);
  const [promoteState, promoteAction, promotePending] = useActionState(
    promoteToOperator,
    INITIAL,
  );

  // Server actions revalidate the list pages; this detail page refreshes
  // itself once an action lands so the badges and panels update in place.
  // Depends on the state OBJECTS (a new one per dispatch), not their .ok
  // booleans — a second success would leave the boolean unchanged and the
  // effect would never re-fire.
  useEffect(() => {
    if (banState.ok || promoteState.ok) {
      setShowBan(false);
      setShowPromote(false);
      router.refresh();
    }
  }, [banState, promoteState, router]);

  if (isSelf || isAdmin) {
    return (
      <Card>
        <CardContent className="p-5 text-sm text-muted-foreground">
          {isSelf
            ? t(
                "This is your own account, so there is nothing to moderate here.",
                "ይህ የራስዎ መለያ ነው፣ ስለዚህ እዚህ የሚቆጣጠሩት ነገር የለም።",
              )
            : t(
                "Admins can't be moderated from the dashboard.",
                "አስተዳዳሪዎችን ከዳሽቦርዱ መቆጣጠር አይቻልም።",
              )}
        </CardContent>
      </Card>
    );
  }

  return (
    <Card className="admin-card overflow-hidden">
      <div className="flex items-center gap-2 border-b border-border px-4 py-4 sm:px-5">
        <ShieldCheck className="admin-card__icon h-4 w-4 shrink-0 text-pitch" />
        <h2 className="text-base font-bold">
          {t("Admin actions", "የአስተዳዳሪ እርምጃዎች")}
        </h2>
      </div>
      <div className="grid gap-3 px-4 pb-5 pt-4 sm:px-5">
        {/* Promote / demote */}
        {profile.role === "player" && !banned && (
          <>
            <Button
              type="button"
              variant={showPromote ? "outline" : "default"}
              size="sm"
              onClick={() => setShowPromote((v) => !v)}
              className={cn(
                !showPromote &&
                  "shadow-[0_10px_22px_-12px_rgba(22,163,74,0.7)]",
              )}
            >
              <ShieldCheck className="h-4 w-4" />
              {t("Promote to field operator", "ወደ ሜዳ አንቀሳቃሽ ከፍ ያድርጉ")}
            </Button>
            {showPromote && (
              <form
                action={promoteAction}
                className="rounded-xl border border-border bg-muted/40 p-4"
              >
                <input type="hidden" name="user_id" value={profile.id} />
                {promoteState.error && (
                  <ActionError message={promoteState.error} />
                )}
                <Label htmlFor="promote-sub-city">
                  {t("Which sub city will they cover?", "የትኛውን ክፍለ ከተማ ይሸፍናሉ?")}
                </Label>
                <Select
                  id="promote-sub-city"
                  name="operator_sub_city"
                  required
                  defaultValue=""
                >
                  <option value="" disabled>
                    {t("Choose a sub city", "ክፍለ ከተማ ይምረጡ")}
                  </option>
                  {SUB_CITIES.map((s) => (
                    <option key={s} value={s}>
                      {s}
                    </option>
                  ))}
                </Select>
                <p className="mt-1.5 text-xs text-muted-foreground">
                  {t(
                    "They start as pending. Approve them from Field operators.",
                    "በመጠባበቅ ላይ ይጀምራሉ። ከሜዳ አንቀሳቃሾች ገጽ ያጽድቋቸው።",
                  )}
                </p>
                <div className="mt-3 flex gap-2">
                  <Button type="submit" size="sm" disabled={promotePending}>
                    {promotePending && (
                      <Loader2 className="h-4 w-4 animate-spin" />
                    )}
                    {t("Promote", "ከፍ ያድርጉ")}
                  </Button>
                  <Button
                    type="button"
                    size="sm"
                    variant="ghost"
                    onClick={() => setShowPromote(false)}
                  >
                    {t("Cancel", "ይቅር")}
                  </Button>
                </div>
              </form>
            )}
          </>
        )}

        {profile.role === "field_operator" && (
          <div>
            <Button
              type="button"
              variant="outline"
              size="sm"
              disabled={busy}
              className={cn(
                "w-full",
                confirmDemote &&
                  "border-red-300 text-red-700 hover:bg-red-50 dark:border-red-500/40 dark:text-red-300 dark:hover:bg-red-500/10",
              )}
              onClick={() => {
                if (!confirmDemote) {
                  setConfirmDemote(true);
                  return;
                }
                startTransition(async () => {
                  await demoteOperator(profile.id);
                  setConfirmDemote(false);
                  router.refresh();
                });
              }}
            >
              {busy ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <ShieldX className="h-4 w-4" />
              )}
              {confirmDemote
                ? t("Press again to confirm", "ለማረጋገጥ እንደገና ይጫኑ")
                : t("Demote to player", "ወደ ተጫዋች ዝቅ ያድርጉ")}
            </Button>
            <p className="mt-1.5 text-xs text-muted-foreground">
              {t(
                "Their fields become unassigned and their operator login rights end.",
                "ሜዳዎቻቸው ከመመደብ ይነሳሉ፣ የአንቀሳቃሽ መብታቸውም ያበቃል።",
              )}
            </p>
          </div>
        )}

        {/* Ban / lift ban */}
        {banned ? (
          <Button
            type="button"
            variant="outline"
            size="sm"
            disabled={busy}
            onClick={() =>
              startTransition(async () => {
                await unbanUser(profile.id);
                router.refresh();
              })
            }
          >
            {busy ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : (
              <Undo2 className="h-4 w-4" />
            )}
            {t("Lift ban", "እገዳን አንሳ")}
          </Button>
        ) : (
          <>
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => setShowBan((v) => !v)}
              className="border-red-300 text-red-700 hover:bg-red-50 dark:border-red-500/40 dark:text-red-300 dark:hover:bg-red-500/10"
            >
              <Ban className="h-4 w-4" /> {t("Ban this user", "ይህን ተጠቃሚ አግድ")}
            </Button>
            {showBan && (
              <form
                action={banAction}
                className="rounded-xl border border-border bg-muted/40 p-4"
              >
                <input type="hidden" name="user_id" value={profile.id} />
                {banState.error && <ActionError message={banState.error} />}
                <Label htmlFor="ban-reason">
                  {t("Why are they being banned?", "ለምን እየታገዱ ነው?")}
                </Label>
                <Textarea
                  id="ban-reason"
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
                  <Button type="submit" size="sm" disabled={banPending}>
                    {banPending && <Loader2 className="h-4 w-4 animate-spin" />}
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
          </>
        )}
      </div>
    </Card>
  );
}

function ActionError({ message }: { message: string }) {
  return (
    <div
      role="alert"
      className="mb-3 flex items-start gap-2 rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-700 dark:border-red-900/50 dark:bg-red-950/40 dark:text-red-300"
    >
      <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
      <span>{message}</span>
    </div>
  );
}

// ===========================================================================
// Comments
// ===========================================================================

function CommentGroup({
  title,
  empty,
  rows,
}: {
  title: string;
  empty: string;
  rows: {
    id: string;
    who: string;
    href?: string;
    score: number;
    comment: string;
    created_at: string;
  }[];
}) {
  return (
    <div>
      <h3 className="text-xs font-bold uppercase tracking-wide text-muted-foreground">
        {title}
      </h3>
      {rows.length > 0 ? (
        <div className="mt-2 grid gap-3">
          {rows.map((row) => (
            <div key={row.id} className="rounded-xl border border-border p-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                {row.href ? (
                  <Link
                    href={row.href}
                    className="text-sm font-semibold text-foreground hover:text-pitch"
                  >
                    {row.who}
                  </Link>
                ) : (
                  <p className="text-sm font-semibold">{row.who}</p>
                )}
                <Stars score={row.score} />
              </div>
              {row.comment.trim() ? (
                <p className="mt-1.5 text-sm text-muted-foreground">
                  “{row.comment}”
                </p>
              ) : null}
              <p className="mt-1 text-xs text-muted-foreground/70">
                {formatDateTime(row.created_at)}
              </p>
            </div>
          ))}
        </div>
      ) : (
        <p className="mt-2 text-sm text-muted-foreground">{empty}</p>
      )}
    </div>
  );
}

function Stars({ score }: { score: number }) {
  return (
    <span className="flex items-center gap-0.5" aria-label={`${score}/5`}>
      {[1, 2, 3, 4, 5].map((n) => (
        <Star
          key={n}
          className={cn(
            "h-3.5 w-3.5",
            n <= score
              ? "fill-amber-400 text-amber-400"
              : "text-muted-foreground/40",
          )}
        />
      ))}
    </span>
  );
}

// ===========================================================================
// Stories: tiles + admin viewer (with moderation delete)
// ===========================================================================

function StoryTile({
  story,
  index,
  onOpen,
}: {
  story: Story;
  index: number;
  onOpen: () => void;
}) {
  const t = useT();
  const expired =
    !story.is_highlight && new Date(story.expires_at).getTime() < Date.now();

  return (
    <button
      type="button"
      onClick={onOpen}
      style={{ animationDelay: `${index * 45}ms` }}
      className="admin-row-in flex w-20 shrink-0 flex-col items-center gap-1.5"
    >
      <span
        className={cn(
          "rounded-full p-[3px]",
          story.is_highlight
            ? "bg-gradient-to-tr from-amber-500 via-amber-300 to-yellow-200"
            : expired
              ? "bg-border"
              : "bg-gradient-to-tr from-pitch via-emerald-400 to-lime-300",
        )}
      >
        <span className="block overflow-hidden rounded-full border-2 border-background">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={story.image_url}
            alt={story.caption || t("Story", "ታሪክ")}
            className={cn("h-16 w-16 object-cover", expired && "opacity-60")}
          />
        </span>
      </span>
      <span className="text-xs text-muted-foreground">
        {story.is_highlight ? (
          <Star className="mx-auto h-3 w-3 fill-amber-400 text-amber-400" />
        ) : expired ? (
          t("Expired", "ጊዜው አልፏል")
        ) : (
          t("Live", "በቀጥታ")
        )}
      </span>
    </button>
  );
}

function AdminStoryViewer({
  stories,
  index,
  onIndex,
  onClose,
}: {
  stories: Story[];
  index: number;
  onIndex: (i: number) => void;
  onClose: () => void;
}) {
  const t = useT();
  const router = useRouter();
  const [deleting, setDeleting] = useState(false);
  const [deleteError, setDeleteError] = useState<string | null>(null);
  const story = stories[index];

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
      if (e.key === "ArrowRight" && index < stories.length - 1) onIndex(index + 1);
      if (e.key === "ArrowLeft" && index > 0) onIndex(index - 1);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [index, stories.length, onIndex, onClose]);

  // A failure message belongs to one story, not the whole session.
  useEffect(() => {
    setDeleteError(null);
  }, [index]);

  if (!story) return null;

  return (
    <div
      className="admin-overlay fixed inset-0 z-50 grid place-items-center bg-black/90 p-4"
      onClick={onClose}
    >
      <div
        className="admin-overlay__panel relative w-full max-w-sm overflow-hidden rounded-2xl bg-black"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="absolute right-2 top-2 z-10 flex gap-1.5">
          <button
            type="button"
            disabled={deleting}
            onClick={async () => {
              setDeleting(true);
              setDeleteError(null);
              try {
                const res = await deleteStoryAsAdmin(story.id);
                if (res.ok) {
                  router.refresh();
                  onClose();
                  return;
                }
                setDeleteError(
                  res.error ??
                    t("Could not remove the story.", "ታሪኩን ማስወገድ አልተቻለም።"),
                );
              } catch {
                setDeleteError(
                  t("Could not remove the story.", "ታሪኩን ማስወገድ አልተቻለም።"),
                );
              } finally {
                setDeleting(false);
              }
            }}
            title={t("Remove story (moderation)", "ታሪክ አስወግድ (ቁጥጥር)")}
            className="rounded-full bg-black/50 p-2 text-white hover:bg-red-600"
          >
            {deleting ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : (
              <Trash2 className="h-4 w-4" />
            )}
          </button>
          <button
            type="button"
            onClick={onClose}
            aria-label={t("Close", "ዝጋ")}
            className="rounded-full bg-black/50 p-2 text-white hover:bg-white/20"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {deleteError && (
          <p
            role="alert"
            className="absolute inset-x-3 top-14 z-10 rounded-lg bg-red-600/95 p-2.5 text-xs font-medium text-white"
          >
            {deleteError}
          </p>
        )}

        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src={story.image_url}
          alt={story.caption || t("Story", "ታሪክ")}
          className="max-h-[78vh] min-h-[240px] w-full object-contain"
        />

        {index > 0 && (
          <button
            type="button"
            aria-label={t("Previous story", "የቀደመ ታሪክ")}
            onClick={() => onIndex(index - 1)}
            className="absolute inset-y-0 left-0 z-[5] flex w-1/3 items-center justify-start p-2 text-white/40 hover:text-white"
          >
            <ChevronLeft className="h-7 w-7" />
          </button>
        )}
        {index < stories.length - 1 && (
          <button
            type="button"
            aria-label={t("Next story", "ቀጣይ ታሪክ")}
            onClick={() => onIndex(index + 1)}
            className="absolute inset-y-0 right-0 z-[5] flex w-1/3 items-center justify-end p-2 text-white/40 hover:text-white"
          >
            <ChevronRight className="h-7 w-7" />
          </button>
        )}

        <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/80 to-transparent p-4 pt-10">
          {story.caption && <p className="text-sm text-white">{story.caption}</p>}
          <p className="mt-1 flex items-center gap-1 text-xs text-white/60">
            {story.is_highlight ? (
              <>
                <Star className="h-3 w-3 fill-amber-400 text-amber-400" />
                {t("Highlight", "ማድመቂያ")}
              </>
            ) : (
              <>
                <Clock3 className="h-3 w-3" />
                {formatDateTime(story.created_at)}
              </>
            )}
          </p>
        </div>
      </div>
    </div>
  );
}

// ===========================================================================
// Avatar lightbox: the Telegram-style big frame, with save
// ===========================================================================

function AvatarLightbox({
  url,
  name,
  onClose,
}: {
  url: string;
  name: string;
  onClose: () => void;
}) {
  const t = useT();
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);

  const save = useCallback(async () => {
    setSaving(true);
    try {
      const res = await fetch(url);
      const blob = await res.blob();
      const objectUrl = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = objectUrl;
      a.download = `${name.trim().replace(/\s+/g, "-").toLowerCase() || "avatar"}.jpg`;
      a.click();
      URL.revokeObjectURL(objectUrl);
    } catch {
      // CORS or network refusal: fall back to opening it in a new tab.
      window.open(url, "_blank", "noopener");
    } finally {
      setSaving(false);
    }
  }, [url, name]);

  return (
    <div
      className="admin-overlay fixed inset-0 z-50 grid place-items-center bg-black/90 p-4"
      onClick={onClose}
    >
      <div
        className="admin-overlay__panel relative w-full max-w-lg"
        onClick={(e) => e.stopPropagation()}
      >
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src={url}
          alt={t(`${name}'s profile photo`, `የ${name} መገለጫ ፎቶ`)}
          className="max-h-[78vh] w-full rounded-2xl object-contain"
        />
        <div className="mt-3 flex items-center justify-between gap-2">
          <p className="min-w-0 truncate text-sm font-semibold text-white">
            {name}
          </p>
          <div className="flex gap-1.5">
            <button
              type="button"
              disabled={saving}
              onClick={save}
              className="flex items-center gap-1.5 rounded-full bg-white/10 px-3.5 py-2 text-sm font-semibold text-white hover:bg-white/20"
            >
              {saving ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <Download className="h-4 w-4" />
              )}
              {t("Save photo", "ፎቶ አስቀምጥ")}
            </button>
            <button
              type="button"
              onClick={onClose}
              aria-label={t("Close", "ዝጋ")}
              className="rounded-full bg-white/10 p-2.5 text-white hover:bg-white/20"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
