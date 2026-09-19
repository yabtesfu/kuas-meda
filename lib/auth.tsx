"use client";

// ---------------------------------------------------------------------------
// Kuas Meda - client auth
//
// A real Supabase-backed session for Client Components. Exposes the same
// `useSession()` shape the app already consumed from the demo layer
// ({ user: { id, full_name, role }, loading }), so consumers didn't change, 
// only what's underneath did. Server Components should use lib/auth/get-user
// and lib/auth/require-role instead of this.
// ---------------------------------------------------------------------------

import * as React from "react";
import type { UserRole } from "@/types/database";
import { createClient } from "@/lib/supabase/client";

// Re-exported for the few client components that import it from here.
export { dashboardPathForRole } from "@/lib/auth/roles";

export interface SessionUser {
  id: string;
  full_name: string;
  role: UserRole;
  /** From the auth user, not the profile row: the address they sign in with. */
  email: string | null;
}

interface SessionState {
  user: SessionUser | null;
  loading: boolean;
}

const AuthContext = React.createContext<SessionState>({
  user: null,
  loading: true,
});

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [state, setState] = React.useState<SessionState>({
    user: null,
    loading: true,
  });

  React.useEffect(() => {
    const supabase = createClient();
    // No Supabase configured (mock mode): resolve to "signed out" and stop.
    if (!supabase) {
      setState({ user: null, loading: false });
      return;
    }

    let active = true;

    // onAuthStateChange fires INITIAL_SESSION on subscribe, so this covers the
    // first load as well as later sign in / sign out / token refresh.
    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((_event, session) => {
      if (!active) return;

      const authUser = session?.user;
      if (!authUser) {
        setState({ user: null, loading: false });
        return;
      }

      // Defer the DB read out of the callback, awaiting supabase calls inline
      // inside onAuthStateChange can deadlock the client.
      setTimeout(async () => {
        const { data } = await supabase
          .from("profiles")
          .select("id, full_name, role")
          .eq("id", authUser.id)
          .maybeSingle();

        if (!active) return;

        // No profile row: either a signup still creating its row, or an
        // account deleted mid-session (the delete cascades the profile away
        // while the local token stays valid for up to an hour). Ask the auth
        // server which one; a dead account signs out on the spot instead of
        // haunting the UI as a fabricated player.
        if (!data) {
          const { data: check, error } = await supabase.auth.getUser();
          if (!active) return;
          if (error || !check.user) {
            await supabase.auth.signOut();
            if (active) setState({ user: null, loading: false });
            return;
          }
        }

        setState({
          user: data
            ? {
                id: data.id as string,
                full_name: data.full_name as string,
                role: data.role as UserRole,
                email: authUser.email ?? null,
              }
            : {
                id: authUser.id,
                full_name: (authUser.email as string) ?? "",
                role: "player",
                email: authUser.email ?? null,
              },
          loading: false,
        });
      }, 0);
    });

    return () => {
      active = false;
      subscription.unsubscribe();
    };
  }, []);

  return <AuthContext.Provider value={state}>{children}</AuthContext.Provider>;
}

/** Current client session (reactive). */
export function useSession(): SessionState {
  return React.useContext(AuthContext);
}

/** Sign the current user out (clears the Supabase session cookies). */
export async function logout() {
  const supabase = createClient();
  if (supabase) await supabase.auth.signOut();
}
