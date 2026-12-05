"use client";

import { useEffect, useRef, useState } from "react";
import { Check, ChevronDown, Search } from "lucide-react";
import { useT } from "@/lib/i18n";
import { cn } from "@/lib/utils";

export interface FilterMenuOption {
  value: string;
  label: string;
  count?: number;
  /** Sits under the option above it, such as a neighbourhood under its sub city. */
  indent?: boolean;
  /** Listed only while searching, such as a neighbourhood with no fields yet. */
  searchOnly?: boolean;
}

/** A toolbar dropdown of checkboxes; any number of options can be on. */
export function FilterMenu({
  label,
  options,
  values,
  onChange,
}: {
  label: string;
  options: FilterMenuOption[];
  values: string[];
  onChange: (next: string[]) => void;
}) {
  const t = useT();
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const ref = useRef<HTMLDivElement>(null);
  const q = query.trim().toLowerCase();
  const shown = q ? options.filter((o) => o.label.toLowerCase().includes(q)) : options.filter((o) => !o.searchOnly);

  useEffect(() => {
    if (!open) return;
    const onDown = (e: MouseEvent) => {
      if (ref.current && !ref.current.contains(e.target as Node)) setOpen(false);
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setOpen(false);
    };
    document.addEventListener("mousedown", onDown);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("mousedown", onDown);
      document.removeEventListener("keydown", onKey);
    };
  }, [open]);

  const summary =
    values.length === 0
      ? null
      : values.length === 1
        ? (options.find((o) => o.value === values[0])?.label ?? values[0])
        : String(values.length);

  return (
    <div ref={ref} className="ax-filter">
      <button
        type="button"
        className={cn("ax-filter__btn", values.length > 0 && "is-set")}
        aria-expanded={open}
        onClick={() => setOpen((v) => !v)}
      >
        <span>{label}</span>
        {summary && <b>{summary}</b>}
        <ChevronDown className={cn("h-3.5 w-3.5 shrink-0 transition-transform", open && "rotate-180")} />
      </button>
      {open && (
        <div className="ax-filter__menu" role="group" aria-label={label}>
          {options.length > 8 && (
            <label className="ax-filter__search">
              <Search className="h-3.5 w-3.5 shrink-0" aria-hidden />
              <input value={query} onChange={(e) => setQuery(e.target.value)} placeholder={t("Search")} aria-label={t(`Search ${label.toLowerCase()}`)} />
            </label>
          )}
          {shown.map((o) => {
            const on = values.includes(o.value);
            return (
              <label key={o.value} className={cn("ax-filter__opt", o.indent && !q && "is-indent")}>
                <input
                  type="checkbox"
                  className="sr-only"
                  checked={on}
                  onChange={() => onChange(on ? values.filter((v) => v !== o.value) : [...values, o.value])}
                />
                <span className="ax-filter__box" aria-hidden>
                  <Check className="h-3 w-3" strokeWidth={3} />
                </span>
                <span className="ax-filter__label">{o.label}</span>
                {o.count != null && <span className="ax-filter__count">{o.count}</span>}
              </label>
            );
          })}
          {values.length > 0 && (
            <button type="button" className="ax-filter__clear" onClick={() => onChange([])}>
              {t("Clear")}
            </button>
          )}
        </div>
      )}
    </div>
  );
}
