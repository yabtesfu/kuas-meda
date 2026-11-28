"use client";

import { useLanguage } from "@/lib/i18n";
import { POSITIONS, type Position } from "@/types/database";

export const POSITION_LABEL: Record<Position, string> = {
  goalkeeper: "Goalkeeper",
  defender: "Defender",
  midfielder: "Midfielder",
  forward: "Forward",
};

/**
 * How many players of each position a group still needs, as need_<position>
 * fields for createGroup and updateGroup. Zero everywhere means any player
 * will do.
 */
export function PositionsNeededField({ initial }: { initial?: Partial<Record<Position, number>> | null }) {
  const { t } = useLanguage();
  return (
    <fieldset className="pk-needs">
      <legend className="pk-label">{t("Positions needed")}</legend>
      <div className="pk-needs__grid">
        {POSITIONS.map((p) => (
          <label key={p} className="pk-needs__cell">
            <span>{t(POSITION_LABEL[p])}</span>
            <input
              type="number"
              name={`need_${p}`}
              min={0}
              max={20}
              defaultValue={initial?.[p] ?? 0}
              className="pk-input"
              inputMode="numeric"
            />
          </label>
        ))}
      </div>
      <p className="pk-help">{t("Leave them at 0 when any player will do. Teams are still balanced at game time.")}</p>
    </fieldset>
  );
}
