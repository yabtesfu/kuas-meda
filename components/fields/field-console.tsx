import Link from "next/link";
import Image from "next/image";
import type { ComponentProps } from "react";
import { ArrowLeft, CalendarClock, MapPin, MessageSquare, Navigation, ShieldCheck, Star, Users } from "lucide-react";
import { GroupCard } from "@/components/group-card";
import { FieldReviews, OperatorFeedback } from "@/components/field-reviews";
import { BookingPanel } from "@/components/fields/booking-panel";
import { FieldLocationMap } from "@/components/fields/field-location-map";
import { ChromeBell } from "@/components/player/player-shell";
import { formatBirr, hasPrice, initials } from "@/lib/utils";
import { getServerT } from "@/lib/i18n-server";
import { takesOnlinePayment } from "@/lib/data/payments";
import { isFieldBookable, fieldStatusMeta } from "@/lib/auth/roles";
import type {
  Field,
  FieldImage,
  FieldRatingWithPlayer,
  FieldSlot,
  GroupWithRelations,
  Profile,
} from "@/types/database";
import { fieldPlace } from "@/lib/locations";

// The shared review forms keep their own primitives, so these descendant rules
// pull their fields onto the console tokens without changing what guests see.
const FORM_FIELDS_SKIN = [
  "[&_form]:rounded-[1rem] [&_form]:border [&_form]:border-[var(--pk-line)]",
  "[&_form]:bg-[var(--pk-input)] [&_form]:p-4",
  "[&_label]:text-[0.78rem] [&_label]:font-semibold [&_label]:text-[var(--pk-muted)]",
  "[&_label_span]:text-[var(--pk-faint)]",
  "[&_textarea]:rounded-[0.75rem] [&_textarea]:border-[var(--pk-line-2)]",
  "[&_textarea]:bg-[var(--pk-card)] [&_textarea]:text-[var(--pk-ink)]",
  "[&_label+input]:rounded-[0.75rem] [&_label+input]:border-[var(--pk-line-2)]",
  "[&_label+input]:bg-[var(--pk-card)] [&_label+input]:text-[var(--pk-ink)]",
].join(" ");
// The field review form's own toggle buttons as well.
const EMBEDDED_FORM_SKIN = [
  "[&>div>div:first-child>button]:border-[var(--pk-line-2)]",
  "[&>div>div:first-child>button]:bg-[var(--pk-card)]",
  "[&>div>div:first-child>button]:text-[var(--pk-ink)]",
  FORM_FIELDS_SKIN,
].join(" ");

/**
 * A field inside the player console: the photo with the back button and the
 * status pill, the name under it beside the next open hour, the three stats,
 * the description, then the day strip and slots, the operator, the map, the
 * reviews and the groups.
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
  /** The slots from today up to eight weeks ahead. */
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
  const payOnline = canBook && (await takesOnlinePayment(field.id));
  const bookable = isFieldBookable(field.status);
  const statusMeta = fieldStatusMeta(field.status);
  const weekEnd = new Date(Date.parse(`${todayIso}T12:00:00Z`) + 6 * 86_400_000).toISOString().slice(0, 10);
  const weekOpen = slots.filter((s) => s.status === "available" && s.date <= weekEnd).length;
  const nextOpen = slots
    .filter((s) => s.status === "available")
    .sort((a, b) => a.date.localeCompare(b.date) || a.start_time.localeCompare(b.start_time))[0];
  const addOne = (iso: string) => new Date(Date.parse(`${iso}T12:00:00Z`) + 86_400_000).toISOString().slice(0, 10);
  const hasCoords = field.latitude != null && field.longitude != null;
  const locale = "en-US";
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
          <Link href="/fields" className="pk-fd__glass" aria-label={t("All fields")}>
            <ArrowLeft className="h-[18px] w-[18px]" />
          </Link>
          <span className="pk-fd__chrome">
            <ChromeBell />
          </span>
        </div>
        <span className="pk-fd__status">
          <i aria-hidden className={bookable ? "" : "is-off"} />
          {bookable ? t("Available") : t(statusMeta.label)} · {field.field_type}
        </span>
      </section>

      <div className="pk-fd__grid">
        <div className="pk-fd__main">
          <div className="pk-fd__head">
            <div className="min-w-0">
              <h1 className="pk-fd__name">{field.name}</h1>
              <p className="pk-fd__where">
                <MapPin className="h-3.5 w-3.5 flex-shrink-0" />
                {fieldPlace(field)} · {field.location_name}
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
                      {t(`from ${field.rating_count} review${field.rating_count === 1 ? "" : "s"}`)}
                    </>
                  ) : (
                    t("No reviews yet")
                  )}
                </span>
              </div>
            </div>
            {nextOpen && bookable ? (
              <a href={`#day-${nextOpen.date}`} className="pk-fd__next">
                <span className="pk-fd__nextic" aria-hidden>
                  <CalendarClock className="h-[18px] w-[18px]" strokeWidth={1.8} />
                </span>
                <span className="pk-fd__nexttext">
                  <small>{t("Next open hour")}</small>
                  <span>
                    <b>{nextOpen.start_time.slice(0, 5)}</b>
                    {nextOpen.date === todayIso
                      ? t("Today")
                      : nextOpen.date === addOne(todayIso)
                        ? t("Tomorrow")
                        : day(nextOpen.date, { weekday: "short", month: "short", day: "numeric" })}
                  </span>
                </span>
              </a>
            ) : (
              <span className="pk-fd__next is-off">
                <span className="pk-fd__nextic" aria-hidden>
                  <CalendarClock className="h-[18px] w-[18px]" strokeWidth={1.8} />
                </span>
                <span className="pk-fd__nexttext">
                  <small>{t("Next open hour")}</small>
                  <span>{bookable ? t("None listed yet") : t("Paused")}</span>
                </span>
              </span>
            )}
          </div>

          <div className="pk-fd__stats">
            <div>
              <p>{field.field_type}</p>
              <p>{t("Type")}</p>
            </div>
            <div>
              <p className="is-green">{hasPrice(field.price_per_hour) ? formatBirr(field.price_per_hour) : t("Not listed yet")}</p>
              <p>{t("Per hour")}</p>
            </div>
            <div>
              <p>{weekOpen}</p>
              <p>{t("Open this week")}</p>
            </div>
          </div>

          {field.description ? <p className="pk-fd__desc">{field.description}</p> : null}
          {pausedNote ? <p className="pk-fd__note">{pausedNote}</p> : null}
          {!hasPrice(field.price_per_hour) ? <p className="pk-fd__note">{t("This pitch isn't on Kuas Meda yet: its price, pitch size and hours are still to be confirmed.")}</p> : null}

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
            payOnline={payOnline}
            loginHref="/login"
            groups={groupsHere.filter((g) => g.slot_id).map((g) => ({
              slotId: g.slot_id as string,
              title: g.title,
              current: g.current_players,
              max: g.max_players,
            }))}
          />

          <section className="pk-card pk-fd__card pk-op" aria-labelledby="pk-op-title">
            <h2 id="pk-op-title" className="pk-op__title">{t("Managed by")}</h2>
            {operator ? (
              <>
                <div className="pk-op__who">
                  <span className="pk-op__avatar" aria-hidden>
                    {initials(operator.full_name)}
                  </span>
                  <span className="pk-op__id">
                    <b>{operator.full_name}</b>
                    <span>{t("Field operator")}</span>
                  </span>
                  {operator.rating_count > 0 ? (
                    <span className="pk-op__score" aria-label={t(`Rated ${operator.rating.toFixed(1)} from ${operator.rating_count} players`)}>
                      <Star className="h-3.5 w-3.5" aria-hidden />
                      {operator.rating.toFixed(1)}
                      <small>({operator.rating_count})</small>
                    </span>
                  ) : null}
                </div>
                <p className="pk-op__note">
                  <ShieldCheck className="h-4 w-4" aria-hidden />
                  {t("Approves every request on this pitch")}
                </p>
                <div className={FORM_FIELDS_SKIN}>
                  <OperatorFeedback console operator={operator} fieldId={field.id} canReview={canReview} myReview={myOperatorReview} />
                </div>
              </>
            ) : (
              <p className="pk-op__none">{t("No operator has been assigned to this pitch yet.")}</p>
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
                    <h2 className="pk-card__title">{t("Location")}</h2>
                    <p className="pk-card__desc">
                      {field.location_name}, {fieldPlace(field)}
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
                  {t("Directions")}
                </a>
              </div>
              <div className="km-fields km-fields--embedded relative h-[280px] overflow-hidden rounded-[1rem] border border-[var(--pk-line)] bg-[var(--pk-input)]">
                <FieldLocationMap
                  ariaLabel={t(`${field.name} on the map`)}
                  field={{
                    id: field.id,
                    lat: field.latitude as number,
                    lng: field.longitude as number,
                    name: field.name,
                    sub: hasPrice(field.price_per_hour) ? `${fieldPlace(field)} · ${formatBirr(field.price_per_hour)}` : fieldPlace(field),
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
                  <h2 className="pk-card__title">{t("What players say")}</h2>
                  <p className="pk-card__desc">
                    {field.rating_count > 0
                      ? t(`${field.rating.toFixed(1)} from ${field.rating_count} ratings`)
                      : t("No ratings yet")}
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
                          {review.player?.full_name ?? t("Player")}
                        </p>
                        <p className="m-0 text-[0.72rem] text-[var(--pk-faint)]">
                          {new Date(review.created_at).toLocaleDateString("en-GB", {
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
                <p>{t("No reviews yet. Be the first after your game.")}</p>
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
                    <h2 className="pk-card__title">{t("Groups on this field")}</h2>
                    <p className="pk-card__desc">
                      {t("Open groups still looking for players here")}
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
