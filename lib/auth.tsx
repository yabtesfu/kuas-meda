"use client";

// ---------------------------------------------------------------------------
// Kuas Meda - demo auth
//
// A lightweight client-side "session" backed by localStorage so the demo has
// working login / signup / role-based redirects without a real backend.
// When Supabase is wired up, replace the body of these functions with real
// auth calls - the component API stays the same.
// ---------------------------------------------------------------------------

import * as React from "react";
import type { UserRole } from "@/types/database";
import { DEMO_USERS } from "@/lib/mock-data";

export interface SessionUser {
  id: string;
  full_name: string;
  role: UserRole;
}

const STORAGE_KEY = "kuas-meda-session";

function readSession(): SessionUser | null {
  if (typeof window === "undefined") return null;
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    return raw ? (JSON.parse(raw) as SessionUser) : null;
  } catch {
    return null;
  }
}

function writeSession(user: SessionUser | null) {
  if (typeof window === "undefined") return;
  if (user) window.localStorage.setItem(STORAGE_KEY, JSON.stringify(user));
  else window.localStorage.removeItem(STORAGE_KEY);
  window.dispatchEvent(new Event("kuas-session-change"));
}

/** "Log in" as one of the seeded demo users for the chosen role. */
export function loginAs(role: UserRole, fullName?: string): SessionUser {
  const base =
    role === "field_operator"
      ? DEMO_USERS.field_operator
      : role === "admin"
        ? DEMO_USERS.admin
        : DEMO_USERS.player;
  const user: SessionUser = {
    id: base.id,
    full_name: fullName?.trim() || base.full_name,
    role,
  };
  writeSession(user);
  return user;
}

export function logout() {
  writeSession(null);
}

export function dashboardPathForRole(role: UserRole): string {
  switch (role) {
    case "field_operator":
      return "/dashboard/operator";
    case "admin":
      return "/dashboard/admin";
    default:
      return "/dashboard/player";
  }
}

/** React hook exposing the current demo session (reactive across tabs/events). */
export function useSession() {
  const [user, setUser] = React.useState<SessionUser | null>(null);
  const [loading, setLoading] = React.useState(true);

  React.useEffect(() => {
    setUser(readSession());
    setLoading(false);
    const sync = () => setUser(readSession());
    window.addEventListener("kuas-session-change", sync);
    window.addEventListener("storage", sync);
    return () => {
      window.removeEventListener("kuas-session-change", sync);
      window.removeEventListener("storage", sync);
    };
  }, []);

  return { user, loading };
}
