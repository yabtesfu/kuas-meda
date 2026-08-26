"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { AlertCircle, Loader2, ShieldCheck, TimerReset } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { createClient } from "@/lib/supabase/client";
import { useT } from "@/lib/i18n";

/**
 * Session policy for the admin console:
 *
 *  - 15 minutes idle → warn for the final 60 seconds, then sign out and send
 *    the admin back to /login.
 *  - 8 hours absolute session age (measured from last_sign_in_at) → sign out.
 *  - MFA step-up: if the account has verified TOTP factors but this session
 *    is still AAL1, the console is blocked behind a 6-digit code prompt.
 *    Accounts with no factors enrolled are unaffected.
 *
 * Renders nothing in the happy path; mounts inside the admin layout so every
 * /dashboard/admin screen is covered. Does nothing in mock (no-Supabase) mode.
 */

const IDLE_LIMIT_MS = 15 * 60 * 1000;
const WARN_BEFORE_MS = 60 * 1000;
const MAX_SESSION_MS = 8 * 60 * 60 * 1000;
const CHECK_EVERY_MS = 1000;

export function AdminSessionGuard() {
  const t = useT();
  const router = useRouter();
  const supabase = useMemo(() => createClient(), []);

  const lastActivityRef = useRef(Date.now());
  const signInAtRef = useRef<number | null>(null);
  const signingOutRef = useRef(false);

  const [warnSecondsLeft, setWarnSecondsLeft] = useState<number | null>(null);
  const [signingOut, setSigningOut] = useState(false);
  const [mfa, setMfa] = useState<{ factorId: string } | null>(null);

  const signOutTo = useCallback(
    async (reason: "idle" | "expired") => {
      if (signingOutRef.current) return;
      signingOutRef.current = true;
      setSigningOut(true);
      try {
        await supabase?.auth.signOut();
      } finally {
        router.replace(`/login?reason=admin_${reason}`);
        router.refresh();
      }
    },
    [supabase, router],
  );

  // --- Idle + max-session clocks -------------------------------------------
  useEffect(() => {
    if (!supabase) return;

    // When did this session actually begin?
    supabase.auth.getSession().then(({ data }) => {
      const at = data.session?.user?.last_sign_in_at;
      signInAtRef.current = at ? new Date(at).getTime() : Date.now();
    });

    let lastMove = 0;
    const bump = () => {
      lastActivityRef.current = Date.now();
    };
    const bumpThrottled = () => {
      const now = Date.now();
      if (now - lastMove > 1000) {
        lastMove = now;
        bump();
      }
    };

    window.addEventListener("pointerdown", bump);
    window.addEventListener("keydown", bump);
    window.addEventListener("wheel", bumpThrottled, { passive: true });
    window.addEventListener("touchstart", bump, { passive: true });
    window.addEventListener("scroll", bumpThrottled, { passive: true });
    window.addEventListener("pointermove", bumpThrottled, { passive: true });

    const timer = window.setInterval(() => {
      const now = Date.now();

      const signInAt = signInAtRef.current;
      if (signInAt !== null && now - signInAt >= MAX_SESSION_MS) {
        void signOutTo("expired");
        return;
      }

      const idleFor = now - lastActivityRef.current;
      if (idleFor >= IDLE_LIMIT_MS) {
        void signOutTo("idle");
      } else if (idleFor >= IDLE_LIMIT_MS - WARN_BEFORE_MS) {
        setWarnSecondsLeft(Math.max(1, Math.ceil((IDLE_LIMIT_MS - idleFor) / 1000)));
      } else {
        setWarnSecondsLeft(null);
      }
    }, CHECK_EVERY_MS);

    return () => {
      window.clearInterval(timer);
      window.removeEventListener("pointerdown", bump);
      window.removeEventListener("keydown", bump);
      window.removeEventListener("wheel", bumpThrottled);
      window.removeEventListener("touchstart", bump);
      window.removeEventListener("scroll", bumpThrottled);
      window.removeEventListener("pointermove", bumpThrottled);
    };
  }, [supabase, signOutTo]);

  // --- MFA step-up ----------------------------------------------------------
  useEffect(() => {
    if (!supabase) return;
    let active = true;

    (async () => {
      const { data: aal } =
        await supabase.auth.mfa.getAuthenticatorAssuranceLevel();
      if (!active || !aal) return;
      if (aal.nextLevel === "aal2" && aal.currentLevel !== "aal2") {
        const { data: factors } = await supabase.auth.mfa.listFactors();
        const totp = factors?.totp?.find((f) => f.status === "verified");
        if (active && totp) setMfa({ factorId: totp.id });
      }
    })();

    return () => {
      active = false;
    };
  }, [supabase]);

  if (!supabase) return null;

  if (signingOut) {
    return (
      <Overlay>
        <div className="flex items-center gap-3 text-sm font-semibold">
          <Loader2 className="h-4 w-4 animate-spin" />
          {t("Signing you out…", "በመውጣት ላይ…")}
        </div>
      </Overlay>
    );
  }

  if (mfa) {
    return (
      <MfaGate
        factorId={mfa.factorId}
        onVerified={() => {
          setMfa(null);
          router.refresh();
        }}
        onSignOut={() => void signOutTo("expired")}
      />
    );
  }

  if (warnSecondsLeft !== null) {
    return (
      <Overlay>
        <div className="grid max-w-sm gap-3 text-center">
          <TimerReset className="mx-auto h-8 w-8 text-amber-500" />
          <h2 className="text-lg font-bold">
            {t("Still there?", "አሁንም እዚህ ነዎት?")}
          </h2>
          <p className="text-sm text-muted-foreground">
            {t(
              `For security, admin sessions lock after 15 minutes of inactivity. You'll be signed out in ${warnSecondsLeft}s.`,
              `ለደህንነት፣ የአስተዳዳሪ ክፍለ ጊዜዎች ከ15 ደቂቃ እንቅስቃሴ አልባነት በኋላ ይቆለፋሉ። በ${warnSecondsLeft} ሰከንድ ውስጥ ይወጣሉ።`,
            )}
          </p>
          <Button
            type="button"
            onClick={() => {
              lastActivityRef.current = Date.now();
              setWarnSecondsLeft(null);
            }}
          >
            {t("I'm still here", "አሁንም እዚህ ነኝ")}
          </Button>
        </div>
      </Overlay>
    );
  }

  return null;
}

function Overlay({ children }: { children: React.ReactNode }) {
  return (
    <div className="admin-overlay fixed inset-0 z-[70] grid place-items-center bg-background/80 p-4 backdrop-blur-sm">
      <div className="admin-overlay__panel rounded-2xl border border-border bg-card p-6 shadow-2xl">
        {children}
      </div>
    </div>
  );
}

function MfaGate({
  factorId,
  onVerified,
  onSignOut,
}: {
  factorId: string;
  onVerified: () => void;
  onSignOut: () => void;
}) {
  const t = useT();
  const supabase = useMemo(() => createClient(), []);
  const [code, setCode] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);

  async function verify(e: React.FormEvent) {
    e.preventDefault();
    if (!supabase || pending) return;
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
    onVerified();
  }

  return (
    <Overlay>
      <form onSubmit={verify} className="grid w-full max-w-sm gap-3 text-center">
        <ShieldCheck className="mx-auto h-8 w-8 text-pitch" />
        <h2 className="text-lg font-bold">
          {t("Verify it's you", "እርስዎ መሆንዎን ያረጋግጡ")}
        </h2>
        <p className="text-sm text-muted-foreground">
          {t(
            "The admin console requires two step verification. Enter the 6 digit code from your authenticator app.",
            "የአስተዳዳሪ ኮንሶል ባለ ሁለት ደረጃ ማረጋገጫ ይፈልጋል። ከማረጋገጫ መተግበሪያዎ ያለውን ባለ 6 አሃዝ ኮድ ያስገቡ።",
          )}
        </p>
        <Input
          value={code}
          onChange={(e) => setCode(e.target.value.replace(/\D/g, "").slice(0, 6))}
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
        <Button type="button" variant="ghost" size="sm" onClick={onSignOut}>
          {t("Sign out instead", "በምትኩ ውጣ")}
        </Button>
      </form>
    </Overlay>
  );
}
