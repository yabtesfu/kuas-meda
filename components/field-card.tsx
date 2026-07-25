"use client";

import Link from "next/link";
import Image from "next/image";
import { MapPin, Clock } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent } from "@/components/ui/card";
import { formatBirr } from "@/lib/utils";
import { getSlotsForField } from "@/lib/mock-data";
import { TiltCard } from "@/components/tilt-card";
import { useT } from "@/lib/i18n";
import type { Field } from "@/types/database";

export function FieldCard({
  field,
  openSlots,
}: {
  field: Field;
  /** Real available-slot count. Falls back to mock data when omitted (home). */
  openSlots?: number;
}) {
  const t = useT();
  const openCount =
    openSlots ??
    getSlotsForField(field.id).filter((s) => s.status === "available").length;

  return (
    <Link href={`/fields/${field.id}`} className="group block">
      <TiltCard className="overflow-hidden rounded-2xl" max={8}>
      <Card className="overflow-hidden">
        <div className="relative aspect-[16/10] w-full overflow-hidden bg-muted">
          {field.image_url && (
            <Image
              src={field.image_url}
              alt={field.name}
              fill
              sizes="(max-width: 768px) 100vw, 33vw"
              className="object-cover transition-transform duration-300 group-hover:scale-105 group-active:scale-105"
            />
          )}
          <Badge variant="navy" className="absolute left-3 top-3">
            {field.field_type}
          </Badge>
        </div>
        <CardContent className="p-4">
          <div className="flex items-start justify-between gap-2">
            <h3 className="font-bold leading-tight">{field.name}</h3>
            <span className="whitespace-nowrap text-sm font-bold text-pitch">
              {formatBirr(field.price_per_hour)}
              <span className="text-xs font-normal text-muted-foreground">
                {t("/hr", "/ሰዓት")}
              </span>
            </span>
          </div>
          <p className="mt-1 flex items-center gap-1 text-sm text-muted-foreground">
            <MapPin className="h-3.5 w-3.5" /> {field.sub_city} · {field.location_name}
          </p>
          <div className="mt-3 flex items-center gap-2 text-xs text-muted-foreground">
            <Clock className="h-3.5 w-3.5" />
            {openCount > 0 ? (
              <span className="font-medium text-pitch-dark dark:text-pitch-light">
                {t(
                  `${openCount} slot${openCount > 1 ? "s" : ""} available`,
                  `${openCount} ክፍት ቦታዎች`,
                )}
              </span>
            ) : (
              <span>{t("No open slots right now", "አሁን ክፍት ቦታ የለም")}</span>
            )}
          </div>
        </CardContent>
      </Card>
      </TiltCard>
    </Link>
  );
}
