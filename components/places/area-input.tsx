"use client";

import { useEffect, useId, useMemo, useState } from "react";
import { MapPin, X } from "lucide-react";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useT } from "@/lib/i18n";
import { cn } from "@/lib/utils";
import { PLACES, areaById, areasNear, neighbourhoodsIn, searchAreas, subCityOf, type Area, type Point } from "@/lib/locations";

const describe = (a: Area) => {
  const parent = a.parent ? PLACES.areas.find((p) => p.id === a.parent)?.name : null;
  return [parent, subCityOf(a)?.name].filter(Boolean).join(", ");
};

/** An area chosen for the input from outside, such as from a new map pin; seq makes each pick new. */
export type AreaPick = { area: Area; seq: number };

/**
 * The neighbourhood a field is in, typed with suggestions or picked from the
 * places nearest its map pin. Submits as `area`; choosing one also sets the
 * sub city through onSubCity.
 */
export function AreaInput({
  id,
  defaultArea = null,
  subCity,
  onSubCity,
  point,
  pick,
}: {
  id: string;
  defaultArea?: string | null;
  subCity: string;
  onSubCity: (name: string) => void;
  point?: Point | null;
  pick?: AreaPick | null;
}) {
  const t = useT();
  const listId = useId();
  const [area, setArea] = useState<Area | null>(() => areaById(defaultArea));
  const [text, setText] = useState(area?.name ?? "");
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(0);

  // A sub city changed by hand that no longer holds the area clears it.
  useEffect(() => {
    if (area && subCityOf(area)?.name !== subCity) {
      setArea(null);
      setText("");
    }
  }, [subCity, area]);

  // Declared after the clearing effect, so a pick that arrives with its new sub city wins.
  useEffect(() => {
    if (!pick) return;
    setArea(pick.area);
    setText(pick.area.name);
    setOpen(false);
  }, [pick]);

  // Typing searches every place; an empty box lists the chosen sub city's neighbourhoods.
  const matches = useMemo(() => {
    if (!open || (area && text === area.name)) return [];
    return text.trim() ? searchAreas(text, 8) : neighbourhoodsIn(subCity);
  }, [open, text, area, subCity]);
  const near = useMemo(() => (point ? areasNear(point, { limit: 4, maxKm: 3 }) : []), [point]);

  const choose = (a: Area) => {
    setArea(a);
    setText(a.name);
    setOpen(false);
    const sub = subCityOf(a)?.name;
    if (sub && sub !== subCity) onSubCity(sub);
  };
  const clear = () => {
    setArea(null);
    setText("");
  };

  return (
    <div className="sm:col-span-2">
      <Label htmlFor={id}>{t("Neighbourhood")}</Label>
      <div className="relative">
        <MapPin className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" aria-hidden />
        <Input
          id={id}
          value={text}
          role="combobox"
          aria-expanded={matches.length > 0}
          aria-controls={listId}
          aria-autocomplete="list"
          aria-activedescendant={matches.length ? `${listId}-${active}` : undefined}
          autoComplete="off"
          placeholder={t("Type where players say it is, like Ayat or Gerji")}
          className="pl-9 pr-10"
          onChange={(e) => {
            setText(e.target.value);
            setArea(null);
            setOpen(true);
            setActive(0);
          }}
          onFocus={() => setOpen(true)}
          onBlur={() => window.setTimeout(() => setOpen(false), 120)}
          onKeyDown={(e) => {
            if (!matches.length) return;
            if (e.key === "ArrowDown") {
              e.preventDefault();
              setActive((i) => (i + 1) % matches.length);
            } else if (e.key === "ArrowUp") {
              e.preventDefault();
              setActive((i) => (i - 1 + matches.length) % matches.length);
            } else if (e.key === "Enter") {
              e.preventDefault();
              choose(matches[active]);
            } else if (e.key === "Escape") {
              setOpen(false);
            }
          }}
        />
        {text && (
          <button
            type="button"
            onClick={clear}
            aria-label={t("Clear the neighbourhood")}
            className="absolute right-1.5 top-1/2 grid h-8 w-8 -translate-y-1/2 place-items-center rounded-full text-muted-foreground hover:bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
          >
            <X className="h-4 w-4" aria-hidden />
          </button>
        )}
        {matches.length > 0 && (
          <ul id={listId} role="listbox" aria-label={t("Neighbourhoods")} className="kx-sel__list kx-area-list ax-scroll">
            {matches.map((a, i) => (
              <li
                key={a.id}
                id={`${listId}-${i}`}
                role="option"
                aria-selected={i === active}
                onMouseDown={(e) => e.preventDefault()}
                onClick={() => choose(a)}
                onMouseEnter={() => setActive(i)}
                className={cn("kx-sel__opt", i === active && "is-active")}
              >
                <span className="kx-sel__text">
                  <span>{a.name}</span>
                  <small>{describe(a)}</small>
                </span>
              </li>
            ))}
          </ul>
        )}
      </div>
      <input type="hidden" name="area" value={area?.id ?? ""} />
      {area ? (
        <p className="mt-1.5 text-xs text-muted-foreground">{t(`Shows as ${area.name}, ${subCityOf(area)?.name ?? subCity}.`)}</p>
      ) : near.length > 0 ? (
        <div className="mt-2 flex flex-wrap items-center gap-1.5">
          <span className="text-xs text-muted-foreground">{t("Near the pin:")}</span>
          {near.map(({ area: a, km }) => (
            <button
              key={a.id}
              type="button"
              onClick={() => choose(a)}
              className="inline-flex min-h-8 items-center gap-1 rounded-full border border-border px-3 text-xs font-semibold transition-transform hover:bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring active:scale-[0.98]"
            >
              {a.name}
              <span className="font-normal text-muted-foreground">{km < 1 ? `${Math.round(km * 1000)} m` : `${km.toFixed(1)} km`}</span>
            </button>
          ))}
        </div>
      ) : (
        <p className="mt-1.5 text-xs text-muted-foreground">{t("The sub city fills in by itself. Leave it empty if the place is not on the list yet.")}</p>
      )}
    </div>
  );
}
