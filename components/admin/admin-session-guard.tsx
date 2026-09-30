"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { Loader2, TimerReset } from "lucide-react";
import { Button } from "@/components/ui/button";
import { createClient } from "@/lib/supabase/client";
import { useT } from "@/lib/i18n";
import { MAX_SESSION_MS } from "@/lib/auth/session-limits";

/**
 * The admin console's session UX layer:
 *
 *  - 15 minutes idle → warn for the final 60 seconds, then sign out and send
 *    the admin back to /login.
 *  - 8 hours session age → sign out from this tab too.
 *
 * This component is deliberately just the POLITE half. The actual controls
 * live server-side in requireRole("admin") (lib/auth/require-role.ts), which
 * refuses admin pages and admin server actions for sessions that are past
 * the 8 hour age limit or still AAL1 when TOTP is enrolled (redirecting to
 * /dashboard/admin/verify for the step-up). Nothing here is load-bearing for
 * security; deleting it in devtools changes nothing the server will accept.
 *
 * Renders nothing in the happy path; mounted by the admin layout so every
 * /dashboard/admin screen is covered. Does nothing in mock (no-Supabase) mode.
 */

const IDLE_LIMIT_MS = 15 * 60 * 1000;
const WARN_BEFORE_MS = 60 * 1000;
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
      if (signInAt !== null && now - signInAt >= MAX_SESSION_MS.admin) {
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
