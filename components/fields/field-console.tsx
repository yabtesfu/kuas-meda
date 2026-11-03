import Link from "next/link";
import Image from "next/image";
import type { ComponentProps } from "react";
import { ArrowLeft, MapPin, MessageSquare, Navigation, Phone, Star, UserRound, Users } from "lucide-react";
import { GroupCard } from "@/components/group-card";
import { FieldReviews, OperatorFeedback } from "@/components/field-reviews";
import { BookingPanel } from "@/components/fields/booking-panel";
import { FieldLocationMap } from "@/components/fields/field-location-map";
import { ChromeBell, ChromeMenu } from "@/components/player/player-shell";
import { formatBirr, initials } from "@/lib/utils";
import { getServerT } from "@/lib/i18n-server";
import { isFieldBookable, fieldStatusMeta } from "@/lib/auth/roles";
import type {
  Field,
  FieldImage,
  FieldRatingWithPlayer,
  FieldSlot,
  GroupWithRelations,
  Profile,
} from "@/types/database";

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

/**
 * A field inside the player console, from the Field detail template: the
 * photo header with the back button and the status pill, the name over it
 * with the next open slot as a pitch blob, the three stats, the description,
 * then the slots and the operator beside the map, the reviews and the groups.
 */
export async function FieldConsole({
  field,
  operator,
  slots,
  images,
  reviews,
  groupsHere,
  canBook,
  canReview,
  myFieldReview,
  myOperatorReview,
  todayIso,
  pausedNote,
}: {
  field: Field;
  operator: Profile | null;
  /** This week's slots only. */
  slots: FieldSlot[];
  images: FieldImage[];
  reviews: FieldRatingWithPlayer[];
  groupsHere: GroupWithRelations[];
  canBook: boolean;
  canReview: boolean;
  myFieldReview: ComponentProps<typeof FieldReviews>["myReview"];
  myOperatorReview: ComponentProps<typeof OperatorFeedback>["myReview"];
  todayIso: string;
  pausedNote: string | null;
}) {
  const { lang, t } = await getServerT();
  const bookable = isFieldBookable(field.status);
  const statusMeta = fieldStatusMeta(field.status);
  const weekOpen = slots.filter((s) => s.status === "available").length;
  const nextOpen = slots
    .filter((s) => s.status === "available")
    .sort((a, b) => a.date.localeCompare(b.date) || a.start_time.localeCompare(b.start_time))[0];
  const hasCoords = field.latitude != null && field.longitude != null;
  const locale = lang === "am" ? "am-ET" : "en-US";
  const day = (iso: string, opts: Intl.DateTimeFormatOptions) =>
    new Date(`${iso}T12:00:00Z`).toLocaleDateString(locale, { ...opts, timeZone: "UTC" });
  const reviewers = reviews.map((r) => r.player?.full_name).filter((n): n is string => Boolean(n)).slice(0, 3);
  const cover = field.image_url ?? images[0]?.url ?? null;

  return (
    <div className="pk-fd">
      <section className="pk-fd__hero">
        <span aria-hidden className="pk-fd__media">
          {cover ? (
            <Image src={cover} alt="" fill priority sizes="(max-width: 1060px) 100vw, 1120px" className="pk-fd__photo object-cover" />
          ) : null}
          <span className="pk-fd__scrim" />
        </span>
        <div className="pk-fd__herobar">
          <Link href="/fields" className="pk-fd__glass" aria-label={t("All fields", "ሁሉም ሜዳዎች")}>
            <ArrowLeft className="h-[18px] w-[18px]" />
          </Link>
          <span className="pk-fd__chrome">
            <ChromeBell />
            <ChromeMenu />
          </span>
        </div>
        <span className="pk-fd__status">
          <i aria-hidden className={bookable ? "" : "is-off"} />
          {bookable ? t("Available", "ክፍት") : t(statusMeta.label, statusMeta.labelAm)} · {field.field_type}
        </span>
      </section>

      <div className="pk-fd__grid">
        <div className="pk-fd__main">
          <div className="pk-fd__head">
            <div className="min-w-0">
              <h1 className="pk-fd__name">{field.name}</h1>
              <p className="pk-fd__where">
                <MapPin className="h-3.5 w-3.5 flex-shrink-0" />
                {field.sub_city} · {field.location_name}
              </p>
              <div className="pk-fd__social">
                {reviewers.length > 0 && (
                  <span className="pk-stack pk-stack--sm" aria-hidden>
                    {reviewers.map((n, i) => (
                      <span key={i} className="pk-stack__i">
                        {initials(n)}
                      </span>
                    ))}
                  </span>
                )}
                <span>
                  {field.rating_count > 0 ? (
                    <>
                      <b>{field.rating.toFixed(1)}</b>{" "}
                      {t(`from ${field.rating_count} review${field.rating_count === 1 ? "" : "s"}`, `ከ${field.rating_count} ግምገማዎች`)}
                    </>
                  ) : (
                    t("No reviews yet", "እስካሁን ግምገማ የለም")
                  )}
                </span>
              </div>
            </div>
            <span className={`pk-fd__blob ${nextOpen && bookable ? "" : "is-off"}`}>
              {nextOpen && bookable ? (
                <>
                  <small>{day(nextOpen.date, { weekday: "short", month: "short", day: "numeric" })}</small>
                  <b>{nextOpen.start_time.slice(0, 5)}</b>
                </>
              ) : (
                <>
                  <small>{t("No open slot", "ክፍት ቦታ የለም")}</small>
                  <b>{t("this week", "በዚህ ሳምንት")}</b>
                </>
              )}
            </span>
          </div>

          <div className="pk-fd__stats">
            <div>
              <p>{field.field_type}</p>
              <p>{t("Type", "ዓይነት")}</p>
            </div>
            <div>
              <p className="is-green">{formatBirr(field.price_per_hour)}</p>
              <p>{t("Per hour", "በሰዓት")}</p>
            </div>
            <div>
              <p>{weekOpen}</p>
              <p>{t("Open slots", "ክፍት ቦታዎች")}</p>
            </div>
          </div>

          {field.description ? <p className="pk-fd__desc">{field.description}</p> : null}
          {pausedNote ? <p className="pk-fd__note">{pausedNote}</p> : null}

          {images.length > 1 && (
            <div className="pk-fd__thumbs">
              {images.slice(0, 6).map((img) => (
                <a key={img.id} href={img.url} target="_blank" rel="noopener" className="pk-fd__thumb">
                  <Image src={img.url} alt="" fill sizes="120px" className="object-cover" />
                </a>
              ))}
            </div>
          )}
        </div>

        <aside className="pk-fd__side">
          <BookingPanel
            console
            slots={slots}
            todayIso={todayIso}
            bookable={bookable}
            canBook={canBook}
            loginHref="/login"
            groups={groupsHere.filter((g) => g.slot_id).map((g) => ({
              slotId: g.slot_id as string,
              title: g.title,
              current: g.current_players,
              max: g.max_players,
            }))}
          />

          <section className="pk-card pk-fd__card">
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
                    <p className="m-0 truncate text-[0.9rem] font-bold text-[var(--pk-ink-2)]">{operator.full_name}</p>
                    <p className="m-0 text-[0.75rem] text-[var(--pk-faint)]">{t("Field operator", "የሜዳ አንቀሳቃሽ")}</p>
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
                  <OperatorFeedback operator={operator} fieldId={field.id} canReview={canReview} myReview={myOperatorReview} />
                </div>
              </>
            ) : (
              <p className="m-0 text-[0.85rem] text-[var(--pk-faint)]">
                {t("No operator has been assigned to this pitch yet.", "ለዚህ ሜዳ እስካሁን አንቀሳቃሽ አልተመደበም")}
              </p>
            )}
          </section>
        </aside>

        <div className="pk-fd__more">
          {hasCoords ? (
            <section className="pk-card pk-fd__card">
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

          <section className="pk-card pk-fd__card">
            <div className="pk-card__head pk-card__head--between">
              <div>
                <span className="pk-card__icon">
                  <MessageSquare className="h-3.5 w-3.5" />
                </span>
                <div>
                  <h2 className="pk-card__title">{t("What players say", "ተጫዋቾች ምን ይላሉ")}</h2>
                  <p className="pk-card__desc">
                    {field.rating_count > 0
                      ? t(`${field.rating.toFixed(1)} from ${field.rating_count} ratings`, `ከ${field.rating_count} ደረጃዎች ${field.rating.toFixed(1)}`)
                      : t("No ratings yet", "እስካሁን ደረጃ የለም")}
                  </p>
                </div>
              </div>
              <span className="pk-card__meta">{reviews.length}</span>
            </div>

            {reviews.length > 0 ? (
              <div className="grid gap-2.5">
                {reviews.map((review) => (
                  <div key={review.id} className="rounded-[1rem] border border-[var(--pk-line)] bg-[var(--pk-input)] px-4 py-3.5">
                    <div className="flex items-center gap-2.5">
                      <span className="grid h-9 w-9 shrink-0 place-items-center rounded-full bg-[var(--pk-active)] text-[0.75rem] font-bold text-[var(--pk-green)]">
                        {initials(review.player?.full_name ?? "?")}
                      </span>
                      <div className="min-w-0 flex-1">
                        <p className="m-0 truncate text-[0.85rem] font-bold text-[var(--pk-ink-2)]">
                          {review.player?.full_name ?? t("Player", "ተጫዋች")}
                        </p>
                        <p className="m-0 text-[0.72rem] text-[var(--pk-faint)]">
                          {new Date(review.created_at).toLocaleDateString(lang === "am" ? "am-ET" : "en-GB", {
                            day: "numeric",
                            month: "short",
                            year: "numeric",
                            timeZone: "Africa/Addis_Ababa",
                          })}
                        </p>
                      </div>
                      <PkStars score={review.score} size={12} />
                    </div>
                    {review.comment ? (
                      <p className="m-0 mt-2.5 text-[0.85rem] leading-[1.55] text-[var(--pk-muted)]">{review.comment}</p>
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
            {canReview ? (
              <div
                className={`mt-4 border-t border-[var(--pk-line)] pt-4 [&>div>div:last-child]:hidden [&>div]:mt-0 [&_h2]:hidden [&>div>div:not(:first-child)]:rounded-none [&>div>div:not(:first-child)]:border-0 [&>div>div:not(:first-child)]:bg-transparent [&>div>div:not(:first-child)]:shadow-none [&>div>div:not(:first-child)>div]:p-0 ${EMBEDDED_FORM_SKIN}`}
              >
                <FieldReviews fieldId={field.id} reviews={[]} canReview myReview={myFieldReview} />
              </div>
            ) : null}
          </section>

          {groupsHere.length > 0 ? (
            <section className="pk-card pk-fd__card">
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
      </div>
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
