"use client";

import Link from "next/link";
import Image from "next/image";
import { MapPin, Clock, Star } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent } from "@/components/ui/card";
import { FieldStatusBadge } from "@/components/status-badges";
import { formatBirr } from "@/lib/utils";
import { isFieldBookable } from "@/lib/auth/roles";
import { TiltCard } from "@/components/tilt-card";
import { useT } from "@/lib/i18n";
import type { Field } from "@/types/database";

export function FieldCard({
  field,
  openSlots = 0,
}: {
  field: Field;
  /** Available-slot count for this field. */
  openSlots?: number;
}) {
  const t = useT();
  const openCount = openSlots;
  const bookable = isFieldBookable(field.status);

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
          {!bookable && (
            <span className="absolute right-3 top-3">
              <FieldStatusBadge status={field.status} />
            </span>
          )}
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
          <div className="mt-3 flex flex-wrap items-center gap-x-3 gap-y-1.5 text-xs text-muted-foreground">
            <span className="flex items-center gap-1">
              <Clock className="h-3.5 w-3.5" />
              {!bookable ? (
                <span className="font-medium text-amber-600 dark:text-amber-400">
                  {t("Not bookable right now", "አሁን መያዝ አይቻልም")}
                </span>
              ) : openCount > 0 ? (
                <span className="font-medium text-pitch-dark dark:text-pitch-light">
                  {t(
                    `${openCount} slot${openCount > 1 ? "s" : ""} available`,
                    `${openCount} ክፍት ቦታዎች`,
                  )}
                </span>
              ) : (
                <span>{t("No open slots right now", "አሁን ክፍት ቦታ የለም")}</span>
              )}
            </span>
            {field.rating_count > 0 && (
              <span className="flex items-center gap-1">
                <Star className="h-3.5 w-3.5 fill-amber-400 text-amber-400" />
                {field.rating.toFixed(1)} ({field.rating_count})
              </span>
            )}
          </div>
        </CardContent>
      </Card>
      </TiltCard>
    </Link>
  );
}
