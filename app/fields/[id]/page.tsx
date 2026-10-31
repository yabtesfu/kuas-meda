import Link from "next/link";
import { notFound } from "next/navigation";
import type { Metadata } from "next";
import { GroupCard } from "@/components/group-card";
import { FieldReviews, OperatorFeedback } from "@/components/field-reviews";
import { FieldGallery } from "@/components/field-gallery";
import { BookingPanel } from "@/components/fields/booking-panel";
import { FieldLocationMap } from "@/components/fields/field-location-map";
import { FieldConsole } from "@/components/fields/field-console";
import { formatBirr, initials } from "@/lib/utils";
import { getServerT } from "@/lib/i18n-server";
import { isFieldBookable, fieldStatusMeta } from "@/lib/auth/roles";
import { todayInAddis, WEEK_LENGTH, addDays } from "@/lib/fields/availability";
import {
  getFieldById,
  getFieldDetail,
  getMyFieldReview,
  getMyOperatorReview,
} from "@/lib/data/fields";
import { getOpenGroupsForField } from "@/lib/data/groups";
import { getUserWithProfile } from "@/lib/auth/get-user";
import { getConsoleCounts } from "@/lib/data/player";
import { PlayerShell } from "@/components/player/player-shell";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ id: string }>;
}): Promise<Metadata> {
  const { id } = await params;
  const field = await getFieldById(id);
  return { title: field ? field.name : "Field" };
}

const PAUSED_NOTE: Record<string, string> = {
  out_of_service:
    "Under maintenance. The operator has paused bookings on this pitch. It will open again once they mark it available.",
  under_construction:
    "This pitch is still being built and is not accepting bookings yet.",
  booked:
    "This pitch is block booked and not accepting new bookings right now.",
};
const PAUSED_NOTE_AM: Record<string, string> = {
  out_of_service:
    "በጥገና ላይ ነው። አስተዳዳሪው በዚህ ሜዳ ላይ ቦታ ማስያዝን አቁሟል። ክፍት መሆኑን ሲያመለክቱ እንደገና ይከፈታል።",
  under_construction:
    "ይህ ሜዳ ገና በግንባታ ላይ ነው እና እስካሁን ቦታ ማስያዝ አይቀበልም።",
  booked:
    "ይህ ሜዳ ሙሉ በሙሉ ተይዟል እና አሁን አዲስ ቦታ ማስያዝ አይቀበልም።",
};

export default async function FieldDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const { t, lang } = await getServerT();

  // Public: guests may view the field; booking requires a player account.
  const { user, profile } = await getUserWithProfile();

  const detail = await getFieldDetail(id);
  if (!detail) notFound();

  const { field, operator, slots, images, reviews } = detail;
  const groupsHere = await getOpenGroupsForField(field.id);
  const bookable = isFieldBookable(field.status);
  const statusMeta = fieldStatusMeta(field.status);
  const isPlayer = profile?.role === "player";
  const canBook = Boolean(user) && isPlayer;

  const [myFieldReview, myOperatorReview] = await Promise.all([
    isPlayer && user ? getMyFieldReview(field.id, user.id) : Promise.resolve(null),
    isPlayer && user && operator
      ? getMyOperatorReview(operator.id, user.id)
      : Promise.resolve(null),
  ]);

  // Only this week's slots reach the booking panel; the query returns the
  // field's whole published history.
  const todayIso = todayInAddis();
  const lastIso = addDays(todayIso, WEEK_LENGTH - 1);
  const weekSlots = slots.filter((s) => s.date >= todayIso && s.date <= lastIso);
  const weekOpen = weekSlots.filter((s) => s.status === "available").length;

  const pausedNote = bookable ? null : PAUSED_NOTE[field.status] ?? statusMeta.label;
  const hasCoords = field.latitude != null && field.longitude != null;

  // A player arrived here from their rail, so they stay inside the console and
  // the page drops its own page level gutters to the shell's main padding.
  const inConsole = profile?.role === "player";

  const body = (
    <div className={`km-fields ${inConsole ? "km-fields--embedded" : ""}`}>
      <section
        className={
          inConsole ? "" : "mx-auto max-w-[1440px] px-[clamp(16px,3vw,36px)] pb-16 pt-[22px]"
        }
      >
        <Link
          href="/fields"
          className="inline-flex items-center gap-1.5 py-1.5 pr-2.5 text-[13px] font-semibold text-[hsl(var(--kmf-muted))] no-underline hover:text-[hsl(var(--kmf-ink))]"
        >
          <ArrowLeft className="h-3.5 w-3.5" />
          {t("All fields", "ሁሉም ሜዳዎች")}
        </Link>

        {/* A grid, so on a phone the booking rail follows the field's facts and
            comes before the map, the reviews and the groups. */}
        <div className="mt-3.5 grid items-start gap-[26px] lg:grid-cols-[minmax(0,1.65fr)_minmax(340px,1fr)]">
          {/* ---- the field ---- */}
          <div className="min-w-0">
            <FieldGallery
              name={field.name}
              cover={field.image_url}
              images={images}
              badge={field.field_type}
            />

            <div className="mt-[18px] flex flex-wrap items-center gap-2.5">
              {bookable ? (
                <span className="rounded-full bg-pitch/15 px-[11px] py-1 text-[11.5px] font-bold text-pitch dark:text-[#4ade80]">
                  {t("Available", "ክፍት")}
                </span>
              ) : (
                <span className="rounded-full bg-[hsl(var(--kmf-amber-bg))] px-[11px] py-1 text-[11.5px] font-bold text-[var(--kmf-amber)]">
                  {statusMeta.label}
                </span>
              )}
              {field.rating_count > 0 ? (
                <span className="flex items-center gap-1">
                  <Stars score={field.rating} size={13} />
                  <span className="text-[13px] font-bold">{field.rating.toFixed(1)}</span>
                  <span className="text-[12px] text-[hsl(var(--kmf-faint))]">
                    ({field.rating_count})
                  </span>
                </span>
              ) : null}
            </div>

            <h1 className="m-0 mt-2.5 text-[clamp(26px,3vw,34px)] font-bold leading-[1.1] tracking-[-0.02em]">
              {field.name}
            </h1>
            <p className="m-0 mt-2 text-[14px] text-[hsl(var(--kmf-muted))]">
              <a
                href={
                  hasCoords
                    ? `https://maps.google.com/?q=${field.latitude},${field.longitude}`
                    : `https://maps.google.com/?q=${encodeURIComponent(`${field.location_name}, ${field.sub_city}, ${field.city}`)}`
                }
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 underline decoration-[hsl(var(--kmf-line))] underline-offset-4 hover:text-pitch dark:hover:text-[#4ade80]"
              >
                <PinIcon className="h-3.5 w-3.5" />
                {field.location_name}, {field.sub_city}, {field.city}
              </a>
            </p>

            {field.description ? (
              <p className="m-0 mt-3.5 max-w-[640px] text-[14.5px] leading-[1.6] text-[hsl(var(--kmf-muted))]">
                {field.description}
              </p>
            ) : null}

            {pausedNote ? (
              <p className="m-0 mt-4 flex max-w-[640px] items-start gap-2.5 rounded-[14px] border border-[hsl(var(--kmf-amber-line))]/25 bg-[hsl(var(--kmf-amber-bg))]/50 px-[15px] py-[13px] text-[13px] leading-[1.55] text-[var(--kmf-amber)]">
                <InfoIcon className="mt-0.5 h-[15px] w-[15px] shrink-0" />
                <span>{pausedNote}</span>
              </p>
            ) : null}

            <div className="mt-5 grid gap-2.5 [grid-template-columns:repeat(auto-fit,minmax(140px,1fr))]">
              <Stat label={t("Price / hour", "ዋጋ / ሰዓት")} value={formatBirr(field.price_per_hour)} accent />
              <Stat label={t("Monthly / player", "ወርሃዊ / ተጫዋች")} value={formatBirr(field.monthly_fee_per_player)} />
              <Stat label={t("Field type", "የሜዳ ዓይነት")} value={field.field_type} />
              <Stat label={t("Open this week", "በዚህ ሳምንት ክፍት")} value={`${weekOpen} ${t("slots", "ሰዓቶች")}`} />
            </div>

          </div>

          {/* ---- booking rail ---- */}
          <aside className="min-w-0 lg:sticky lg:top-[76px] lg:col-start-2 lg:row-span-2">
            {!canBook && bookable ? (
              <Link href="/login" className="km-btn km-btn-split mb-3 w-full justify-between">
                {t("Login to book", "ለማስያዝ ይግቡ")}
                <span className="km-chip" aria-hidden>→</span>
              </Link>
            ) : null}
            <BookingPanel
              slots={weekSlots}
              todayIso={todayIso}
              bookable={bookable}
              canBook={canBook}
              loginHref="/login"
            />

            <div className="mt-3.5 rounded-[20px] border border-[hsl(var(--kmf-line))] bg-[hsl(var(--kmf-card))] p-[17px]">
              <h2 lang="tr" className="m-0 text-[13px] font-bold uppercase tracking-[0.03em]">
                {t("Managed by", "የሚተዳደረው በ")}
              </h2>
              {operator ? (
                <>
                  <div className="mt-[11px] flex items-center gap-[11px]">
                    <span className="grid h-[42px] w-[42px] place-items-center rounded-full border border-[hsl(var(--kmf-line))] bg-navy text-[14px] font-bold text-white">
                      {initials(operator.full_name)}
                    </span>
                    <div>
                      <p className="m-0 text-[14px] font-bold">{operator.full_name}</p>
                      <p className="m-0 mt-px text-[12px] text-[hsl(var(--kmf-faint))]">
                        {t("Field operator", "የሜዳ አስተዳዳሪ")}
                      </p>
                    </div>
                  </div>
                  {operator.rating_count > 0 ? (
                    <div className="mt-2.5 flex items-center gap-1.5">
                      <Stars score={operator.rating} size={12} />
                      <span className="text-[12.5px] font-semibold text-[hsl(var(--kmf-muted))]">
                        {operator.rating.toFixed(1)} ({operator.rating_count})
                      </span>
                    </div>
                  ) : null}
                  {operator.phone_number ? (
                    <p className="m-0 mt-[11px] flex items-center gap-[7px] text-[13px] text-[hsl(var(--kmf-muted))]">
                      <PhoneIcon className="h-[13px] w-[13px]" />
                      {operator.phone_number}
                    </p>
                  ) : null}
                  <OperatorFeedback
                    operator={operator}
                    fieldId={field.id}
                    canReview={Boolean(isPlayer && user)}
                    myReview={myOperatorReview}
                  />
                </>
              ) : (
                <p className="m-0 mt-[11px] text-[13px] text-[hsl(var(--kmf-faint))]">
                  {t(
                    "No operator has been assigned to this pitch yet.",
                    "ለዚህ ሜዳ እስካሁን አስተዳዳሪ አልተመደበም",
                  )}
                </p>
              )}
            </div>
          </aside>

          {/* ---- map, reviews and groups ---- */}
          <div className="min-w-0 lg:col-start-1">
            {hasCoords ? (
              <>
                <h2 lang="tr" className="m-0 flex items-center gap-2 text-[16px] font-bold uppercase tracking-[0.03em]">
                  <PinIcon className="h-[17px] w-[17px] text-pitch-light" />
                  {t("Location", "አካባቢ")}
                </h2>
                <div className="km-map-in relative mt-3 h-[280px] overflow-hidden rounded-2xl border border-[hsl(var(--kmf-line))] bg-[hsl(var(--kmf-inner))]">
                  <FieldLocationMap
                    ariaLabel={`${field.name} on the map`}
                    field={{
                      id: field.id,
                      lat: field.latitude as number,
                      lng: field.longitude as number,
                      name: field.name,
                      sub: `${field.sub_city} · ${formatBirr(field.price_per_hour)}`,
                      label: "",
                      tone: bookable ? "open" : "paused",
                    }}
                  />
                </div>
              </>
            ) : null}

            <h2 lang="tr" className="m-0 mt-[30px] text-[16px] font-bold uppercase tracking-[0.03em]">
              {t("What players say", "ተጫዋቾች ምን ይላሉ")}
            </h2>
            {reviews.length > 0 ? (
              <div className="mt-3 grid gap-3 [grid-template-columns:repeat(auto-fill,minmax(270px,1fr))]">
                {reviews.map((review) => (
                  <div
                    key={review.id}
                    className="rounded-2xl border border-[hsl(var(--kmf-line))] bg-[hsl(var(--kmf-card))] p-[15px]"
                  >
                    <div className="flex items-center gap-2.5">
                      <span className="grid h-[34px] w-[34px] place-items-center rounded-full border border-[hsl(var(--kmf-line))] bg-navy text-[12px] font-bold text-white">
                        {initials(review.player?.full_name ?? "?")}
                      </span>
                      <div>
                        <p className="m-0 text-[13.5px] font-bold">
                          {review.player?.full_name ?? t("Player", "ተጫዋች")}
                        </p>
                        <p className="m-0 mt-px text-[11.5px] text-[hsl(var(--kmf-faint))]">
                          {new Date(review.created_at).toLocaleDateString("en-GB", {
                            day: "numeric", month: "short", year: "numeric",
                          })}
                        </p>
                      </div>
                    </div>
                    <span className="mt-2.5 flex gap-px">
                      <Stars score={review.score} size={12} />
                    </span>
                    {review.comment ? (
                      <p className="m-0 mt-2.5 text-[13px] leading-[1.55] text-[hsl(var(--kmf-muted))]">
                        {review.comment}
                      </p>
                    ) : null}
                  </div>
                ))}
              </div>
            ) : (
              <p className="m-0 mt-3 text-[13.5px] text-[hsl(var(--kmf-faint))]">
                {t("No reviews yet. Be the first after your game.", "እስካሁን ግምገማ የለም። ከጨዋታዎ በኋላ የመጀመሪያው ይሁኑ")}
              </p>
            )}

            {/* The review form lives in the existing reviews component. Only
                players who can actually leave one see it. */}
            {isPlayer && user ? (
              <div className="mt-6">
                <FieldReviews
                  fieldId={field.id}
                  reviews={[]}
                  canReview
                  myReview={myFieldReview}
                />
              </div>
            ) : null}

            {groupsHere.length > 0 ? (
              <>
                <h2 lang="tr" className="m-0 mt-[30px] text-[16px] font-bold uppercase tracking-[0.03em]">
                  {t("Groups on this field", "በዚህ ሜዳ ያሉ ቡድኖች")}
                </h2>
                <div className="mt-3 grid gap-4 sm:grid-cols-2">
                  {groupsHere.map((g) => (
                    <GroupCard key={g.id} group={g} />
                  ))}
                </div>
              </>
            ) : null}
          </div>
        </div>
      </section>
    </div>
  );

  // Players get the same data on the template's screen. The guest body above
  // is left alone so a signed out visitor sees nothing different.
  const consoleNote = bookable
    ? null
    : PAUSED_NOTE[field.status]
      ? t(PAUSED_NOTE[field.status], PAUSED_NOTE_AM[field.status] ?? statusMeta.labelAm)
      : t(statusMeta.label, statusMeta.labelAm);

  if (inConsole && user && profile) {
    const { duesOwed, notifCount, friendRequests } = await getConsoleCounts(user.id);
    return (
      <PlayerShell
        profile={profile}
        duesOwed={duesOwed}
        notifCount={notifCount}
        friendRequests={friendRequests}
        title={field.name}
        titleAm={field.name}
      >
        <FieldConsole
          field={field}
          operator={operator}
          slots={weekSlots}
          images={images}
          reviews={reviews}
          groupsHere={groupsHere}
          canBook={canBook}
          canReview={Boolean(isPlayer && user)}
          myFieldReview={myFieldReview}
          myOperatorReview={myOperatorReview}
          todayIso={todayIso}
          pausedNote={consoleNote}
        />
      </PlayerShell>
    );
  }
  return body;
}

/* -------------------------------------------------------------------------- */

function Stat({
  label, value, accent,
}: {
  label: string;
  value: string;
  accent?: boolean;
}) {
  return (
    <div className="rounded-[14px] border border-[hsl(var(--kmf-line))] px-3.5 py-[13px]">
      <p className="m-0 text-[10.5px] uppercase tracking-[0.1em] text-[hsl(var(--kmf-faint))]">
        {label}
      </p>
      <p className={`m-0 mt-[5px] text-[17px] font-bold ${accent ? "text-pitch-light" : ""}`}>
        {value}
      </p>
    </div>
  );
}

function Stars({ score, size }: { score: number; size: number }) {
  const filled = Math.round(score);
  return (
    <>
      {[1, 2, 3, 4, 5].map((i) => (
        <svg
          key={i}
          width={size}
          height={size}
          viewBox="0 0 24 24"
          fill={i <= filled ? "var(--kmf-star)" : "none"}
          stroke={i <= filled ? "var(--kmf-star)" : "hsl(var(--kmf-dim))"}
          strokeWidth={1.6}
          aria-hidden
        >
          <path d="M11.525 2.295a.53.53 0 0 1 .95 0l2.31 4.679a2.12 2.12 0 0 0 1.595 1.16l5.166.756a.53.53 0 0 1 .294.904l-3.736 3.638a2.12 2.12 0 0 0-.611 1.878l.882 5.14a.53.53 0 0 1-.771.56l-4.618-2.428a2.12 2.12 0 0 0-1.973 0L6.396 21.01a.53.53 0 0 1-.77-.56l.881-5.139a2.12 2.12 0 0 0-.611-1.879L2.16 9.795a.53.53 0 0 1 .294-.906l5.165-.755a2.12 2.12 0 0 0 1.597-1.16z" />
        </svg>
      ))}
    </>
  );
}

/* ---- icons ---- */
const s2 = { fill: "none", strokeWidth: 2, strokeLinecap: "round" as const, strokeLinejoin: "round" as const };

function ArrowLeft({ className }: { className?: string }) {
  return <svg viewBox="0 0 24 24" className={className} stroke="currentColor" {...s2} aria-hidden><path d="m12 19-7-7 7-7" /><path d="M19 12H5" /></svg>;
}
function PinIcon({ className }: { className?: string }) {
  return <svg viewBox="0 0 24 24" className={className} stroke="currentColor" {...s2} aria-hidden><path d="M20 10c0 4.993-5.539 10.193-7.399 11.799a1 1 0 0 1-1.202 0C9.539 20.193 4 14.993 4 10a8 8 0 0 1 16 0" /><circle cx="12" cy="10" r="3" /></svg>;
}
function InfoIcon({ className }: { className?: string }) {
  return <svg viewBox="0 0 24 24" className={className} stroke="currentColor" {...s2} aria-hidden><circle cx="12" cy="12" r="10" /><path d="M12 16v-4M12 8h.01" /></svg>;
}
function PhoneIcon({ className }: { className?: string }) {
  return <svg viewBox="0 0 24 24" className={className} stroke="currentColor" {...s2} aria-hidden><path d="M13.832 16.568a1 1 0 0 0 1.213-.303l.355-.465A2 2 0 0 1 17 15h3a2 2 0 0 1 2 2v3a2 2 0 0 1-2 2A18 18 0 0 1 2 4a2 2 0 0 1 2-2h3a2 2 0 0 1 2 2v3a2 2 0 0 1-.8 1.6l-.468.351a1 1 0 0 0-.292 1.233 14 14 0 0 0 6.392 6.384" /></svg>;
}
