"use client";

import { useActionState, useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { AlertCircle, AtSign, Check, Loader2, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { updateProfile } from "@/app/profile/actions";
import { checkUsernameAvailable } from "@/lib/auth/username";
import {
  USERNAME_MAX,
  normalizeUsername,
  usernameFormatError,
  usernameFromName,
} from "@/lib/auth/username-shared";
import { useT } from "@/lib/i18n";
import { cn } from "@/lib/utils";

type UsernameState = "idle" | "checking" | "free" | "taken" | "invalid";

export function FinishForm({ name, username: current }: { name: string; username: string }) {
  const t = useT();
  const router = useRouter();
  const [fullName, setFullName] = useState(name);
  const [username, setUsername] = useState(current);
  // Once the handle has been typed by hand, the name stops suggesting one.
  const [handleTouched, setHandleTouched] = useState(false);
  const [usernameState, setUsernameState] = useState<UsernameState>(current ? "free" : "idle");
  const checkSeq = useRef(0);
  const [state, formAction, pending] = useActionState(updateProfile, { ok: false });

  useEffect(() => {
    if (state.ok) {
      router.replace("/dashboard/player");
      router.refresh();
    }
  }, [state.ok, router]);

  // Same live check as signup. The handle the account already holds is free
  // by definition, so it is not sent to the server.
  useEffect(() => {
    const raw = username.trim();
    if (!raw) {
      setUsernameState("idle");
      return;
    }
    if (usernameFormatError(raw)) {
      setUsernameState("invalid");
      return;
    }
    if (normalizeUsername(raw) === normalizeUsername(current)) {
      setUsernameState("free");
      return;
    }
    setUsernameState("checking");
    const seq = ++checkSeq.current;
    const timer = setTimeout(async () => {
      const result = await checkUsernameAvailable(raw);
      if (checkSeq.current !== seq) return;
      setUsernameState(result.ok ? "free" : result.reason === "taken" ? "taken" : "invalid");
    }, 450);
    return () => clearTimeout(timer);
  }, [username, current]);

  function onNameChange(value: string) {
    setFullName(value);
    if (!handleTouched) setUsername(usernameFromName(value));
  }

  return (
    <div className="kx-canvas-light">
      <div className="container flex min-h-[72vh] max-w-md flex-col justify-center py-16 sm:py-24">
        <div className="mb-8 text-center">
          <span className="kx-eyebrow">{t("Almost there", "ሊጠናቀቅ ነው")}</span>
          <h1 className="kx-display mt-5">{t("Check your name", "ስምዎን ያረጋግጡ")}</h1>
          <p className="kx-lead mx-auto mt-4 max-w-sm">
            {t(
              "Google gave us your name. Check it, pick the handle people will find you by, and you are in.",
              "Google ስምዎን ሰጥቶናል። ያረጋግጡት፣ ሰዎች የሚያገኙዎትን መለያ ስም ይምረጡ፣ ከዚያ ገብተዋል።",
            )}
          </p>
        </div>

        <Card className="p-6 sm:p-8">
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
              <Label htmlFor="name">{t("Full name", "ሙሉ ስም")}</Label>
              <Input
                id="name"
                name="full_name"
                autoComplete="name"
                value={fullName}
                onChange={(e) => onNameChange(e.target.value)}
                required
              />
            </div>

            <div>
              <Label htmlFor="username">{t("Username", "የተጠቃሚ ስም")}</Label>
              <div className="relative">
                <AtSign className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
                <Input
                  id="username"
                  name="username"
                  autoComplete="off"
                  autoCapitalize="none"
                  spellCheck={false}
                  maxLength={USERNAME_MAX}
                  value={username}
                  onChange={(e) => {
                    setHandleTouched(true);
                    setUsername(e.target.value.toLowerCase());
                  }}
                  placeholder={t("your unique handle", "የእርስዎ ልዩ መለያ ስም")}
                  required
                  className="pl-9 pr-9"
                  aria-describedby="username-status"
                />
                <span className="absolute right-3 top-1/2 -translate-y-1/2">
                  {usernameState === "checking" && (
                    <Loader2 className="h-4 w-4 animate-spin text-muted-foreground" />
                  )}
                  {usernameState === "free" && <Check className="h-4 w-4 text-pitch" />}
                  {(usernameState === "taken" || usernameState === "invalid") && (
                    <X className="h-4 w-4 text-red-500" />
                  )}
                </span>
              </div>
              <p
                id="username-status"
                aria-live="polite"
                className={cn(
                  "mt-1.5 text-xs",
                  usernameState === "taken" || usernameState === "invalid"
                    ? "font-semibold text-red-600 dark:text-red-400"
                    : "text-muted-foreground",
                )}
              >
                {usernameState === "taken"
                  ? t("This username exists. Change it.", "ይህ የተጠቃሚ ስም አለ። ይቀይሩት።")
                  : usernameState === "invalid"
                    ? t(
                        "3 to 20 characters: letters, digits, dots or underscores.",
                        "ከ3 እስከ 20 ቁምፊዎች፦ ፊደላት፣ አሃዞች፣ ነጥቦች ወይም ሰረዞች።",
                      )
                    : t(
                        "Made from your name. You can log in with it, and change it once every 15 days.",
                        "ከስምዎ የተሰራ። በእሱ መግባት ይችላሉ፣ በየ15 ቀኑ አንድ ጊዜ መቀየር ይችላሉ።",
                      )}
              </p>
            </div>

            <Button
              type="submit"
              size="lg"
              className="w-full"
              disabled={
                pending ||
                usernameState === "checking" ||
                usernameState === "taken" ||
                usernameState === "invalid"
              }
            >
              {pending && <Loader2 className="h-4 w-4 animate-spin" />}
              {pending ? t("Saving…", "በማስቀመጥ ላይ…") : t("Continue", "ይቀጥሉ")}
            </Button>
          </form>
        </Card>
      </div>
    </div>
  );
}
