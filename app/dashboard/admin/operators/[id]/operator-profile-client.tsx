"use client";

import Link from "next/link";
import { useState, useTransition } from "react";
import {
  ArrowLeft,
  ArrowUpRight,
  Building2,
  Check,
  ImageIcon,
  Loader2,
  MapPin,
  Pause,
  Phone,
  Play,
  ShieldAlert,
  ShieldCheck,
  Star,
  X,
} from "lucide-react";
import { Reveal } from "@/components/reveal";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { AvatarLightbox, Stars } from "@/components/admin/profile-media";
import {
  OperatorStatusBadge,
  AccountStatusBadge,
} from "@/components/status-badges";
import { useT } from "@/lib/i18n";
import { cn, formatShortDate, initials } from "@/lib/utils";
import type { OperatorDetail } from "@/lib/data/admin";
import { changeOperatorEmail, setOperatorStatus, demoteOperator } from "../../actions";

export default function OperatorProfileClient({
  detail,
}: {
  detail: OperatorDetail;
}) {
  const t = useT();
  const { profile, fields, posts, reviews, openReports } = detail;

  const [avatarOpen, setAvatarOpen] = useState(false);
  const [postIndex, setPostIndex] = useState<number | null>(null);

  const banned = profile.account_status === "banned";

  return (
    <>
      <Button asChild variant="ghost" size="sm" className="mb-4 -ml-2">
        <Link href="/dashboard/admin/operators">
          <ArrowLeft /> {t("All operators", "ሁሉም አንቀሳቃሾች")}
        </Link>
      </Button>

      <div className="grid items-start gap-5 lg:grid-cols-[336px_minmax(0,1fr)]">
        {/* ------------------------------------------------------------- */}
        {/* Left: identity, fields, admin actions                          */}
        {/* ------------------------------------------------------------- */}
        <div className="flex min-w-0 flex-col gap-5">
          <Reveal className="reveal-pop">
            <Card
              className={cn(
                "admin-card overflow-hidden",
                banned && "border-red-300 dark:border-red-500/40",
              )}
            >
              <CardContent className="p-5 text-center sm:p-6">
                {/* Avatar: tap to see it full size, Telegram style. */}
                {profile.avatar_url ? (
                  <button
                    type="button"
                    onClick={() => setAvatarOpen(true)}
                    aria-label={t("View profile photo", "የመገለጫ ፎቶ ይመልከቱ")}
                    className="group mx-auto block rounded-full border-2 border-dashed border-pitch/50 p-1.5 outline-none transition-colors hover:border-pitch focus-visible:ring-2 focus-visible:ring-pitch"
                  >
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src={profile.avatar_url}
                      alt=""
                      className="h-24 w-24 rounded-full object-cover transition-transform group-hover:scale-105 sm:h-28 sm:w-28"
                    />
                  </button>
                ) : (
                  <span className="mx-auto grid h-24 w-24 place-items-center rounded-full border-2 border-dashed border-pitch/50 bg-gradient-to-br from-[#3BBE74] to-[#149049] text-3xl font-bold text-white sm:h-28 sm:w-28">
                    {initials(profile.full_name)}
                  </span>
                )}

                <h1 className="mt-4 break-words text-xl font-extrabold tracking-tight">
                  {profile.full_name}
                </h1>
                {profile.username && (
                  <p className="mt-0.5 text-sm text-muted-foreground">
                    @{profile.username}
                  </p>
                )}

                <div className="mt-2.5 flex flex-wrap items-center justify-center gap-1.5">
                  <Badge variant="muted">
                    <ShieldCheck className="h-3 w-3" />
                    {t("Field operator", "የሜዳ አንቀሳቃሽ")}
                  </Badge>
                  <OperatorStatusBadge status={profile.operator_status} />
                  {banned && <AccountStatusBadge status={profile.account_status} />}
                </div>

                <p className="mt-3 flex flex-wrap items-center justify-center gap-x-2 gap-y-1 text-sm text-muted-foreground">
                  {profile.operator_sub_city && (
                    <span className="flex items-center gap-1">
                      <MapPin className="h-3.5 w-3.5" />
                      {t(
                        `Covers ${profile.operator_sub_city}`,
                        `${profile.operator_sub_city} ይሸፍናሉ`,
                      )}
                    </span>
                  )}
                  {profile.phone_number && (
                    <span className="flex items-center gap-1">
                      <Phone className="h-3.5 w-3.5" />
                      {profile.phone_number}
                    </span>
                  )}
                </p>
                <p className="mt-1 text-sm text-muted-foreground">
                  {t(
                    `Operator since ${formatShortDate(profile.created_at)}`,
                    `ከ${formatShortDate(profile.created_at)} ጀምሮ አንቀሳቃሽ`,
                  )}
                </p>

                <div className="mt-3 flex items-center justify-center gap-2">
                  <Stars score={profile.rating} />
                  {profile.rating_count > 0 ? (
                    <>
                      <span className="text-sm font-bold">
                        {profile.rating.toFixed(1)}
                      </span>
                      <span className="text-xs text-muted-foreground">
                        {t(
                          `${profile.rating_count} review${profile.rating_count > 1 ? "s" : ""}`,
                          `${profile.rating_count} ግምገማዎች`,
                        )}
                      </span>
                    </>
                  ) : (
                    <span className="text-xs text-muted-foreground">
                      {t("No reviews yet", "እስካሁን ግምገማ የለም")}
                    </span>
                  )}
                </div>

                {openReports > 0 && (
                  <Link
                    href="/dashboard/admin/reports"
                    className="mt-4 flex items-center justify-center gap-2 rounded-lg border border-red-200 bg-red-50 p-2.5 text-sm font-semibold text-red-700 hover:bg-red-100 dark:border-red-500/30 dark:bg-red-500/10 dark:text-red-300 dark:hover:bg-red-500/20"
                  >
                    <ShieldAlert className="h-4 w-4 shrink-0" />
                    {t(
                      `${openReports} open dispute${openReports > 1 ? "s" : ""}`,
                      `${openReports} ክፍት አለመግባባቶች`,
                    )}
                    <ArrowUpRight className="h-3.5 w-3.5" />
                  </Link>
                )}

                {banned && profile.ban_reason && (
                  <p className="mt-4 rounded-lg border border-red-200 bg-red-50 p-3 text-left text-sm text-red-700 dark:border-red-500/30 dark:bg-red-500/10 dark:text-red-300">
                    <span className="font-semibold">
                      {t("Ban reason", "የእገዳ ምክንያት")}:
                    </span>{" "}
                    {profile.ban_reason}
                  </p>
                )}
              </CardContent>
            </Card>
          </Reveal>

          {/* Fields they run */}
          <Reveal delay={70} className="reveal-pop">
            <Card className="admin-card overflow-hidden">
              <div className="flex items-center gap-2 border-b border-border px-4 py-4 sm:px-5">
                <Building2 className="admin-card__icon h-4 w-4 shrink-0 text-pitch" />
                <h2 className="text-[0.95rem] font-bold">
                  {t("Fields they run", "የሚያንቀሳቅሷቸው ሜዳዎች")}
                </h2>
                <Badge variant="muted" className="ml-auto">
                  {fields.length}
                </Badge>
              </div>
              {fields.length > 0 ? (
                <ul className="divide-y divide-border">
                  {fields.map((f) => (
                    <li key={f.id}>
                      <Link
                        href="/dashboard/admin/fields"
                        className="admin-listrow flex items-center justify-between gap-2 px-4 py-3 hover:bg-muted/50 sm:px-5"
                      >
                        <span className="min-w-0">
                          <span className="block truncate text-sm font-semibold">
                            {f.name}
                          </span>
                          <span className="block truncate text-xs text-muted-foreground">
                            {f.sub_city}
                          </span>
                        </span>
                        {f.total_slots > 0 && (
                          <Badge
                            variant={f.open_slots === 0 ? "navy" : "default"}
                            className="shrink-0"
                          >
                            {f.open_slots === 0
                              ? t("All booked", "ሁሉም ተይዘዋል")
                              : t(`${f.open_slots} open`, `${f.open_slots} ክፍት`)}
                          </Badge>
                        )}
                      </Link>
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="px-4 py-5 text-sm text-muted-foreground sm:px-5">
                  {t(
                    "No fields assigned yet. Assign one from the Fields screen.",
                    "እስካሁን የተመደበ ሜዳ የለም። ከሜዳዎች ገጽ ይመድቡ።",
                  )}
                </p>
              )}
            </Card>
          </Reveal>

          <Reveal delay={110} className="reveal-pop">
            <ModerationCard profile={detail.profile} email={detail.email} />
          </Reveal>
        </div>

        {/* ------------------------------------------------------------- */}
        {/* Right: bio, posts, reviews                                     */}
        {/* ------------------------------------------------------------- */}
        <div className="flex min-w-0 flex-col gap-5">
          {/* Bio */}
          <Reveal delay={40} className="reveal-pop">
            <Card className="admin-card overflow-hidden">
              <CardContent className="p-4 sm:p-5">
                <h2 className="text-[0.95rem] font-bold">{t("Bio", "መግለጫ")}</h2>
                <p
                  className={cn(
                    "mt-2 text-sm leading-relaxed [text-wrap:pretty]",
                    profile.bio?.trim()
                      ? "text-muted-foreground"
                      : "text-muted-foreground/70",
                  )}
                >
                  {profile.bio?.trim() ||
                    t(
                      "This operator has not written a bio yet.",
                      "ይህ አንቀሳቃሽ እስካሁን መግለጫ አልጻፈም።",
                    )}
                </p>
              </CardContent>
            </Card>
          </Reveal>

          {/* Posts */}
          <Reveal delay={90} className="reveal-pop">
            <Card className="admin-card overflow-hidden">
              <div className="flex items-center gap-2 border-b border-border px-4 py-4 sm:px-5">
                <ImageIcon className="admin-card__icon h-4 w-4 shrink-0 text-pitch" />
                <h2 className="text-[0.95rem] font-bold">{t("Posts", "ልጥፎች")}</h2>
                <Badge variant="muted" className="ml-auto">
                  {posts.length}
                </Badge>
              </div>
              {posts.length > 0 ? (
                <div className="grid gap-3 p-4 [grid-template-columns:repeat(auto-fill,minmax(132px,1fr))] sm:p-5">
                  {posts.map((post, i) => (
                    <button
                      key={post.id}
                      type="button"
                      onClick={() => setPostIndex(i)}
                      className="admin-row-in group overflow-hidden rounded-xl border border-border bg-muted text-left outline-none focus-visible:ring-2 focus-visible:ring-pitch"
                      style={{ animationDelay: `${Math.min(i * 45, 270)}ms` }}
                    >
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img
                        src={post.image_url}
                        alt={post.caption || t("Post", "ልጥፍ")}
                        className="aspect-[4/5] w-full object-cover transition-transform group-hover:scale-105"
                      />
                      {post.caption && (
                        <span className="block truncate px-2 py-1.5 text-xs text-muted-foreground">
                          {post.caption}
                        </span>
                      )}
                    </button>
                  ))}
                </div>
              ) : (
                <div className="m-4 grid place-items-center rounded-xl border border-dashed border-border px-4 py-10 text-center sm:m-5">
                  <ImageIcon className="h-6 w-6 text-muted-foreground/50" />
                  <p className="mt-2 text-sm font-semibold">
                    {t("No posts yet", "እስካሁን ልጥፍ የለም")}
                  </p>
                  <p className="mt-0.5 text-xs text-muted-foreground">
                    {t(
                      "Pitch and match photos this operator posts will show up here.",
                      "ይህ አንቀሳቃሽ የሚለጥፋቸው የሜዳ እና የጨዋታ ፎቶዎች እዚህ ይታያሉ።",
                    )}
                  </p>
                </div>
              )}
            </Card>
          </Reveal>

          {/* Reviews */}
          <Reveal delay={140} className="reveal-pop">
            <Card className="admin-card overflow-hidden">
              <div className="flex items-center gap-2 border-b border-border px-4 py-4 sm:px-5">
                <Star className="admin-card__icon h-4 w-4 shrink-0 fill-amber-400 text-amber-400" />
                <h2 className="text-[0.95rem] font-bold">
                  {t("Reviews from players", "ከተጫዋቾች የተሰጡ ግምገማዎች")}
                </h2>
                <Badge variant="muted" className="ml-auto">
                  {reviews.length}
                </Badge>
              </div>
              {reviews.length > 0 ? (
                <div className="grid gap-3 p-4 sm:p-5">
                  {reviews.map((r, i) => (
                    <div
                      key={r.id}
                      className="admin-row-in rounded-xl border border-border p-3.5"
                      style={{ animationDelay: `${Math.min(i * 45, 270)}ms` }}
                    >
                      <div className="flex items-center gap-2.5">
                        {r.player?.avatar_url ? (
                          // eslint-disable-next-line @next/next/no-img-element
                          <img
                            src={r.player.avatar_url}
                            alt=""
                            className="h-8 w-8 shrink-0 rounded-full object-cover"
                          />
                        ) : (
                          <span className="grid h-8 w-8 shrink-0 place-items-center rounded-full bg-[rgba(34,197,94,0.12)] text-[0.65rem] font-bold text-pitch">
                            {initials(r.player?.full_name ?? "?")}
                          </span>
                        )}
                        {r.player ? (
                          <Link
                            href={`/dashboard/admin/users/${r.player.id}`}
                            className="min-w-0 flex-1 truncate text-sm font-semibold hover:text-pitch"
                          >
                            {r.player.full_name}
                          </Link>
                        ) : (
                          <span className="min-w-0 flex-1 truncate text-sm font-semibold text-muted-foreground">
                            {t("Deleted account", "የተሰረዘ መለያ")}
                          </span>
                        )}
                        <Stars score={r.score} />
                      </div>
                      {r.comment?.trim() && (
                        <p className="mt-2 text-sm leading-relaxed [text-wrap:pretty]">
                          {r.comment}
                        </p>
                      )}
                      <p className="mt-1.5 text-xs text-muted-foreground">
                        {formatShortDate(r.created_at)}
                      </p>
                    </div>
                  ))}
                </div>
              ) : (
                <p className="px-4 py-5 text-sm text-muted-foreground sm:px-5">
                  {t(
                    "No player has reviewed this operator yet.",
                    "እስካሁን ማንም ተጫዋች ይህን አንቀሳቃሽ አልገመገመም።",
                  )}
                </p>
              )}
            </Card>
          </Reveal>
        </div>
      </div>

      {avatarOpen && profile.avatar_url && (
        <AvatarLightbox
          url={profile.avatar_url}
          name={profile.full_name}
          onClose={() => setAvatarOpen(false)}
        />
      )}
      {postIndex !== null && posts[postIndex] && (
        <AvatarLightbox
          url={posts[postIndex].image_url}
          name={posts[postIndex].caption || profile.full_name}
          onClose={() => setPostIndex(null)}
        />
      )}
    </>
  );
}

// ===========================================================================
// Admin actions
// ===========================================================================

function ModerationCard({
  profile,
  email,
}: {
  profile: OperatorDetail["profile"];
  email: string | null;
}) {
  const t = useT();
  const [busy, startTransition] = useTransition();
  const [draftEmail, setDraftEmail] = useState(email ?? "");
  const [emailNote, setEmailNote] = useState<{ ok: boolean; text: string } | null>(null);
  const emailUnchanged =
    draftEmail.trim().toLowerCase() === (email ?? "").toLowerCase() || !draftEmail.trim();

  const saveEmail = () => {
    setEmailNote(null);
    startTransition(async () => {
      const res = await changeOperatorEmail(profile.id, draftEmail);
      setEmailNote(
        res.ok
          ? { ok: true, text: t("Email updated. It signs in with the new address now.", "ኢሜይል ዘምኗል። አሁን በአዲሱ አድራሻ ይገባል።") }
          : { ok: false, text: res.error ?? t("Could not update the email.", "ኢሜይሉን ማዘመን አልተቻለም።") },
      );
    });
  };

  return (
    <Card className="admin-card overflow-hidden">
      <div className="flex items-center gap-2 border-b border-border px-4 py-4 sm:px-5">
        <ShieldCheck className="admin-card__icon h-4 w-4 shrink-0 text-pitch" />
        <h2 className="text-[0.95rem] font-bold">
          {t("Admin actions", "የአስተዳዳሪ እርምጃዎች")}
        </h2>
        {busy && <Loader2 className="ml-auto h-4 w-4 animate-spin" />}
      </div>
      <div className="grid gap-2 px-4 pb-4 pt-3.5 sm:px-5">
        <div className="mb-1.5">
          <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
            {t("Sign in email", "የመግቢያ ኢሜይል")}
          </p>
          <div className="mt-1.5 flex gap-2">
            <Input
              type="email"
              value={draftEmail}
              onChange={(e) => setDraftEmail(e.target.value)}
              placeholder={email ?? t("No service role key", "የአገልግሎት ቁልፍ የለም")}
              disabled={busy || email === null}
            />
            <Button
              variant="outline"
              disabled={busy || emailUnchanged || email === null}
              onClick={saveEmail}
            >
              {t("Update", "አዘምን")}
            </Button>
          </div>
          {emailNote && (
            <p
              className={cn(
                "mt-1.5 text-xs font-semibold",
                emailNote.ok ? "text-pitch" : "text-red-500",
              )}
            >
              {emailNote.text}
            </p>
          )}
          <p className="mt-1 text-xs text-muted-foreground">
            {t(
              "Changes immediately, no confirmation link. Tell the operator before switching it.",
              "ወዲያውኑ ይቀየራል፣ የማረጋገጫ አገናኝ የለም። ከመቀየርዎ በፊት ለአንቀሳቃሹ ይንገሩ።",
            )}
          </p>
        </div>
        {profile.operator_status !== "approved" && (
          <Button
            disabled={busy}
            onClick={() =>
              startTransition(() => setOperatorStatus(profile.id, "approved"))
            }
          >
            <Check /> {t("Approve operator", "አንቀሳቃሽ አጽድቅ")}
          </Button>
        )}
        {profile.operator_status === "pending" && (
          <Button
            variant="outline"
            disabled={busy}
            onClick={() =>
              startTransition(() => setOperatorStatus(profile.id, "rejected"))
            }
          >
            <X /> {t("Reject", "አትቀበል")}
          </Button>
        )}
        {profile.operator_status === "approved" && (
          <Button
            variant="outline"
            disabled={busy}
            onClick={() =>
              startTransition(() => setOperatorStatus(profile.id, "suspended"))
            }
          >
            <Pause /> {t("Suspend", "አግድ")}
          </Button>
        )}
        {profile.operator_status === "suspended" && (
          <Button
            variant="outline"
            disabled={busy}
            onClick={() =>
              startTransition(() => setOperatorStatus(profile.id, "approved"))
            }
          >
            <Play /> {t("Reinstate", "መልስ")}
          </Button>
        )}
        <Button
          variant="ghost"
          disabled={busy}
          onClick={() => {
            if (
              confirm(
                t(
                  `Demote ${profile.full_name} to a player? Their fields will be left unassigned.`,
                  `${profile.full_name} ወደ ተጫዋችነት ይመለስ? ሜዳዎቻቸው ያለተመዳቢ ይቀራሉ።`,
                ),
              )
            ) {
              startTransition(() => demoteOperator(profile.id));
            }
          }}
        >
          {t("Demote to player", "ወደ ተጫዋች አውርድ")}
        </Button>
      </div>
    </Card>
  );
}
