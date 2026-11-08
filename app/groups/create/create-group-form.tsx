"use client";

import Link from "next/link";
import { useActionState, useMemo, useState } from "react";
import {
  CheckCircle2,
  ArrowLeft,
  Loader2,
  AlertCircle,
  ChevronDown,
  Scale,
  Users,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select } from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { Card, CardContent } from "@/components/ui/card";
import { formatBirr, formatDate, formatTimeRange } from "@/lib/utils";
import { useLanguage } from "@/lib/i18n";
import { groupErrorCopy } from "@/lib/groups/errors";
import type { Field, FieldSlot } from "@/types/database";
import { createGroup, type CreateGroupState } from "@/app/groups/actions";

const INITIAL: CreateGroupState = { ok: false };

type FieldWithSlots = Field & { slots: FieldSlot[] };

export function CreateGroupForm({
  fields,
  embedded = false,
}: {
  fields: FieldWithSlots[];
  /** Rendered inside the player console, in the console's own card and form vocabulary. */
  embedded?: boolean;
}) {
  const { lang, t } = useLanguage();
  const [state, formAction, pending] = useActionState(createGroup, INITIAL);

  const [fieldId, setFieldId] = useState(fields[0]?.id ?? "");
  const [slotId, setSlotId] = useState("");
  const [maxPlayers, setMaxPlayers] = useState("10");

  const slots = useMemo(
    () => fields.find((f) => f.id === fieldId)?.slots ?? [],
    [fields, fieldId],
  );
  const slot = slots.find((s) => s.id === slotId) ?? null;

  if (embedded) {
    if (state.ok) {
      return (
        <section className="pk-card text-center">
          <span className="pk-card__icon pk-card__icon--lg mx-auto">
            <CheckCircle2 className="h-5 w-5" />
          </span>
          <h2 className="pk-card__title !mt-3">{t("Group created!")}</h2>
          <p className="pk-card__desc !mx-auto max-w-md">
            {t(
              "Your group is live. Invite your friends from its page, or wait for players to apply.",
            )}
          </p>
          {state.bookError && (
            <p className="pk-help !mx-auto max-w-md">
              {t(
                "The first match couldn't be booked: that slot was just taken. Book another from the group's page.",
              )}
            </p>
          )}
          <div className="mt-5 flex flex-wrap justify-center gap-3">
            {state.groupId && (
              <Link href={`/groups/${state.groupId}`} className="pk-btn pk-btn--primary">
                {t("View group")}
              </Link>
            )}
            <Link href="/dashboard/player" className="pk-btn pk-btn--secondary">
              {t("Go to dashboard")}
            </Link>
          </div>
        </section>
      );
    }

    if (fields.length === 0) {
      return (
        <section className="pk-card">
          <div className="pk-empty">
            <p className="pk-empty__title">{t("No open slots yet")}</p>
            <p className="pk-empty__sub">
              {t(
                "There are no fields with open slots yet. Check back once operators publish some.",
              )}
            </p>
            <Link href="/fields" className="pk-btn pk-btn--primary pk-btn--sm">
              {t("Browse fields")}
            </Link>
          </div>
        </section>
      );
    }

    const heads = Math.max(2, Number(maxPlayers) || 0);
    const perHead = slot ? Math.ceil(slot.price / heads) : 0;

    return (
      <section className="pk-card">
        <div className="pk-card__head">
          <span className="pk-card__icon">
            <Users className="h-3.5 w-3.5" />
          </span>
          <div>
            <h2 className="pk-card__title">{t("Session details")}</h2>
            <p className="pk-card__desc">
              {t(
                "Set up a session on any field & slot, then review applicants who want to join.",
              )}
            </p>
          </div>
        </div>

        <form action={formAction} className="pk-form">
          {state.error && (
            <div
              role="alert"
              className="pk-alert flex items-start gap-2"
            >
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
              <span>{state.error === "already in a group" ? groupErrorCopy(state.error, t, lang) : state.error}</span>
            </div>
          )}

          <div>
            <label className="pk-label" htmlFor="title">
              {t("Group title")}
            </label>
            <input
              id="title"
              name="title"
              className="pk-input"
              placeholder={t("e.g. Tuesday Night 5s at Bole")}
              required
            />
          </div>

          <div>
            <label className="pk-label" htmlFor="desc">
              {t("Description")}
            </label>
            <textarea
              id="desc"
              name="description"
              className="pk-input pk-input--area"
              placeholder={t(
                "Tell players about the vibe, pace, and what you're looking for…",
              )}
            />
          </div>

          <div className="pk-form__section">
            <p className="pk-form__eyebrow">{t("Where and when")}</p>
            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <label className="pk-label" htmlFor="field">
                  {t("Field")}
                </label>
                <div className="relative">
                  <select
                    id="field"
                    name="field_id"
                    className="pk-input appearance-none !pr-9"
                    value={fieldId}
                    onChange={(e) => {
                      setFieldId(e.target.value);
                      setSlotId("");
                    }}
                  >
                    {fields.map((f) => (
                      <option key={f.id} value={f.id}>
                        {f.name} · {f.sub_city}
                      </option>
                    ))}
                  </select>
                  <ChevronDown className="pointer-events-none absolute right-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[var(--pk-faint)]" />
                </div>
              </div>
              <div>
                <label className="pk-label" htmlFor="slot">
                  {t("First match (optional)")}
                </label>
                <div className="relative">
                  <select
                    id="slot"
                    name="slot_id"
                    className="pk-input appearance-none !pr-9"
                    value={slotId}
                    onChange={(e) => setSlotId(e.target.value)}
                  >
                    <option value="">{t("Book later")}</option>
                    {slots.map((s) => (
                      <option key={s.id} value={s.id}>
                        {formatDate(s.date)} · {formatTimeRange(s.start_time, s.end_time)} ·{" "}
                        {formatBirr(s.price)}
                      </option>
                    ))}
                  </select>
                  <ChevronDown className="pointer-events-none absolute right-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[var(--pk-faint)]" />
                </div>
                {slots.length === 0 && (
                  <p className="pk-help">
                    {t(
                      "No open slots for this field: pick another or leave it unset.",
                    )}
                  </p>
                )}
              </div>
            </div>
          </div>

          <div className="pk-form__section">
            <p className="pk-form__eyebrow">{t("Players and price")}</p>
            <div className="grid gap-4 sm:grid-cols-3">
              <div>
                <label className="pk-label" htmlFor="skill">
                  {t("Skill level")}
                </label>
                <div className="relative">
                  <select
                    id="skill"
                    name="skill_level"
                    className="pk-input appearance-none !pr-9"
                    defaultValue="intermediate"
                  >
                    <option value="beginner">{t("Beginner")}</option>
                    <option value="intermediate">{t("Intermediate")}</option>
                    <option value="advanced">{t("Advanced")}</option>
                    <option value="mixed">{t("Mixed")}</option>
                  </select>
                  <ChevronDown className="pointer-events-none absolute right-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[var(--pk-faint)]" />
                </div>
              </div>
              <div>
                <label className="pk-label" htmlFor="max">
                  {t("Max players")}
                </label>
                <input
                  id="max"
                  name="max_players"
                  className="pk-input"
                  type="number"
                  min={2}
                  max={22}
                  value={maxPlayers}
                  onChange={(e) => setMaxPlayers(e.target.value)}
                />
              </div>
              <div>
                <label className="pk-label" htmlFor="price">
                  {t("Price / player")}
                </label>
                <input
                  id="price"
                  name="price_per_player"
                  className="pk-input"
                  type="number"
                  min={0}
                  defaultValue={120}
                />
              </div>
            </div>
            {slot && (
              <p className="pk-help !mt-0">
                {t(
                  `This slot costs ${formatBirr(slot.price)}. Split across ${heads} players that is about ${formatBirr(perHead)} each.`,
                )}
              </p>
            )}
          </div>

          <p className="flex items-start gap-2 rounded-[0.75rem] bg-[var(--pk-input)] px-3 py-2.5 text-[0.75rem] leading-relaxed text-[var(--pk-muted)]">
            <Scale className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[var(--pk-green)]" />
            <span>
              {t(
                "No need to pick positions, players just join, and teams are balanced fairly at game time.",
              )}
            </span>
          </p>

          <button type="submit" className="pk-btn pk-btn--primary pk-btn--block" disabled={pending}>
            {pending && <Loader2 className="h-4 w-4 animate-spin" />}
            {t("Create group")}
          </button>
        </form>
      </section>
    );
  }

  if (state.ok) {
    return (
      <div className="container max-w-lg py-20 text-center">
        <CheckCircle2 className="mx-auto h-12 w-12 text-pitch" />
        <h1 className="mt-4 text-2xl font-extrabold">
          {t("Group created!")}
        </h1>
        <p className="mt-2 text-muted-foreground">
          {t(
            "Your session is live. Players can now find it on the groups page and apply to join.",
          )}
        </p>
        <div className="mt-6 flex justify-center gap-3">
          {state.groupId && (
            <Button asChild>
              <Link href={`/groups/${state.groupId}`}>
                {t("View group")}
              </Link>
            </Button>
          )}
          <Button asChild variant="outline">
            <Link href="/dashboard/player">
              {t("Go to dashboard")}
            </Link>
          </Button>
        </div>
      </div>
    );
  }

  return (
    <div className="container max-w-2xl py-10">
      <Link
        href="/groups"
        className="mb-6 inline-flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground"
      >
        <ArrowLeft className="h-4 w-4" /> {t("Back to groups")}
      </Link>

      <h1 className="text-3xl font-extrabold tracking-tight">
        {t("Create a football group")}
      </h1>
      <p className="mt-2 text-muted-foreground">
        {t(
          "Set up a session on any field & slot, then review applicants who want to join.",
        )}
      </p>

      {fields.length === 0 ? (
        <Card className="mt-6">
          <CardContent className="p-6 text-center text-sm text-muted-foreground">
            {t(
              "There are no fields with open slots yet. Check back once operators publish some.",
            )}
          </CardContent>
        </Card>
      ) : (
        <Card className="mt-6">
          <CardContent className="p-6">
            <form action={formAction} className="space-y-5">
              {state.error && (
                <div
                  role="alert"
                  className="flex items-start gap-2 rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-700 dark:border-red-900/50 dark:bg-red-950/40 dark:text-red-300"
                >
                  <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
                  <span>{state.error === "already in a group" ? groupErrorCopy(state.error, t, lang) : state.error}</span>
                </div>
              )}

              <div>
                <Label htmlFor="title">{t("Group title")}</Label>
                <Input
                  id="title"
                  name="title"
                  placeholder={t(
                    "e.g. Tuesday Night 5s at Bole",
                  )}
                  required
                />
              </div>

              <div>
                <Label htmlFor="desc">{t("Description")}</Label>
                <Textarea
                  id="desc"
                  name="description"
                  placeholder={t(
                    "Tell players about the vibe, pace, and what you're looking for…",
                  )}
                />
              </div>

              <div className="grid gap-4 sm:grid-cols-2">
                <div>
                  <Label htmlFor="field">{t("Field")}</Label>
                  <Select
                    id="field"
                    name="field_id"
                    value={fieldId}
                    onChange={(e) => {
                      setFieldId(e.target.value);
                      setSlotId("");
                    }}
                  >
                    {fields.map((f) => (
                      <option key={f.id} value={f.id}>
                        {f.name} · {f.sub_city}
                      </option>
                    ))}
                  </Select>
                </div>
                <div>
                  <Label htmlFor="slot">{t("First match (optional)")}</Label>
                  <Select
                    id="slot"
                    name="slot_id"
                    value={slotId}
                    onChange={(e) => setSlotId(e.target.value)}
                  >
                    <option value="">
                      {t("Book later")}
                    </option>
                    {slots.map((s) => (
                      <option key={s.id} value={s.id}>
                        {formatDate(s.date)} ·{" "}
                        {formatTimeRange(s.start_time, s.end_time)} ·{" "}
                        {formatBirr(s.price)}
                      </option>
                    ))}
                  </Select>
                  {slots.length === 0 && (
                    <p className="mt-1 text-xs text-muted-foreground">
                      {t(
                        "No open slots for this field: pick another or leave it unset.",
                      )}
                    </p>
                  )}
                </div>
              </div>

              <div className="grid gap-4 sm:grid-cols-3">
                <div>
                  <Label htmlFor="skill">{t("Skill level")}</Label>
                  <Select id="skill" name="skill_level" defaultValue="intermediate">
                    <option value="beginner">{t("Beginner")}</option>
                    <option value="intermediate">{t("Intermediate")}</option>
                    <option value="advanced">{t("Advanced")}</option>
                    <option value="mixed">{t("Mixed")}</option>
                  </Select>
                </div>
                <div>
                  <Label htmlFor="max">{t("Max players")}</Label>
                  <Input
                    id="max"
                    name="max_players"
                    type="number"
                    min={2}
                    max={22}
                    defaultValue={10}
                  />
                </div>
                <div>
                  <Label htmlFor="price">{t("Price / player")}</Label>
                  <Input
                    id="price"
                    name="price_per_player"
                    type="number"
                    min={0}
                    defaultValue={120}
                  />
                </div>
              </div>

              <p className="rounded-lg bg-muted/60 p-3 text-xs text-muted-foreground">
                {t(
                  "No need to pick positions, players just join, and teams are balanced fairly at game time.",
                )}
              </p>

              <Button type="submit" size="lg" className="w-full" disabled={pending}>
                {pending && <Loader2 className="h-4 w-4 animate-spin" />}
                {t("Create group")}
              </Button>
            </form>
          </CardContent>
        </Card>
      )}
    </div>
  );
}
