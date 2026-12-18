"use client";

import { useId, useState, type CSSProperties } from "react";
import {
  CalendarDays,
  CalendarRange,
  Check,
  CircleParking,
  Clock,
  Coffee,
  Lightbulb,
  Shirt,
  ShowerHead,
  Split,
  Sprout,
  Sun,
  Umbrella,
  UserRound,
  Users,
  type LucideIcon,
} from "lucide-react";
import { useT } from "@/lib/i18n";
import { cn, formatBirr } from "@/lib/utils";
import { FIELD_TYPES, type FieldType } from "@/types/database";

const playersOf = (ty: FieldType) => parseInt(ty, 10) * 2;
const listOr = (items: string[]) => (items.length > 1 ? `${items.slice(0, -1).join(", ")} or ${items[items.length - 1]}` : items[0]);

const GROUPS: { label: string; sizes: FieldType[] }[] = [
  { label: "Small sided", sizes: ["4v4", "5v5", "6v6"] },
  { label: "Mid size", sizes: ["7v7", "8v8", "9v9"] },
  { label: "Full size", sizes: ["10v10", "11v11"] },
];

/** The sizes a pitch takes as ticked tiles; each tile draws its pitch to scale against 11v11. */
export function SizePicker({ value, onChange, error }: { value: FieldType[]; onChange: (next: FieldType[]) => void; error?: string }) {
  const t = useT();
  const noteId = useId();
  const sorted = FIELD_TYPES.filter((ty) => value.includes(ty));
  const main = sorted[sorted.length - 1];
  const toggle = (ty: FieldType) => onChange(value.includes(ty) ? value.filter((x) => x !== ty) : [...value, ty]);
  const toggleGroup = (sizes: FieldType[]) => {
    const all = sizes.every((s) => value.includes(s));
    onChange(all ? value.filter((x) => !sizes.includes(x)) : [...new Set([...value, ...sizes])]);
  };

  return (
    <fieldset className={cn("kf-field kf-wide kf-sizes", error && "is-invalid")} aria-describedby={noteId}>
      <legend className="kf-label">{t("Pitch sizes")}</legend>
      <div className="kf-sizes__groups" role="group" aria-label={t("Pick a range")}>
        {GROUPS.map((g) => (
          <button
            key={g.label}
            type="button"
            className="kf-chip"
            aria-pressed={g.sizes.every((s) => value.includes(s))}
            onClick={() => toggleGroup(g.sizes)}
          >
            {t(g.label)}
          </button>
        ))}
      </div>
      <div className="kf-sizes__grid">
        {FIELD_TYPES.map((ty) => {
          const scale = 0.42 + (0.58 * (playersOf(ty) - 8)) / 14;
          return (
            <label key={ty} className="kf-size">
              <input type="checkbox" name="field_sizes" value={ty} checked={value.includes(ty)} onChange={() => toggle(ty)} />
              <span className="kf-size__face">
                <span className="kf-size__mark" aria-hidden>
                  <Check />
                </span>
                <svg viewBox="0 0 120 72" className="kf-size__art" aria-hidden>
                  <g style={{ "--s": scale } as CSSProperties} className="kf-size__pitch">
                    <rect x="2" y="2" width="116" height="68" rx="5" />
                    <line x1="60" y1="2" x2="60" y2="70" />
                    <circle cx="60" cy="36" r="11" />
                    <rect x="2" y="20" width="16" height="32" />
                    <rect x="102" y="20" width="16" height="32" />
                  </g>
                </svg>
                <b>{ty}</b>
                <small>{t(`${playersOf(ty)} players`)}</small>
              </span>
            </label>
          );
        })}
      </div>
      {error ? (
        <p className="kf-msg kf-msg--error" role="alert" id={noteId}>
          {error}
        </p>
      ) : (
        <p className="kf-msg" id={noteId}>
          {main
            ? sorted.length > 1
              ? t(`Cards show ${main}, the largest. Players looking for ${listOr(sorted.slice(0, -1))} find it too.`)
              : t(`Cards show ${main}.`)
            : t("Tick every size the pitch can be marked out for.")}
        </p>
      )}
    </fieldset>
  );
}

type PriceKey = "price_per_hour" | "price_per_player" | "price_per_day" | "price_per_month" | "price_per_year" | "monthly_fee_per_player";

// Per hour and monthly dues are never null in the database, so switching one off saves 0, which reads as no price.
const PRICES: { key: PriceKey; icon: LucideIcon; label: string; hint: string; hue: string; zeroWhenOff?: boolean }[] = [
  { key: "price_per_hour", icon: Clock, label: "Per hour", hint: "The whole pitch for one hour", hue: "22, 163, 74", zeroWhenOff: true },
  { key: "price_per_player", icon: UserRound, label: "Per player", hint: "One player's share of a game", hue: "14, 165, 233" },
  { key: "price_per_day", icon: Sun, label: "Per day", hint: "The pitch from opening to close", hue: "217, 119, 6" },
  { key: "price_per_month", icon: CalendarDays, label: "Per month", hint: "The pitch on a monthly booking", hue: "13, 148, 136" },
  { key: "price_per_year", icon: CalendarRange, label: "Per year", hint: "The pitch on a yearly booking", hue: "225, 29, 72" },
  { key: "monthly_fee_per_player", icon: Users, label: "Monthly dues", hint: "What each group member pays a month", hue: "37, 99, 235", zeroWhenOff: true },
];

export type PriceValues = Partial<Record<PriceKey, number | null>>;

const shown = (n: number | null | undefined) => (n == null || n === 0 ? "" : String(n));

/**
 * The ways a field charges, picked as chips, then one tile per picked way.
 * A way left off saves as not offered: null, or 0 for the two required columns.
 */
export function PriceBoard({
  idPrefix,
  initial,
  mainSize,
  errors,
}: {
  idPrefix: string;
  initial: PriceValues;
  mainSize?: FieldType;
  errors?: Record<string, string>;
}) {
  const t = useT();
  const [values, setValues] = useState<Record<PriceKey, string>>(
    () => Object.fromEntries(PRICES.map((p) => [p.key, shown(initial[p.key])])) as Record<PriceKey, string>,
  );
  const [on, setOn] = useState<PriceKey[]>(() => PRICES.filter((p) => shown(initial[p.key]) !== "").map((p) => p.key));
  const hour = on.includes("price_per_hour") ? Number(values.price_per_hour) : 0;
  const players = mainSize ? playersOf(mainSize) : 0;
  const split = hour > 0 && players ? Math.ceil(hour / players) : null;
  const toggle = (key: PriceKey) => setOn((cur) => (cur.includes(key) ? cur.filter((k) => k !== key) : [...cur, key]));
  const picked = PRICES.filter((p) => on.includes(p.key));

  return (
    <div className="kf-wide kf-pricing">
      <fieldset className="kf-kinds">
        <legend className="kf-label">{t("This field charges")}</legend>
        <div className="kf-kinds__row">
          {PRICES.map(({ key, icon: Icon, label, hue }) => (
            <label key={key} className="kf-kind" style={{ "--row-hue": hue } as CSSProperties}>
              <input type="checkbox" checked={on.includes(key)} onChange={() => toggle(key)} />
              <span className="kf-kind__face">
                <span className="kf-kind__icon" aria-hidden>
                  <Icon />
                </span>
                {t(label)}
                <span className="kf-kind__mark" aria-hidden>
                  <Check />
                </span>
              </span>
            </label>
          ))}
        </div>
      </fieldset>

      {PRICES.filter((p) => !on.includes(p.key)).map((p) => (
        <input key={p.key} type="hidden" name={p.key} value={p.zeroWhenOff ? "0" : ""} />
      ))}

      {picked.length ? (
        <div className="kf-prices">
          {picked.map(({ key, icon: Icon, label, hint, hue }) => {
            const id = `${idPrefix}-${key}`;
            return (
              <div key={key} className={cn("kf-price", errors?.[key] && "is-invalid")} style={{ "--row-hue": hue } as CSSProperties}>
                <label htmlFor={id} className="kf-price__head">
                  <span className="kf-price__icon" aria-hidden>
                    <Icon />
                  </span>
                  <span className="kf-price__text">
                    <b>{t(label)}</b>
                    <small>{t(hint)}</small>
                  </span>
                </label>
                <div className="kf-money kf-price__input">
                  <input
                    id={id}
                    name={key}
                    type="number"
                    inputMode="numeric"
                    min={0}
                    step={1}
                    required
                    value={values[key]}
                    placeholder="0"
                    aria-invalid={!!errors?.[key]}
                    onChange={(e) => setValues((v) => ({ ...v, [key]: e.target.value }))}
                  />
                  <span aria-hidden>Br</span>
                </div>
                {key === "price_per_player" && split != null && values.price_per_player !== String(split) && (
                  <button type="button" className="kf-price__split" onClick={() => setValues((v) => ({ ...v, price_per_player: String(split) }))}>
                    <Split aria-hidden />
                    {t(`Use ${formatBirr(split)}, the hour split ${players} ways`)}
                  </button>
                )}
                {errors?.[key] && (
                  <p className="kf-msg kf-msg--error" role="alert">
                    {errors[key]}
                  </p>
                )}
              </div>
            );
          })}
        </div>
      ) : (
        <p className="kf-pricing__none">{t("No price picked. Players see No price yet until you pick one.")}</p>
      )}
    </div>
  );
}

const NOTES: { label: string; icon: LucideIcon }[] = [
  { label: "Floodlights", icon: Lightbulb },
  { label: "Changing rooms", icon: Shirt },
  { label: "Showers", icon: ShowerHead },
  { label: "Parking", icon: CircleParking },
  { label: "Artificial turf", icon: Sprout },
  { label: "Covered seating", icon: Umbrella },
  { label: "Cafe", icon: Coffee },
];

const hasNote = (text: string, note: string) => new RegExp(`(^|[\\s,.])${note}([\\s,.]|$)`, "i").test(text);

/** The description, with one tap chips for what players ask about most. */
export function AboutInput({ id, initial = "" }: { id: string; initial?: string }) {
  const t = useT();
  const [text, setText] = useState(initial);
  const toggle = (note: string) =>
    setText((cur) => {
      if (hasNote(cur, note)) {
        return cur
          .replace(new RegExp(`(^|[\\s,.])${note}[.,]?`, "i"), "$1")
          .replace(/\s{2,}/g, " ")
          .replace(/^[\s,.]+/, "")
          .trimEnd();
      }
      const base = cur.trimEnd();
      return base ? `${base}${/[.,]$/.test(base) ? "" : "."} ${note}.` : `${note}.`;
    });

  return (
    <div className="kf-field kf-wide kf-about">
      <label className="kf-label" htmlFor={id}>
        {t("Description")}
        <span className="kf-label__opt">{t("Optional")}</span>
      </label>
      <div className="kf-about__notes" role="group" aria-label={t("Add to the description")}>
        {NOTES.map(({ label, icon: Icon }) => (
          <button key={label} type="button" className="kf-chip" aria-pressed={hasNote(text, label)} onClick={() => toggle(label)}>
            <Icon aria-hidden />
            {t(label)}
          </button>
        ))}
      </div>
      <textarea id={id} name="description" value={text} onChange={(e) => setText(e.target.value)} placeholder={t("The surface, the lights, where to park, what to bring")} />
    </div>
  );
}
