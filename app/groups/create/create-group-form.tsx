"use client";

import Link from "next/link";
import { useActionState, useMemo, useState } from "react";
import { CheckCircle2, ArrowLeft, Loader2, AlertCircle } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select } from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { Card, CardContent } from "@/components/ui/card";
import { formatBirr, formatDate, formatTimeRange } from "@/lib/utils";
import { useT } from "@/lib/i18n";
import type { Field, FieldSlot } from "@/types/database";
import { createGroup, type CreateGroupState } from "@/app/groups/actions";

const INITIAL: CreateGroupState = { ok: false };

type FieldWithSlots = Field & { slots: FieldSlot[] };

export function CreateGroupForm({
  fields,
  embedded = false,
}: {
  fields: FieldWithSlots[];
  /** Rendered inside the player console, which supplies its own page padding. */
  embedded?: boolean;
}) {
  const t = useT();
  const [state, formAction, pending] = useActionState(createGroup, INITIAL);

  const [fieldId, setFieldId] = useState(fields[0]?.id ?? "");
  const [slotId, setSlotId] = useState("");

  const slots = useMemo(
    () => fields.find((f) => f.id === fieldId)?.slots ?? [],
    [fields, fieldId],
  );

  if (state.ok) {
    return (
      <div className="container max-w-lg py-20 text-center">
        <CheckCircle2 className="mx-auto h-12 w-12 text-pitch" />
        <h1 className="mt-4 text-2xl font-extrabold">
          {t("Group created!", "ቡድን ተፈጥሯል!")}
        </h1>
        <p className="mt-2 text-muted-foreground">
          {t(
            "Your session is live. Players can now find it on the groups page and apply to join.",
            "የእርስዎ ክፍለ ጊዜ አሁን ቀጥታ ነው። ተጫዋቾች በቡድኖች ገጽ ላይ ሊያገኙት እና ለመቀላቀል ማመልከት ይችላሉ።",
          )}
        </p>
        <div className="mt-6 flex justify-center gap-3">
          {state.groupId && (
            <Button asChild>
              <Link href={`/groups/${state.groupId}`}>
                {t("View group", "ቡድኑን ይመልከቱ")}
              </Link>
            </Button>
          )}
          <Button asChild variant="outline">
            <Link href="/dashboard/player">
              {t("Go to dashboard", "ወደ ዳሽቦርድ ይሂዱ")}
            </Link>
          </Button>
        </div>
      </div>
    );
  }

  return (
    <div className={embedded ? "mx-auto w-full max-w-2xl" : "container max-w-2xl py-10"}>
      <Link
        href="/groups"
        className="mb-6 inline-flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground"
      >
        <ArrowLeft className="h-4 w-4" /> {t("Back to groups", "ወደ ቡድኖች ተመለስ")}
      </Link>

      <h1 className="text-3xl font-extrabold tracking-tight">
        {t("Create a football group", "የእግር ኳስ ቡድን ይፍጠሩ")}
      </h1>
      <p className="mt-2 text-muted-foreground">
        {t(
          "Set up a session on any field & slot, then review applicants who want to join.",
          "በማንኛውም ሜዳ እና ክፍተት ላይ ክፍለ ጊዜ ያዘጋጁ፣ ከዚያ ለመቀላቀል የሚፈልጉ አመልካቾችን ይገምግሙ",
        )}
      </p>

      {fields.length === 0 ? (
        <Card className="mt-6">
          <CardContent className="p-6 text-center text-sm text-muted-foreground">
            {t(
              "There are no fields with open slots yet. Check back once operators publish some.",
              "እስካሁን ክፍት ክፍተት ያላቸው ሜዳዎች የሉም። አንቀሳቃሾች ሲያትሙ ተመልሰው ይመልከቱ።",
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
                  <span>{state.error}</span>
                </div>
              )}

              <div>
                <Label htmlFor="title">{t("Group title", "የቡድን ርዕስ")}</Label>
                <Input
                  id="title"
                  name="title"
                  placeholder={t(
                    "e.g. Tuesday Night 5s at Bole",
                    "ለምሳሌ የማክሰኞ ማታ 5ዎች በቦሌ",
                  )}
                  required
                />
              </div>

              <div>
                <Label htmlFor="desc">{t("Description", "መግለጫ")}</Label>
                <Textarea
                  id="desc"
                  name="description"
                  placeholder={t(
                    "Tell players about the vibe, pace, and what you're looking for…",
                    "ስለ ድባቡ፣ ፍጥነቱ እና ስለሚፈልጉት ነገር ለተጫዋቾች ይንገሩ…",
                  )}
                />
              </div>

              <div className="grid gap-4 sm:grid-cols-2">
                <div>
                  <Label htmlFor="field">{t("Field", "ሜዳ")}</Label>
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
                  <Label htmlFor="slot">{t("Time slot", "የሰዓት ክፍተት")}</Label>
                  <Select
                    id="slot"
                    name="slot_id"
                    value={slotId}
                    onChange={(e) => setSlotId(e.target.value)}
                  >
                    <option value="">
                      {t("No specific slot", "የተወሰነ ክፍተት የለም")}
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
                        "ለዚህ ሜዳ ክፍት ክፍተት የለም: ሌላ ይምረጡ ወይም ባዶ ይተዉት",
                      )}
                    </p>
                  )}
                </div>
              </div>

              <div className="grid gap-4 sm:grid-cols-3">
                <div>
                  <Label htmlFor="skill">{t("Skill level", "የክህሎት ደረጃ")}</Label>
                  <Select id="skill" name="skill_level" defaultValue="intermediate">
                    <option value="beginner">{t("Beginner", "ጀማሪ")}</option>
                    <option value="intermediate">{t("Intermediate", "መካከለኛ")}</option>
                    <option value="advanced">{t("Advanced", "የተራቀቀ")}</option>
                    <option value="mixed">{t("Mixed", "የተቀላቀለ")}</option>
                  </Select>
                </div>
                <div>
                  <Label htmlFor="max">{t("Max players", "ከፍተኛ የተጫዋቾች ብዛት")}</Label>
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
                  <Label htmlFor="price">{t("Price / player", "ዋጋ/ተጫዋች")}</Label>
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
                  "ቦታዎችን መምረጥ አያስፈልግም፣ ተጫዋቾች በቀላሉ ይቀላቀላሉ፣ ቡድኖችም በጨዋታ ጊዜ በፍትሃዊነት ይመዘናሉ",
                )}
              </p>

              <Button type="submit" size="lg" className="w-full" disabled={pending}>
                {pending && <Loader2 className="h-4 w-4 animate-spin" />}
                {t("Create group", "ቡድን ፍጠር")}
              </Button>
            </form>
          </CardContent>
        </Card>
      )}
    </div>
  );
}
