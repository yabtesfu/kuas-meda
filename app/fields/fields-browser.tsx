"use client";

import { useMemo, useState } from "react";
import { Search } from "lucide-react";
import { FieldCard } from "@/components/field-card";
import { Input } from "@/components/ui/input";
import { Select } from "@/components/ui/select";
import { Badge } from "@/components/ui/badge";
import { useT } from "@/lib/i18n";
import type { Field, FieldType } from "@/types/database";

type BrowseField = Field & { open_slots: number };

export function FieldsBrowser({ fields }: { fields: BrowseField[] }) {
  const t = useT();
  const [query, setQuery] = useState("");
  const [subCity, setSubCity] = useState("all");
  const [type, setType] = useState<FieldType | "all">("all");

  const subCities = useMemo(
    () => Array.from(new Set(fields.map((f) => f.sub_city))).sort(),
    [fields],
  );

  const filtered = fields.filter((f) => {
    const q = query.toLowerCase();
    const matchesQuery =
      !q ||
      f.name.toLowerCase().includes(q) ||
      f.location_name.toLowerCase().includes(q) ||
      f.sub_city.toLowerCase().includes(q);
    const matchesCity = subCity === "all" || f.sub_city === subCity;
    const matchesType = type === "all" || f.field_type === type;
    return matchesQuery && matchesCity && matchesType;
  });

  return (
    <>
      {/* Filters */}
      <div className="mb-8 grid gap-3 rounded-2xl border border-border bg-card p-4 sm:grid-cols-[1fr_180px_160px]">
        <div className="relative">
          <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
          <Input
            placeholder={t("Search fields or areas…", "ሜዳ ወይም አካባቢ ይፈልጉ…")}
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            className="pl-9"
          />
        </div>
        <Select value={subCity} onChange={(e) => setSubCity(e.target.value)}>
          <option value="all">{t("All sub-cities", "ሁሉም ክፍለ ከተማዎች")}</option>
          {subCities.map((c) => (
            <option key={c} value={c}>
              {c}
            </option>
          ))}
        </Select>
        <Select
          value={type}
          onChange={(e) => setType(e.target.value as FieldType | "all")}
        >
          <option value="all">{t("All types", "ሁሉም ዓይነቶች")}</option>
          <option value="5v5">5v5</option>
          <option value="7v7">7v7</option>
          <option value="11v11">11v11</option>
        </Select>
      </div>

      <div className="mb-4 flex items-center gap-2">
        <Badge variant="muted">
          {t(`${filtered.length} fields`, `${filtered.length} ሜዳዎች`)}
        </Badge>
      </div>

      {filtered.length > 0 ? (
        <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
          {filtered.map((field) => (
            <FieldCard key={field.id} field={field} openSlots={field.open_slots} />
          ))}
        </div>
      ) : (
        <div className="rounded-2xl border border-dashed border-border py-20 text-center text-muted-foreground">
          {t(
            "No fields match your filters yet.",
            "እስካሁን ከማጣሪያዎችዎ ጋር የሚዛመድ ሜዳ የለም",
          )}
        </div>
      )}
    </>
  );
}
