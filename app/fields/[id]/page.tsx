import Link from "next/link";
import { notFound } from "next/navigation";
import type { Metadata } from "next";
import {
  ChevronLeft,
  Info,
  MapPin,
  MessageSquare,
  Navigation,
  Phone,
  Plus,
  Star,
  UserRound,
  Users,
} from "lucide-react";
import { GroupCard } from "@/components/group-card";
import { FieldReviews, OperatorFeedback } from "@/components/field-reviews";
import { FieldGallery } from "@/components/field-gallery";
import { BookingPanel } from "@/components/fields/booking-panel";
import { FieldLocationMap } from "@/components/fields/field-location-map";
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
import { PlayerShell, PlayerPageHead } from "@/components/player/player-shell";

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

// The shared review forms keep their own primitives, so these descendant rules
// pull them onto the console tokens without changing what guests see.
const EMBEDDED_FORM_SKIN = [
  "[&>div>div:first-child>button]:border-[var(--pk-line-2)]",
  "[&>div>div:first-child>button]:bg-[var(--pk-card)]",
  "[&>div>div:first-child>button]:text-[var(--pk-ink)]",
  "[&_form]:rounded-[1rem] [&_form]:border [&_form]:border-[var(--pk-line)]",
  "[&_form]:bg-[var(--pk-input)] [&_form]:p-4",
  "[&_label]:text-[0.78rem] [&_label]:font-semibold [&_label]:text-[var(--pk-muted)]",
  "[&_label_span]:text-[var(--pk-faint)]",
  "[&_textarea]:rounded-[0.75rem] [&_textarea]:border-[var(--pk-line-2)]",
  "[&_textarea]:bg-[var(--pk-card)] [&_textarea]:text-[var(--pk-ink)]",
  "[&_label+input]:rounded-[0.75rem] [&_label+input]:border-[var(--pk-line-2)]",
  "[&_label+input]:bg-[var(--pk-card)] [&_label+input]:text-[var(--pk-ink)]",
].join(" ");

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
            <p className="m-0 mt-2 flex items-center gap-1.5 text-[14px] text-[hsl(var(--kmf-muted))]">
              <PinIcon className="h-3.5 w-3.5" />
              {field.location_name}, {field.sub_city}, {field.city}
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

  // Players get the same data on the artboard's cards. The guest body above is
  // left alone so a signed out visitor sees nothing different.
  const openShare = weekSlots.length > 0 ? Math.round((weekOpen / weekSlots.length) * 100) : 0;
  const consoleNote = bookable
    ? null
    : PAUSED_NOTE[field.status]
      ? t(PAUSED_NOTE[field.status], PAUSED_NOTE_AM[field.status] ?? statusMeta.labelAm)
      : t(statusMeta.label, statusMeta.labelAm);
  const reviewDate = (iso: string) =>
    new Date(iso).toLocaleDateString(lang === "am" ? "am-ET" : "en-GB", {
      day: "numeric", month: "short", year: "numeric",
    });

  const consoleBody = (
    <>
      <PlayerPageHead
        title={field.name}
        actions={
          <>
            <Link href="/fields" className="pk-ghostbtn">
              <ChevronLeft className="h-3.5 w-3.5" />
              {t("All fields", "ሁሉም ሜዳዎች")}
            </Link>
            <Link href="/groups/create" className="pk-ghostbtn">
              <Plus className="h-3.5 w-3.5" />
              {t("Start a group", "ቡድን ይጀምሩ")}
            </Link>
          </>
        }
      />

      <div className="grid gap-5 lg:grid-cols-[minmax(0,1.65fr)_minmax(320px,1fr)]">
        <div className="grid min-w-0 content-start gap-5">
          <FieldGallery
            name={field.name}
            cover={field.image_url}
            images={images}
            badge={field.field_type}
          />

          <section className="pk-card">
            <div className="flex flex-wrap items-center gap-2">
              {bookable ? (
                <span className="pk-badge pk-badge--success">{t("Available", "ክፍት")}</span>
              ) : (
                <span className="pk-badge pk-badge--warning">
                  {t(statusMeta.label, statusMeta.labelAm)}
                </span>
              )}
              <span className="pk-badge pk-badge--muted">{field.field_type}</span>
              {field.rating_count > 0 ? (
                <span className="inline-flex items-center gap-1.5 text-[0.8rem]">
                  <PkStars score={field.rating} size={13} />
                  <span className="font-bold text-[var(--pk-ink-2)]">{field.rating.toFixed(1)}</span>
                  <span className="text-[var(--pk-faint)]">({field.rating_count})</span>
                </span>
              ) : null}
            </div>

            <p className="m-0 mt-3.5 flex items-center gap-1.5 text-[0.85rem] text-[var(--pk-muted)]">
              <MapPin className="h-3.5 w-3.5 shrink-0 text-[var(--pk-green)]" />
              {field.location_name}, {field.sub_city}, {field.city}
            </p>

            {field.description ? (
              <p className="m-0 mt-3 max-w-[640px] text-[0.9rem] leading-[1.6] text-[var(--pk-muted)]">
                {field.description}
              </p>
            ) : null}

            {consoleNote ? (
              <p className="m-0 mt-4 flex items-start gap-2.5 rounded-[0.75rem] border border-amber-400/40 bg-amber-400/10 px-3.5 py-2.5 text-[0.8rem] leading-[1.55] text-amber-700 dark:text-amber-300">
                <Info className="mt-0.5 h-[15px] w-[15px] shrink-0" />
                <span>{consoleNote}</span>
              </p>
            ) : null}

            <div className="mt-5 grid grid-cols-2 gap-3 sm:grid-cols-4">
              <ConsoleStat
                label={t("Price / hour", "ዋጋ / ሰዓት")}
                value={formatBirr(field.price_per_hour)}
                accent
              />
              <ConsoleStat
                label={t("Monthly / player", "ወርሃዊ / ተጫዋች")}
                value={formatBirr(field.monthly_fee_per_player)}
              />
              <ConsoleStat label={t("Field type", "የሜዳ ዓይነት")} value={field.field_type} />
              <ConsoleStat
                label={t("Open this week", "በዚህ ሳምንት ክፍት")}
                value={`${weekOpen} ${t("slots", "ሰዓቶች")}`}
                /* Strip: the share of this week's published slots still open. */
                fill={openShare}
              />
            </div>
          </section>

          {hasCoords ? (
            <section className="pk-card">
              <div className="pk-card__head pk-card__head--between">
                <div>
                  <span className="pk-card__icon">
                    <MapPin className="h-3.5 w-3.5" />
                  </span>
                  <div>
                    <h2 className="pk-card__title">{t("Location", "አካባቢ")}</h2>
                    <p className="pk-card__desc">
                      {field.location_name}, {field.sub_city}
                    </p>
                  </div>
                </div>
                <a
                  href={`https://maps.google.com/?q=${field.latitude},${field.longitude}`}
                  target="_blank"
                  rel="noopener"
                  className="pk-ghostbtn"
                >
                  <Navigation className="h-3.5 w-3.5" />
                  {t("Directions", "አቅጣጫ")}
                </a>
              </div>
              <div className="km-fields km-fields--embedded relative h-[280px] overflow-hidden rounded-[1rem] border border-[var(--pk-line)] bg-[var(--pk-input)]">
                <FieldLocationMap
                  ariaLabel={t(`${field.name} on the map`, `${field.name} በካርታ ላይ`)}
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
            </section>
          ) : null}

          <section className="pk-card">
            <div className="pk-card__head pk-card__head--between">
              <div>
                <span className="pk-card__icon">
                  <MessageSquare className="h-3.5 w-3.5" />
                </span>
                <div>
                  <h2 className="pk-card__title">{t("What players say", "ተጫዋቾች ምን ይላሉ")}</h2>
                  <p className="pk-card__desc">
                    {field.rating_count > 0
                      ? t(
                          `${field.rating.toFixed(1)} from ${field.rating_count} ratings`,
                          `ከ${field.rating_count} ደረጃዎች ${field.rating.toFixed(1)}`,
                        )
                      : t("No ratings yet", "እስካሁን ደረጃ የለም")}
                  </p>
                </div>
              </div>
              <span className="pk-card__meta">{reviews.length}</span>
            </div>

            {reviews.length > 0 ? (
              <div className="grid gap-2.5">
                {reviews.map((review) => (
                  <div
                    key={review.id}
                    className="rounded-[1rem] border border-[var(--pk-line)] bg-[var(--pk-input)] px-4 py-3.5"
                  >
                    <div className="flex items-center gap-2.5">
                      <span className="grid h-9 w-9 shrink-0 place-items-center rounded-full bg-[var(--pk-active)] text-[0.75rem] font-bold text-[var(--pk-green)]">
                        {initials(review.player?.full_name ?? "?")}
                      </span>
                      <div className="min-w-0 flex-1">
                        <p className="m-0 truncate text-[0.85rem] font-bold text-[var(--pk-ink-2)]">
                          {review.player?.full_name ?? t("Player", "ተጫዋች")}
                        </p>
                        <p className="m-0 text-[0.72rem] text-[var(--pk-faint)]">
                          {reviewDate(review.created_at)}
                        </p>
                      </div>
                      <PkStars score={review.score} size={12} />
                    </div>
                    {review.comment ? (
                      <p className="m-0 mt-2.5 text-[0.85rem] leading-[1.55] text-[var(--pk-muted)]">
                        {review.comment}
                      </p>
                    ) : null}
                  </div>
                ))}
              </div>
            ) : (
              <div className="pk-empty pk-empty--soft">
                <p>{t("No reviews yet. Be the first after your game.", "እስካሁን ግምገማ የለም። ከጨዋታዎ በኋላ የመጀመሪያው ይሁኑ")}</p>
              </div>
            )}

            {/* The form lives in the shared reviews component. Its own heading
                and empty list are hidden here because the card above already
                draws both. */}
            {user ? (
              <div
                className={`mt-4 border-t border-[var(--pk-line)] pt-4 [&>div>div:last-child]:hidden [&>div]:mt-0 [&_h2]:hidden [&>div>div:not(:first-child)]:rounded-none [&>div>div:not(:first-child)]:border-0 [&>div>div:not(:first-child)]:bg-transparent [&>div>div:not(:first-child)]:shadow-none [&>div>div:not(:first-child)>div]:p-0 ${EMBEDDED_FORM_SKIN}`}
              >
                <FieldReviews
                  fieldId={field.id}
                  reviews={[]}
                  canReview
                  myReview={myFieldReview}
                />
              </div>
            ) : null}
          </section>

          {groupsHere.length > 0 ? (
            <section className="pk-card">
              <div className="pk-card__head pk-card__head--between">
                <div>
                  <span className="pk-card__icon">
                    <Users className="h-3.5 w-3.5" />
                  </span>
                  <div>
                    <h2 className="pk-card__title">{t("Groups on this field", "በዚህ ሜዳ ያሉ ቡድኖች")}</h2>
                    <p className="pk-card__desc">
                      {t("Open groups still looking for players here", "እዚህ አሁንም ተጫዋቾችን የሚፈልጉ ክፍት ቡድኖች")}
                    </p>
                  </div>
                </div>
                <span className="pk-card__meta">{groupsHere.length}</span>
              </div>
              <div className="grid gap-4 sm:grid-cols-2">
                {groupsHere.map((g) => (
                  <GroupCard key={g.id} group={g} />
                ))}
              </div>
            </section>
          ) : null}
        </div>

        <aside className="grid min-w-0 content-start gap-5 lg:sticky lg:top-6 lg:self-start">
          {/* The panel keeps its field tokens, so it stays inside a km-fields
              scope; the card outside owns the border and the padding. */}
          <section className="pk-card km-fields km-fields--embedded [&>div>h2]:text-[0.95rem] [&>div>h2]:normal-case [&>div>h2]:tracking-normal [&>div>h2]:text-[var(--pk-ink-2)] [&>div]:border-0 [&>div]:bg-transparent [&>div]:p-0">
            <BookingPanel
              slots={weekSlots}
              todayIso={todayIso}
              bookable={bookable}
              canBook={canBook}
              loginHref="/login"
            />
          </section>

          <section className="pk-card">
            <div className="pk-card__head">
              <span className="pk-card__icon">
                <UserRound className="h-3.5 w-3.5" />
              </span>
              <div>
                <h2 className="pk-card__title">{t("Managed by", "የሚተዳደረው በ")}</h2>
                <p className="pk-card__desc">
                  {t("Approves every request on this pitch", "በዚህ ሜዳ ላይ እያንዳንዱን ጥያቄ ያጸድቃል")}
                </p>
              </div>
            </div>
            {operator ? (
              <>
                <div className="flex items-center gap-3">
                  <span className="grid h-11 w-11 shrink-0 place-items-center rounded-full bg-[var(--pk-active)] text-[0.9rem] font-bold text-[var(--pk-green)]">
                    {initials(operator.full_name)}
                  </span>
                  <div className="min-w-0">
                    <p className="m-0 truncate text-[0.9rem] font-bold text-[var(--pk-ink-2)]">
                      {operator.full_name}
                    </p>
                    <p className="m-0 text-[0.75rem] text-[var(--pk-faint)]">
                      {t("Field operator", "የሜዳ አስተዳዳሪ")}
                    </p>
                  </div>
                </div>
                {operator.rating_count > 0 ? (
                  <div className="mt-3 flex items-center gap-1.5">
                    <PkStars score={operator.rating} size={12} />
                    <span className="text-[0.8rem] font-semibold text-[var(--pk-muted)]">
                      {operator.rating.toFixed(1)} ({operator.rating_count})
                    </span>
                  </div>
                ) : null}
                {operator.phone_number ? (
                  <a
                    href={`tel:${operator.phone_number}`}
                    className="mt-3 inline-flex items-center gap-2 text-[0.85rem] text-[var(--pk-muted)] no-underline hover:text-[var(--pk-green)]"
                  >
                    <Phone className="h-3.5 w-3.5" />
                    {operator.phone_number}
                  </a>
                ) : null}
                <div className={`[&>div]:border-[var(--pk-line)] ${EMBEDDED_FORM_SKIN}`}>
                  <OperatorFeedback
                    operator={operator}
                    fieldId={field.id}
                    canReview={Boolean(user)}
                    myReview={myOperatorReview}
                  />
                </div>
              </>
            ) : (
              <p className="m-0 text-[0.85rem] text-[var(--pk-faint)]">
                {t(
                  "No operator has been assigned to this pitch yet.",
                  "ለዚህ ሜዳ እስካሁን አስተዳዳሪ አልተመደበም",
                )}
              </p>
            )}
          </section>
        </aside>
      </div>
    </>
  );

  if (inConsole && user && profile) {
    const { duesOwed, notifCount } = await getConsoleCounts(user.id);
    return (
      <PlayerShell
        profile={profile}
        duesOwed={duesOwed}
        notifCount={notifCount}
        title={field.name}
        titleAm={field.name}
      >
        {consoleBody}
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

/* ---- console helpers ---- */

function ConsoleStat({
  label, value, accent, fill,
}: {
  label: string;
  value: string;
  accent?: boolean;
  /** Percentage for the thin strip under the value. */
  fill?: number;
}) {
  return (
    <div className="rounded-[1rem] border border-[var(--pk-line)] bg-[var(--pk-input)] px-3.5 py-3">
      <p className="m-0 text-[0.62rem] font-bold uppercase tracking-[0.12em] text-[var(--pk-faint)]">
        {label}
      </p>
      <p className={`m-0 mt-1 text-[1.05rem] font-extrabold ${accent ? "text-[var(--pk-green)]" : "text-[var(--pk-ink-2)]"}`}>
        {value}
      </p>
      {fill != null ? (
        <div className="mt-2 h-1 overflow-hidden rounded-full bg-[var(--pk-track)]">
          <div
            className="h-full rounded-full bg-[var(--pk-green)]"
            style={{ width: `${Math.max(0, Math.min(100, fill))}%` }}
          />
        </div>
      ) : null}
    </div>
  );
}

function PkStars({ score, size }: { score: number; size: number }) {
  const filled = Math.round(score);
  return (
    <span className="inline-flex gap-px" aria-hidden>
      {[1, 2, 3, 4, 5].map((i) => (
        <Star
          key={i}
          size={size}
          strokeWidth={1.6}
          className={i <= filled ? "fill-amber-400 text-amber-400" : "text-[var(--pk-dim)]"}
        />
      ))}
    </span>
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
