import Link from "next/link";
import Image from "next/image";
import { notFound } from "next/navigation";
import type { Metadata } from "next";
import { MapPin, Phone, Star, ArrowLeft, Users } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent } from "@/components/ui/card";
import { GroupCard } from "@/components/group-card";
import { SlotRow } from "@/components/book-slot-button";
import { FieldMap } from "@/components/field-map";
import { formatBirr } from "@/lib/utils";
import { getServerT } from "@/lib/i18n-server";
import {
  getField,
  getSlotsForField,
  getProfile,
  getGroups,
} from "@/lib/mock-data";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ id: string }>;
}): Promise<Metadata> {
  const { id } = await params;
  const field = getField(id);
  return { title: field ? field.name : "Field" };
}

export default async function FieldDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const { t } = await getServerT();
  const field = getField(id);
  if (!field) notFound();

  const operator = getProfile(field.operator_id);
  const slots = getSlotsForField(field.id);
  const groupsHere = getGroups().filter((g) => g.field_id === field.id);
  const availableCount = slots.filter((s) => s.status === "available").length;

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
          <div className="relative aspect-[16/9] w-full overflow-hidden rounded-2xl bg-muted">
            {field.image_url && (
              <Image
                src={field.image_url}
                alt={field.name}
                fill
                sizes="(max-width: 1024px) 100vw, 60vw"
                className="object-cover"
                priority
              />
            )}
            <Badge variant="navy" className="absolute left-4 top-4">
              {field.field_type}
            </Badge>
          </div>

          <div className="mt-6">
            <h1 className="text-3xl font-extrabold tracking-tight">
              {field.name}
            </h1>
            <p className="mt-2 flex items-center gap-1.5 text-muted-foreground">
              <MapPin className="h-4 w-4" /> {field.location_name},{" "}
              {field.sub_city}, {field.city}
            </p>
            <p className="mt-4 max-w-2xl text-muted-foreground">
              {field.description}
            </p>

            <div className="mt-6 grid grid-cols-3 gap-4">
              <Stat
                label={t("Price / hour", "ዋጋ/ሰዓት")}
                value={formatBirr(field.price_per_hour)}
              />
              <Stat label={t("Field type", "የሜዳ ዓይነት")} value={field.field_type} />
              <Stat
                label={t("Open slots", "ክፍት ቦታዎች")}
                value={`${availableCount}`}
              />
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
                "ሜዳውን በካርታ ላይ ይመልከቱ እና አቅጣጫ ያግኙ።",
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
        </div>

        {/* Sidebar: slots + operator */}
        <aside className="space-y-6">
          <Card>
            <CardContent className="p-5">
              <h2 className="font-bold">
                {t("Available time slots", "ክፍት የሰዓት ክፍተቶች")}
              </h2>
              <p className="mb-4 mt-1 text-sm text-muted-foreground">
                {t(
                  "Book a slot to reserve the pitch for your group.",
                  "ለቡድንዎ ሜዳውን ለማስያዝ ክፍተት ይያዙ።",
                )}
              </p>
              <div className="space-y-2">
                {slots.length > 0 ? (
                  slots.map((slot) => <SlotRow key={slot.id} slot={slot} />)
                ) : (
                  <p className="text-sm text-muted-foreground">
                    {t("No slots published yet.", "እስካሁን ምንም ክፍተት አልታተመም።")}
                  </p>
                )}
              </div>
            </CardContent>
          </Card>

          {operator && (
            <Card>
              <CardContent className="p-5">
                <h2 className="font-bold">{t("Managed by", "የሚተዳደረው በ")}</h2>
                <div className="mt-3 flex items-center gap-3">
                  <span className="grid h-11 w-11 place-items-center rounded-full bg-navy font-bold text-white">
                    {operator.full_name
                      .split(" ")
                      .map((n) => n[0])
                      .join("")}
                  </span>
                  <div>
                    <p className="font-semibold">{operator.full_name}</p>
                    <p className="flex items-center gap-1 text-sm text-muted-foreground">
                      <Star className="h-3.5 w-3.5 fill-amber-400 text-amber-400" />
                      {operator.rating.toFixed(1)} ·{" "}
                      {t("Field operator", "የሜዳ አስተዳዳሪ")}
                    </p>
                  </div>
                </div>
                {operator.phone_number && (
                  <p className="mt-4 flex items-center gap-2 text-sm text-muted-foreground">
                    <Phone className="h-4 w-4" /> {operator.phone_number}
                  </p>
                )}
              </CardContent>
            </Card>
          )}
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
