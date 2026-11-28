"use client";

// The Football preferences tab: what the player plays and where and when they
// like to play. The positions and skill sit on the profile; the rest is
// private (player_preferences). All of it feeds the match score.

import { useState, useTransition } from "react";
import { Check, Loader2, X } from "lucide-react";
import { SelectMenu } from "@/components/ui/select-menu";
import { saveFootballPreferences } from "./actions";
import { useT } from "@/lib/i18n";
import { cn } from "@/lib/utils";
import {
  FIELD_TYPES,
  PLAY_TIMES,
  POSITIONS,
  SUB_CITIES,
  type FieldType,
  type PlayerPreferences,
  type PlayTime,
  type Position,
  type Profile,
  type SkillLevel,
} from "@/types/database";

const POSITION_LABEL: Record<Position, string> = {
  goalkeeper: "Goalkeeper",
  defender: "Defender",
  midfielder: "Midfielder",
  forward: "Forward",
};
const PLAY_TIME_LABEL: Record<PlayTime, [string, string]> = {
  morning: ["Morning", "before 12:00"],
  afternoon: ["Afternoon", "12:00 to 17:00"],
  evening: ["Evening", "from 17:00"],
};

export function FootballPreferences({
  profile,
  prefs,
  needsMigration,
}: {
  profile: Profile;
  prefs: PlayerPreferences;
  needsMigration: boolean;
}) {
  const t = useT();
  const [preferred, setPreferred] = useState<Position | "">(profile.preferred_position ?? "");
  const [secondary, setSecondary] = useState<Position | "">(profile.secondary_position ?? "");
  const [skill, setSkill] = useState<SkillLevel>(profile.skill_level === "mixed" ? "intermediate" : profile.skill_level);
  const [fieldSize, setFieldSize] = useState<FieldType | "">(prefs.field_size ?? "");
  const [areas, setAreas] = useState<string[]>(prefs.sub_cities);
  const [times, setTimes] = useState<PlayTime[]>(prefs.play_times);
  const [distance, setDistance] = useState(prefs.max_distance_km);
  const [status, setStatus] = useState<{ ok: boolean; text: string } | null>(null);
  const [saving, start] = useTransition();

  const positionOptions = (other: string) => [
    { value: "", label: t("No preference") },
    ...POSITIONS.filter((p) => p !== other).map((p) => ({ value: p, label: t(POSITION_LABEL[p]) })),
  ];
  const touched = () => setStatus(null);

  const save = () =>
    start(async () => {
      const res = await saveFootballPreferences({
        preferred_position: preferred || null,
        secondary_position: secondary || null,
        skill_level: skill,
        field_size: fieldSize || null,
        sub_cities: areas,
        play_times: times,
        max_distance_km: distance,
      });
      setStatus(res.ok ? { ok: true, text: t("Preferences saved") } : { ok: false, text: res.error ?? t("Could not save.") });
    });

  return (
    <section className="pk-set__card" aria-labelledby="set-football">
      <h2 id="set-football" className="pk-set__title">
        {t("Your football preferences")}
      </h2>
      <p className="pk-set__lead">{t("Help us find the best matches and groups for you.")}</p>

      {needsMigration && (
        <p className="pk-set__notice" role="status">
          {t("Football preferences aren't set up on this server yet: supabase/migration-football-preferences.sql has to run in the Supabase SQL editor.")}
        </p>
      )}

      <div className="pk-set__rows">
        <div className="pk-set__row">
          <label htmlFor="pref-position">{t("Preferred position")}</label>
          <SelectMenu
            className="pk-set__select"
            id="pref-position"
            value={preferred}
            options={positionOptions(secondary)}
            onChange={(v) => {
              setPreferred(v as Position | "");
              touched();
            }}
          />
        </div>
        <div className="pk-set__row">
          <label htmlFor="pref-second">{t("Secondary position")}</label>
          <SelectMenu
            className="pk-set__select"
            id="pref-second"
            value={secondary}
            options={positionOptions(preferred)}
            onChange={(v) => {
              setSecondary(v as Position | "");
              touched();
            }}
          />
        </div>
        <div className="pk-set__row">
          <label htmlFor="pref-skill">{t("Skill level")}</label>
          <SelectMenu
            className="pk-set__select"
            id="pref-skill"
            value={skill}
            options={[
              { value: "beginner", label: t("Beginner") },
              { value: "intermediate", label: t("Intermediate") },
              { value: "advanced", label: t("Advanced") },
            ]}
            onChange={(v) => {
              setSkill(v as SkillLevel);
              touched();
            }}
          />
        </div>
        <div className="pk-set__row">
          <label htmlFor="pref-size">{t("Preferred field size")}</label>
          <SelectMenu
            className="pk-set__select"
            id="pref-size"
            value={fieldSize}
            options={[{ value: "", label: t("Any size") }, ...FIELD_TYPES.map((f) => ({ value: f, label: f }))]}
            onChange={(v) => {
              setFieldSize(v as FieldType | "");
              touched();
            }}
          />
        </div>
      </div>

      <div className="pk-set__group">
        <p className="pk-set__label" id="pref-areas">
          {t("Preferred sub cities")}
        </p>
        <div className="pk-set__chips" aria-labelledby="pref-areas">
          {areas.map((a) => (
            <button
              key={a}
              type="button"
              className="pk-set__chip"
              aria-label={t(`Remove ${a}`)}
              onClick={() => {
                setAreas(areas.filter((x) => x !== a));
                touched();
              }}
            >
              {a}
              <X className="h-3.5 w-3.5" aria-hidden />
            </button>
          ))}
          {areas.length < SUB_CITIES.length && (
            <SelectMenu
              className="pk-set__select pk-set__add"
              aria-label={t("Add a sub city")}
              value=""
              options={[
                { value: "", label: areas.length ? t("Add another") : t("Add a sub city") },
                ...SUB_CITIES.filter((c) => !areas.includes(c)).map((c) => ({ value: c, label: c })),
              ]}
              onChange={(v) => {
                if (v) setAreas([...areas, v]);
                touched();
              }}
            />
          )}
        </div>
      </div>

      <fieldset className="pk-set__group pk-set__times">
        <legend className="pk-set__label">{t("Preferred play time")}</legend>
        {PLAY_TIMES.map((p) => {
          const on = times.includes(p);
          return (
            <label key={p} className={cn("pk-set__check", on && "is-on")}>
              <input
                type="checkbox"
                checked={on}
                onChange={() => {
                  setTimes(on ? times.filter((x) => x !== p) : [...times, p]);
                  touched();
                }}
              />
              <span className="pk-set__box" aria-hidden>
                <Check className="h-3.5 w-3.5" strokeWidth={3} />
              </span>
              <span>
                {t(PLAY_TIME_LABEL[p][0])} <small>({t(PLAY_TIME_LABEL[p][1])})</small>
              </span>
            </label>
          );
        })}
      </fieldset>

      <div className="pk-set__group">
        <label className="pk-set__label" htmlFor="pref-distance">
          {t("Maximum travel distance")}
        </label>
        <div className="pk-set__range">
          <input
            id="pref-distance"
            type="range"
            min={1}
            max={30}
            step={1}
            value={distance}
            style={{ "--fill": `${((distance - 1) / 29) * 100}%` } as React.CSSProperties}
            onChange={(e) => {
              setDistance(Number(e.target.value));
              touched();
            }}
          />
          <output htmlFor="pref-distance">{t(`${distance} km`)}</output>
        </div>
      </div>

      <div className="pk-set__foot">
        {status && (
          <p className={cn("pk-set__status", status.ok ? "is-ok" : "is-bad")} role="status">
            {status.text}
          </p>
        )}
        <button type="button" className="pk-btn pk-btn--primary pk-set__save" disabled={saving || needsMigration} onClick={save}>
          {saving && <Loader2 className="h-4 w-4 animate-spin" aria-hidden />}
          {t("Save preferences")}
        </button>
      </div>
    </section>
  );
}
