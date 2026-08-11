import Link from "next/link";
import { notFound } from "next/navigation";
import type { Metadata } from "next";
import { MapPin, Phone, ArrowLeft, Users, Wallet, Info } from "lucide-react";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { GroupCard } from "@/components/group-card";
import { SlotRow } from "@/components/book-slot-button";
import { FieldMap } from "@/components/field-map";
import { FieldStatusBadge } from "@/components/status-badges";
import { StarRating } from "@/components/rating-stars";
import { FieldReviews, OperatorFeedback } from "@/components/field-reviews";
import { FieldGallery } from "@/components/field-gallery";
import { formatBirr, initials } from "@/lib/utils";
import { getServerT } from "@/lib/i18n-server";
import { isFieldBookable, fieldStatusMeta } from "@/lib/auth/roles";
import {
  getFieldById,
  getFieldDetail,
  getMyFieldReview,
  getMyOperatorReview,
} from "@/lib/data/fields";
import { getOpenGroupsForField } from "@/lib/data/groups";
import { getUserWithProfile } from "@/lib/auth/get-user";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ id: string }>;
}): Promise<Metadata> {
  const { id } = await params;
  const field = await getFieldById(id);
  return { title: field ? field.name : "Field" };
}

export default async function FieldDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const { t } = await getServerT();

  // Public: guests may view the field; booking (below) requires an account.
  const { user, profile } = await getUserWithProfile();

  const detail = await getFieldDetail(id);
  if (!detail) notFound();

  const { field, operator, slots, images, reviews } = detail;
  const groupsHere = await getOpenGroupsForField(field.id);
  const availableCount = slots.filter((s) => s.status === "available").length;
  const bookable = isFieldBookable(field.status);
  const statusMeta = fieldStatusMeta(field.status);
  const isPlayer = profile?.role === "player";

  const [myFieldReview, myOperatorReview] = await Promise.all([
    isPlayer && user ? getMyFieldReview(field.id, user.id) : Promise.resolve(null),
    isPlayer && user && operator
      ? getMyOperatorReview(operator.id, user.id)
      : Promise.resolve(null),
  ]);

  return (
    <div className="container py-8">
      <Link
        href="/fields"
        className="mb-6 inline-flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground"
      >
        <ArrowLeft className="h-4 w-4" /> {t("All fields", "ሁሉም ሜዳዎች")}
      </Link>

      <div className="grid gap-8 lg:grid-cols-[1.6fr_1fr]">
        {/* Main */}
        <div>
          <FieldGallery
            name={field.name}
            cover={field.image_url}
            images={images}
            badge={field.field_type}
          />

          <div className="mt-6">
            <div className="flex flex-wrap items-center gap-2">
              <FieldStatusBadge status={field.status} />
              {field.rating_count > 0 && (
                <StarRating score={field.rating} count={field.rating_count} />
              )}
            </div>

            <h1 className="mt-3 text-3xl font-extrabold tracking-tight">
              {field.name}
            </h1>
            <p className="mt-2 flex items-center gap-1.5 text-muted-foreground">
              <MapPin className="h-4 w-4" /> {field.location_name},{" "}
              {field.sub_city}, {field.city}
            </p>
            <p className="mt-4 max-w-2xl text-muted-foreground">
              {field.description}
            </p>

            {!bookable && (
              <p className="mt-4 flex items-start gap-2 rounded-xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-800 dark:border-amber-500/30 dark:bg-amber-500/10 dark:text-amber-300">
                <Info className="mt-0.5 h-4 w-4 shrink-0" />
                <span>
                  <span className="font-semibold">
                    {t(statusMeta.label, statusMeta.labelAm)}.
                  </span>{" "}
                  {t(
                    "The operator has paused bookings on this pitch. It'll open again when they mark it available.",
                    "አንቀሳቃሹ በዚህ ሜዳ ላይ ማስያዣዎችን አቁሟል። ክፍት ብለው ሲያስቀምጡት እንደገና ይከፈታል።",
                  )}
                </span>
              </p>
            )}

            <div className="mt-6 grid grid-cols-2 gap-4 sm:grid-cols-4">
              <Stat
                label={t("Price / hour", "ዋጋ/ሰዓት")}
                value={formatBirr(field.price_per_hour)}
              />
              <Stat
                label={t("Monthly / player", "ወርሃዊ/ተጫዋች")}
                value={formatBirr(field.monthly_fee_per_player)}
              />
              <Stat label={t("Field type", "የሜዳ ዓይነት")} value={field.field_type} />
              <Stat label={t("Open slots", "ክፍት ቦታዎች")} value={`${availableCount}`} />
            </div>
          </div>

          {/* Location map */}
          <div className="mt-10">
            <h2 className="flex items-center gap-2 text-xl font-bold">
              <MapPin className="h-5 w-5 text-pitch" /> {t("Location", "አካባቢ")}
            </h2>
            <p className="mt-1 text-sm text-muted-foreground">
              {t(
                "See the pitch on the map and get directions.",
                "ሜዳውን በካርታ ላይ ይመልከቱ እና አቅጣጫ ያግኙ",
              )}
            </p>
            <FieldMap
              className="mt-4"
              query={`${field.location_name}, ${field.city}, Ethiopia`}
              latitude={field.latitude}
              longitude={field.longitude}
              name={field.name}
              address={`${field.location_name}, ${field.sub_city}, ${field.city}`}
            />
          </div>

          {/* Groups on this field */}
          {groupsHere.length > 0 && (
            <div className="mt-10">
              <h2 className="flex items-center gap-2 text-xl font-bold">
                <Users className="h-5 w-5 text-pitch" />{" "}
                {t("Groups playing here", "እዚህ የሚጫወቱ ቡድኖች")}
              </h2>
              <div className="mt-4 grid gap-6 sm:grid-cols-2">
                {groupsHere.map((g) => (
                  <GroupCard key={g.id} group={g} />
                ))}
              </div>
            </div>
          )}

          {/* Public reviews of the field */}
          <FieldReviews
            fieldId={field.id}
            reviews={reviews}
            canReview={isPlayer}
            myReview={myFieldReview}
          />
        </div>

        {/* Sidebar: slots + operator */}
        <aside className="space-y-6">
          <Card>
            <CardContent className="p-5">
              <h2 className="font-bold">
                {t("Available time slots", "ክፍት የሰዓት ክፍተቶች")}
              </h2>
              <p className="mb-4 mt-1 text-sm text-muted-foreground">
                {bookable
                  ? t(
                      "Book a slot to reserve the pitch for your group. Pay on time: an unpaid slot can be given to another group.",
                      "ለቡድንዎ ሜዳውን ለማስያዝ ክፍተት ይያዙ። በሰዓቱ ይክፈሉ፣ ያልተከፈለ ክፍተት ለሌላ ቡድን ሊሰጥ ይችላል።",
                    )
                  : t(
                      "Bookings are paused on this pitch right now.",
                      "አሁን በዚህ ሜዳ ላይ ማስያዣዎች ቆመዋል።",
                    )}
              </p>
              <div className="space-y-2">
                {!bookable ? (
                  <p className="text-sm text-muted-foreground">
                    {t(statusMeta.description, statusMeta.descriptionAm)}
                  </p>
                ) : !user ? (
                  <div className="rounded-xl border border-border bg-muted/40 p-4 text-center">
                    <p className="text-sm text-muted-foreground">
                      {availableCount > 0
                        ? t(
                            `${availableCount} open ${availableCount === 1 ? "slot" : "slots"}: log in to book.`,
                            "ክፍት ቦታዎች አሉ፣ ለማስያዝ ይግቡ።",
                          )
                        : t("Log in to book a slot.", "ክፍተት ለማስያዝ ይግቡ።")}
                    </p>
                    <div className="mt-3 flex justify-center gap-2">
                      <Button asChild size="sm">
                        <Link href="/login">{t("Log in", "ይግቡ")}</Link>
                      </Button>
                      <Button asChild size="sm" variant="outline">
                        <Link href="/signup">{t("Sign up", "ይመዝገቡ")}</Link>
                      </Button>
                    </div>
                  </div>
                ) : slots.length > 0 ? (
                  slots.map((slot) => <SlotRow key={slot.id} slot={slot} />)
                ) : (
                  <p className="text-sm text-muted-foreground">
                    {t("No slots published yet.", "እስካሁን ምንም ክፍተት አልታተመም")}
                  </p>
                )}
              </div>
            </CardContent>
          </Card>

          {operator ? (
            <Card>
              <CardContent className="p-5">
                <h2 className="font-bold">{t("Managed by", "የሚተዳደረው በ")}</h2>
                <div className="mt-3 flex items-center gap-3">
                  <span className="grid h-11 w-11 place-items-center rounded-full bg-navy font-bold text-white">
                    {initials(operator.full_name)}
                  </span>
                  <div className="min-w-0">
                    <p className="font-semibold">{operator.full_name}</p>
                    <p className="text-sm text-muted-foreground">
                      {t("Field operator", "የሜዳ አስተዳዳሪ")}
                    </p>
                  </div>
                </div>

                {/* Public: the operator's rolled-up score. */}
                <div className="mt-3">
                  <StarRating
                    score={operator.rating}
                    count={operator.rating_count}
                  />
                </div>

                {operator.phone_number && (
                  <p className="mt-4 flex items-center gap-2 text-sm text-muted-foreground">
                    <Phone className="h-4 w-4" /> {operator.phone_number}
                  </p>
                )}

                <OperatorFeedback
                  operator={operator}
                  fieldId={field.id}
                  canReview={isPlayer}
                  myReview={myOperatorReview}
                />
              </CardContent>
            </Card>
          ) : (
            <Card>
              <CardContent className="p-5">
                <h2 className="font-bold">{t("Managed by", "የሚተዳደረው በ")}</h2>
                <p className="mt-2 text-sm text-muted-foreground">
                  {t(
                    "No operator has been assigned to this pitch yet.",
                    "ለዚህ ሜዳ እስካሁን አንቀሳቃሽ አልተመደበም።",
                  )}
                </p>
              </CardContent>
            </Card>
          )}

          <Card>
            <CardContent className="p-5">
              <h2 className="flex items-center gap-2 font-bold">
                <Wallet className="h-4 w-4 text-pitch" />
                {t("How paying works here", "ክፍያ እንዴት እንደሚሰራ")}
              </h2>
              <p className="mt-2 text-sm leading-6 text-muted-foreground">
                {t(
                  `Each player in a group owes ${formatBirr(field.monthly_fee_per_player)} a month to this field. The operator tracks it per player: if your group has paid but you haven't, the operator can leave you out until you do.`,
                  `በቡድን ውስጥ ያለ እያንዳንዱ ተጫዋች ለዚህ ሜዳ በወር ${formatBirr(field.monthly_fee_per_player)} ይከፍላል። አንቀሳቃሹ በተጫዋች ይከታተላል፣ ቡድንዎ ከፍሎ እርስዎ ካልከፈሉ፣ እስኪከፍሉ ድረስ አንቀሳቃሹ ሊያስቀርዎ ይችላል።`,
                )}
              </p>
            </CardContent>
          </Card>
        </aside>
      </div>
    </div>
  );
}

function Stat({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-xl border border-border p-4">
      <p className="text-xs uppercase tracking-wide text-muted-foreground">
        {label}
      </p>
      <p className="mt-1 text-lg font-bold">{value}</p>
    </div>
  );
}
