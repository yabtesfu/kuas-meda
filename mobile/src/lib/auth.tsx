import type { Session } from "@supabase/supabase-js";
import { createContext, useCallback, useContext, useEffect, useRef, useState, type ReactNode } from "react";
import { AppState } from "react-native";

import { supabase } from "@/lib/supabase";

export type Role = "player" | "field_operator" | "admin";

export type Account = {
  id: string;
  role: Role;
  fullName: string;
  username: string | null;
  avatarUrl: string | null;
  rating: number;
  ratingCount: number;
  reliability: number;
  operatorStatus: string;
  lastSignInAt: string | null;
};

type AuthState = {
  loading: boolean;
  account: Account | null;
  /** Why the last session ended, shown on the log in screen. */
  notice: string | null;
  signIn: (email: string, password: string) => Promise<string | null>;
  signOut: () => Promise<void>;
  reload: () => Promise<void>;
};

// The same limits as the website's lib/auth/session-limits.ts, counted from
// the last sign in (a token refresh does not move it).
const MAX_SESSION_MS: Record<Role, number> = {
  admin: 8 * 60 * 60 * 1000,
  field_operator: 7 * 24 * 60 * 60 * 1000,
  player: 30 * 24 * 60 * 60 * 1000,
};

function sessionExpired(role: Role, lastSignInAt: string | null) {
  const at = lastSignInAt ? Date.parse(lastSignInAt) : NaN;
  return Number.isFinite(at) && Date.now() - at > MAX_SESSION_MS[role];
}

const AuthContext = createContext<AuthState | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [loading, setLoading] = useState(true);
  const [account, setAccount] = useState<Account | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const accountRef = useRef<Account | null>(null);
  accountRef.current = account;

  const end = useCallback(async (message: string | null) => {
    await supabase.auth.signOut();
    setAccount(null);
    setNotice(message);
  }, []);

  // Turns a session into an account, or ends it with the reason the app
  // refuses it. Returns that reason, or null when the account is let in.
  const apply = useCallback(
    async (session: Session | null): Promise<string | null> => {
      if (!session) {
        setAccount(null);
        return null;
      }
      const id = session.user.id;
      const [profileRes, privateRes] = await Promise.all([
        supabase
          .from("profiles")
          .select("role, full_name, username, avatar_url, rating, rating_count, reliability_score, operator_status")
          .eq("id", id)
          .maybeSingle(),
        supabase.from("profile_private").select("account_status").eq("id", id).maybeSingle(),
      ]);
      const p = profileRes.data;
      let reason: string | null = null;
      if (profileRes.error) reason = "Could not load your account. Check your connection and try again.";
      else if (!p) reason = "This account has no profile yet. Finish signing up on the website first.";
      else if (privateRes.data?.account_status === "banned")
        reason = "This account is suspended. Contact Kuas Meda support for details.";
      else if (p.role === "admin") reason = "Admin accounts use the website. Open Kuas Meda in a browser to manage the platform.";
      else if (sessionExpired(p.role, session.user.last_sign_in_at ?? null))
        reason = "Your session has ended. Log in again.";
      if (reason || !p) {
        await end(reason);
        return reason;
      }
      setAccount({
        id,
        role: p.role,
        fullName: p.full_name,
        username: p.username,
        avatarUrl: p.avatar_url,
        rating: Number(p.rating ?? 0),
        ratingCount: p.rating_count ?? 0,
        reliability: Number(p.reliability_score ?? 100),
        operatorStatus: p.operator_status ?? "none",
        lastSignInAt: session.user.last_sign_in_at ?? null,
      });
      setNotice(null);
      return null;
    },
    [end],
  );

  useEffect(() => {
    // A stalled network must never leave the app blank: after 8 seconds it opens signed out.
    const guard = setTimeout(() => setLoading(false), 8000);
    supabase.auth
      .getSession()
      .then(({ data }) => apply(data.session))
      .catch(() => setAccount(null))
      .finally(() => {
        clearTimeout(guard);
        setLoading(false);
      });
    const { data } = supabase.auth.onAuthStateChange((event) => {
      if (event === "SIGNED_OUT") setAccount(null);
    });
    return () => data.subscription.unsubscribe();
  }, [apply]);

  // Refresh tokens only while the app is open, and recheck the session limit
  // each time it comes back to the front.
  useEffect(() => {
    const sub = AppState.addEventListener("change", (state) => {
      if (state === "active") {
        supabase.auth.startAutoRefresh();
        const a = accountRef.current;
        if (a && sessionExpired(a.role, a.lastSignInAt)) end("Your session has ended. Log in again.");
      } else {
        supabase.auth.stopAutoRefresh();
      }
    });
    return () => sub.remove();
  }, [end]);

  const signIn = useCallback(
    async (email: string, password: string) => {
      const { data, error } = await supabase.auth.signInWithPassword({ email: email.trim(), password });
      if (error) {
        if (/invalid login credentials/i.test(error.message)) return "Email or password is wrong.";
        if (/email not confirmed/i.test(error.message)) return "Confirm your email first. The link is in your inbox.";
        return "Could not log in. Check your connection and try again.";
      }
      return apply(data.session);
    },
    [apply],
  );

  const signOut = useCallback(() => end(null), [end]);

  const reload = useCallback(async () => {
    const { data } = await supabase.auth.getSession();
    await apply(data.session);
  }, [apply]);

  return (
    <AuthContext.Provider value={{ loading, account, notice, signIn, signOut, reload }}>{children}</AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error("useAuth must be used inside AuthProvider");
  return ctx;
}
