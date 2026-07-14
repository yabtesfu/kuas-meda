"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import { CheckCircle2, ArrowLeft } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select } from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { Card, CardContent } from "@/components/ui/card";
import { useSession } from "@/lib/auth";
import { getFields, getSlotsForField } from "@/lib/mock-data";
import { formatBirr, formatDate, formatTimeRange } from "@/lib/utils";
import { useT } from "@/lib/i18n";

export default function CreateGroupPage() {
  const t = useT();
  const { user, loading } = useSession();
  const fields = useMemo(() => getFields(), []);

  const [fieldId, setFieldId] = useState(fields[0]?.id ?? "");
  const [slotId, setSlotId] = useState("");
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [skill, setSkill] = useState("intermediate");
  const [maxPlayers, setMaxPlayers] = useState(10);
  const [price, setPrice] = useState(120);
  const [created, setCreated] = useState(false);

  const slots = useMemo(
    () => (fieldId ? getSlotsForField(fieldId).filter((s) => s.status === "available") : []),
    [fieldId],
  );

  if (created) {
    return (
      <div className="container max-w-lg py-20 text-center">
        <CheckCircle2 className="mx-auto h-12 w-12 text-pitch" />
        <h1 className="mt-4 text-2xl font-extrabold">
          {t("Group created!", "ቡድን ተፈጥሯል!")}
        </h1>
        <p className="mt-2 text-muted-foreground">
          {t("Your session", "የእርስዎ ክፍለ ጊዜ")} “{title || t("New group", "አዲስ ቡድን")}”{" "}
          {t(
            "is live. Players can now find it on the groups page and apply to join.",
            "አሁን ቀጥታ ነው። ተጫዋቾች በቡድኖች ገጽ ላይ ሊያገኙት እና ለመቀላቀል ማመልከት ይችላሉ",
          )}
        </p>
        <div className="mt-6 flex justify-center gap-3">
          <Button asChild>
            <Link href="/groups">{t("View all groups", "ሁሉንም ቡድኖች ይመልከቱ")}</Link>
          </Button>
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
    <div className="container max-w-2xl py-10">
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

      {!loading && !user && (
        <div className="mt-4 rounded-lg border border-amber-200 bg-amber-50 p-3 text-sm text-amber-800 dark:border-amber-500/30 dark:bg-amber-500/10 dark:text-amber-300">
          {t(
            "You're not logged in, this demo will still let you create a group, but",
            "አልገቡም፣ ይህ ማሳያ አሁንም ቡድን እንዲፈጥሩ ይፈቅድልዎታል፣ ነገር ግን",
          )}{" "}
          <Link href="/login" className="font-semibold underline">
            {t("log in", "ይግቡ")}
          </Link>{" "}
          {t("to save it to your dashboard.", "ወደ ዳሽቦርድዎ ለማስቀመጥ")}
        </div>
      )}

      <Card className="mt-6">
        <CardContent className="p-6">
          <form
            onSubmit={(e) => {
              e.preventDefault();
              setCreated(true);
            }}
            className="space-y-5"
          >
            <div>
              <Label htmlFor="title">{t("Group title", "የቡድን ርዕስ")}</Label>
              <Input
                id="title"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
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
                value={description}
                onChange={(e) => setDescription(e.target.value)}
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
                  value={fieldId}
                  onChange={(e) => {
                    setFieldId(e.target.value);
                    setSlotId("");
                  }}
                >
                  {fields.map((f) => (
                    <option key={f.id} value={f.id}>
                      {f.name} Â· {f.sub_city}
                    </option>
                  ))}
                </Select>
              </div>
              <div>
                <Label htmlFor="slot">{t("Time slot", "የሰዓት ክፍተት")}</Label>
                <Select
                  id="slot"
                  value={slotId}
                  onChange={(e) => setSlotId(e.target.value)}
                  required
                >
                  <option value="">{t("Select a slot…", "ክፍተት ይምረጡ…")}</option>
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
                      "No open slots for this field: pick another.",
                      "ለዚህ ሜዳ ክፍት ክፍተት የለም: ሌላ ይምረጡ",
                    )}
                  </p>
                )}
              </div>
            </div>

            <div className="grid gap-4 sm:grid-cols-3">
              <div>
                <Label htmlFor="skill">{t("Skill level", "የክህሎት ደረጃ")}</Label>
                <Select
                  id="skill"
                  value={skill}
                  onChange={(e) => setSkill(e.target.value)}
                >
                  <option value="beginner">{t("Beginner", "ጀማሪ")}</option>
                  <option value="intermediate">{t("Intermediate", "መካከለኛ")}</option>
                  <option value="advanced">{t("Advanced", "የተራቀቀ")}</option>
                  <option value="mixed">{t("Mixed", "የተቀላቀለ")}</option>
                </Select>
              </div>
              <div>
                <Label htmlFor="max">
                  {t("Max players", "ከፍተኛ የተጫዋቾች ብዛት")}
                </Label>
                <Input
                  id="max"
                  type="number"
                  min={2}
                  max={22}
                  value={maxPlayers}
                  onChange={(e) => setMaxPlayers(Number(e.target.value))}
                />
              </div>
              <div>
                <Label htmlFor="price">{t("Price / player", "ዋጋ/ተጫዋች")}</Label>
                <Input
                  id="price"
                  type="number"
                  min={0}
                  value={price}
                  onChange={(e) => setPrice(Number(e.target.value))}
                />
              </div>
            </div>

            <p className="rounded-lg bg-muted/60 p-3 text-xs text-muted-foreground">
              {t(
                "No need to pick positions, players just join, and teams are balanced fairly at game time.",
                "ቦታዎችን መምረጥ አያስፈልግም፣ ተጫዋቾች በቀላሉ ይቀላቀላሉ፣ ቡድኖችም በጨዋታ ጊዜ በፍትሃዊነት ይመዘናሉ",
              )}
            </p>

            <Button type="submit" size="lg" className="w-full">
              {t("Create group", "ቡድን ፍጠር")}
            </Button>
          </form>
        </CardContent>
      </Card>
    </div>
  );
}
