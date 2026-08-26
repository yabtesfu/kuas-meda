"use client";

import { useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { AlertCircle, Loader2, ShieldCheck } from "lucide-react";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { LogoutButton } from "@/components/logout-button";
import { createClient } from "@/lib/supabase/client";
import { useT } from "@/lib/i18n";

/**
 * The TOTP prompt behind requireRole("admin")'s AAL2 redirect. Verifying
 * upgrades the session to AAL2, after which the server lets the console
 * render again.
 */
export default function AdminVerifyClient() {
  const t = useT();
  const router = useRouter();
  const supabase = useMemo(() => createClient(), []);

  const [factorId, setFactorId] = useState<string | null>(null);
  const [loadingFactors, setLoadingFactors] = useState(true);
  const [code, setCode] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);

  useEffect(() => {
    if (!supabase) {
      setLoadingFactors(false);
      return;
    }
    let active = true;
    supabase.auth.mfa.listFactors().then(({ data }) => {
      if (!active) return;
      const totp = data?.totp?.find((f) => f.status === "verified");
      setFactorId(totp?.id ?? null);
      setLoadingFactors(false);
    });
    return () => {
      active = false;
    };
  }, [supabase]);

  async function verify(e: React.FormEvent) {
    e.preventDefault();
    if (!supabase || !factorId || pending) return;
    setPending(true);
    setError(null);
    const { error: verifyError } = await supabase.auth.mfa.challengeAndVerify({
      factorId,
      code: code.trim(),
    });
    setPending(false);
    if (verifyError) {
      setError(verifyError.message);
      return;
    }
    // Session is AAL2 now; the server gate will let the console through.
    router.replace("/dashboard/admin");
    router.refresh();
  }

  return (
    <div className="mx-auto flex min-h-[60vh] max-w-sm flex-col justify-center py-10">
      <Card>
        <CardContent className="p-6">
          {loadingFactors ? (
            <div className="flex items-center justify-center gap-2 py-6 text-sm text-muted-foreground">
              <Loader2 className="h-4 w-4 animate-spin" />
              {t("Checking your account…", "መለያዎን በመፈተሽ ላይ…")}
            </div>
          ) : factorId ? (
            <form onSubmit={verify} className="grid gap-3 text-center">
              <ShieldCheck className="mx-auto h-8 w-8 text-pitch" />
              <h1 className="text-lg font-bold">
                {t("Verify it's you", "እርስዎ መሆንዎን ያረጋግጡ")}
              </h1>
              <p className="text-sm text-muted-foreground">
                {t(
                  "The admin console requires two step verification. Enter the 6 digit code from your authenticator app.",
                  "የአስተዳዳሪ ኮንሶል ባለ ሁለት ደረጃ ማረጋገጫ ይፈልጋል። ከማረጋገጫ መተግበሪያዎ ያለውን ባለ 6 አሃዝ ኮድ ያስገቡ።",
                )}
              </p>
              <Input
                value={code}
                onChange={(e) =>
                  setCode(e.target.value.replace(/\D/g, "").slice(0, 6))
                }
                inputMode="numeric"
                autoComplete="one-time-code"
                placeholder="123456"
                className="text-center text-lg tracking-[0.4em]"
                autoFocus
              />
              {error && (
                <p
                  role="alert"
                  className="flex items-center justify-center gap-1.5 text-sm text-red-600 dark:text-red-400"
                >
                  <AlertCircle className="h-4 w-4 shrink-0" />
                  {error}
                </p>
              )}
              <Button type="submit" disabled={pending || code.length !== 6}>
                {pending && <Loader2 className="h-4 w-4 animate-spin" />}
                {t("Verify", "አረጋግጥ")}
              </Button>
              <LogoutButton variant="ghost" size="sm">
                {t("Sign out instead", "በምትኩ ውጣ")}
              </LogoutButton>
            </form>
          ) : (
            <div className="grid gap-3 text-center">
              <AlertCircle className="mx-auto h-8 w-8 text-amber-500" />
              <p className="text-sm text-muted-foreground">
                {t(
                  "We couldn't load your authenticator. Sign out and log in again.",
                  "ማረጋገጫዎን መጫን አልቻልንም። ወጥተው እንደገና ይግቡ።",
                )}
              </p>
              <LogoutButton variant="outline" size="sm">
                {t("Sign out", "ውጣ")}
              </LogoutButton>
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
