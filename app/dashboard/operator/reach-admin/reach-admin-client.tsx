"use client";

import { useActionState, useState } from "react";
import { AlertCircle, Check, Loader2, Moon, Send, Sun } from "lucide-react";
import { Reveal } from "@/components/reveal";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select } from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { useT, useLanguage } from "@/lib/i18n";
import { useTheme } from "@/components/theme-provider";
import { cn } from "@/lib/utils";
import { REACH_ADMIN_TOPICS, type ReachAdminTopic } from "@/lib/operator/reach-admin";
import { reachAdmin, type ActionState } from "../actions";

const INITIAL: ActionState = { ok: false };

interface FieldOption {
  id: string;
  name: string;
}

/**
 * "Reach the admin", per the design: a centred, single column form under the
 * editorial headline, with a green glow behind it. Sends land in the admin's
 * disputes queue; the page flips to a confirmation and offers "Send another".
 */
export default function ReachAdminClient({
  name,
  phone,
  fields,
}: {
  name: string;
  phone: string | null;
  fields: FieldOption[];
}) {
  const t = useT();
  const { lang, toggle: toggleLang } = useLanguage();
  const { toggle: toggleTheme } = useTheme();
  // "Send another" bumps the key, which remounts the form with fresh action
  // state instead of trying to reset useActionState by hand.
  const [formKey, setFormKey] = useState(0);

  return (
    <div className="relative">
      <span
        aria-hidden
        className="pointer-events-none absolute -top-[120px] left-1/2 h-[420px] w-[640px] max-w-[100vw] -translate-x-1/2 rounded-full bg-[radial-gradient(ellipse,rgba(74,222,128,0.18),transparent_70%)]"
      />

      <header className="relative mb-6 hidden items-center justify-end gap-2 lg:flex">
        <Button
          type="button"
          variant="outline"
          size="sm"
          onClick={toggleLang}
          translate="no"
          className="notranslate"
          aria-label={lang === "am" ? "Switch to English" : "ወደ አማርኛ ቀይር"}
        >
          <span
            className={cn("font-bold", lang === "en" ? "text-pitch" : "text-muted-foreground")}
          >
            EN
          </span>
          <span className="text-muted-foreground/40">/</span>
          <span
            className={cn(
              "font-ethiopic font-bold",
              lang === "am" ? "text-pitch" : "text-muted-foreground",
            )}
          >
            አማ
          </span>
        </Button>
        <Button
          type="button"
          variant="outline"
          size="icon"
          onClick={toggleTheme}
          aria-label={t("Toggle light or dark theme", "ብርሃን ወይም ጨለማ ገጽታ ቀይር")}
        >
          <Sun className="hidden dark:block" />
          <Moon className="dark:hidden" />
        </Button>
      </header>

      <div className="relative mx-auto max-w-[720px] pb-8 pt-2 sm:pt-6">
        <Reveal as="header" className="mb-7 text-center">
          <span className="kx-eyebrow">
            {t("For serious matters only", "ለከባድ ጉዳዮች ብቻ")}
          </span>
          {lang === "am" ? (
            <h1
              lang="am"
              className="mt-3 font-ethiopic text-[length:clamp(1.9rem,3.4vw,2.7rem)] font-normal leading-[1.2]"
            >
              አስተዳዳሪውን ያግኙ።
            </h1>
          ) : (
            <>
              <span className="sr-only">Reach the admin.</span>
              <h1
                aria-hidden="true"
                lang="tr"
                className="kx-editorial mt-3 text-[length:clamp(2.2rem,4vw,3.2rem)] text-foreground"
              >
                Reach the{" "}
                <span className="kx-editorial__accent text-pitch dark:text-pitch-light">
                  admin
                </span>
                .
              </h1>
            </>
          )}
          <p className="mx-auto mt-3.5 max-w-[44ch] text-[0.95rem] text-muted-foreground [text-wrap:pretty]">
            {t(
              "Disputes, ban appeals, money conflicts. For everyday app issues, use Support instead.",
              "አለመግባባቶች፣ የእገዳ ይግባኞች፣ የክፍያ ግጭቶች። ለተራ የመተግበሪያ ችግሮች ድጋፍን ይጠቀሙ።",
            )}
          </p>
        </Reveal>

        <ReachAdminForm
          key={formKey}
          name={name}
          phone={phone}
          fields={fields}
          onSendAnother={() => setFormKey((k) => k + 1)}
        />
      </div>
    </div>
  );
}

function ReachAdminForm({
  name,
  phone,
  fields,
  onSendAnother,
}: {
  name: string;
  phone: string | null;
  fields: FieldOption[];
  onSendAnother: () => void;
}) {
  const t = useT();
  const [state, formAction, pending] = useActionState(reachAdmin, INITIAL);
  const [topic, setTopic] = useState<ReachAdminTopic>("dispute");

  if (state.ok) {
    return (
      <Reveal className="reveal-pop">
        <Card className="admin-card border-pitch/35 px-6 py-9 text-center">
          <span className="mx-auto grid h-[52px] w-[52px] place-items-center rounded-full bg-emerald-100 text-emerald-800 dark:bg-emerald-500/15 dark:text-emerald-300">
            <Check className="h-6 w-6" />
          </span>
          <p className="mt-3.5 text-[1.1rem] font-bold">
            {t("Sent to the admin", "ወደ አስተዳዳሪው ተልኳል")}
          </p>
          <p className="mx-auto mt-1.5 max-w-[38ch] text-[0.85rem] text-muted-foreground">
            {t(
              "An admin reviews every message and calls you back.",
              "አስተዳዳሪ እያንዳንዱን መልእክት ገምግሞ ይደውልልዎታል።",
            )}
          </p>
          <Button
            type="button"
            variant="outline"
            size="sm"
            className="mt-4"
            onClick={onSendAnother}
          >
            {t("Send another", "ሌላ ላክ")}
          </Button>
        </Card>
      </Reveal>
    );
  }

  return (
    <Reveal delay={80} className="reveal-pop">
      <Card className="admin-card border-pitch/35 p-5 sm:p-6">
        <form action={formAction} className="grid gap-3.5">
          {state.error && (
            <div
              role="alert"
              className="flex items-start gap-2 rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-700 dark:border-red-900/50 dark:bg-red-950/40 dark:text-red-300"
            >
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
              <span>{state.error}</span>
            </div>
          )}

          <div className="grid gap-3.5 sm:grid-cols-2">
            <div>
              <Label htmlFor="ra-name">{t("Full name", "ሙሉ ስም")}</Label>
              <Input id="ra-name" value={name} readOnly className="bg-muted/50" />
            </div>
            <div>
              <Label htmlFor="ra-phone">{t("Phone number", "ስልክ ቁጥር")}</Label>
              <Input
                id="ra-phone"
                name="phone"
                type="tel"
                inputMode="tel"
                autoComplete="tel"
                defaultValue={phone ?? ""}
                placeholder="+251 9 27 36 43 21"
              />
            </div>
          </div>

          <div>
            <Label htmlFor="ra-topic">{t("What is it about", "ስለ ምንድን ነው")}</Label>
            <Select
              id="ra-topic"
              name="topic"
              value={topic}
              onChange={(e) => setTopic(e.target.value as ReachAdminTopic)}
            >
              {REACH_ADMIN_TOPICS.map((o) => (
                <option key={o.value} value={o.value}>
                  {t(o.label, o.labelAm)}
                </option>
              ))}
            </Select>
          </div>

          {topic === "field" && fields.length > 0 && (
            <div>
              <Label htmlFor="ra-field">{t("Which field", "የትኛው ሜዳ")}</Label>
              <Select id="ra-field" name="field_id" defaultValue={fields[0].id}>
                {fields.map((f) => (
                  <option key={f.id} value={f.id}>
                    {f.name}
                  </option>
                ))}
              </Select>
            </div>
          )}

          <div>
            <Label htmlFor="ra-message">{t("Message", "መልእክት")}</Label>
            <Textarea
              id="ra-message"
              name="message"
              required
              minLength={10}
              maxLength={2000}
              rows={5}
              placeholder={t(
                "Describe what happened, when, and who was involved.",
                "ምን፣ መቼ እና ማን እንደተሳተፈ ይግለጹ።",
              )}
            />
          </div>

          <Button
            type="submit"
            disabled={pending}
            className="mt-1 w-full shadow-[0_10px_22px_-12px_rgba(22,163,74,0.7)]"
          >
            {pending ? <Loader2 className="animate-spin" /> : <Send />}
            {t("Send to admin", "ወደ አስተዳዳሪ ላክ")}
          </Button>
          <p className="text-center text-xs text-muted-foreground">
            {t(
              "You don't decide the outcome: the admin does.",
              "ውጤቱን እርስዎ አይወስኑም፡ አስተዳዳሪው ነው።",
            )}
          </p>
        </form>
      </Card>
    </Reveal>
  );
}
