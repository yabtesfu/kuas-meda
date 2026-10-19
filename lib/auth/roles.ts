import type { FieldStatus, UserRole } from "@/types/database";

/**
 * Where each role's home dashboard lives. Single source of truth, safe to
 * import from both Server and Client Components (no "server-only"/"use client").
 */
export function dashboardPathForRole(role: UserRole): string {
  switch (role) {
    case "field_operator":
      return "/dashboard/operator";
    case "admin":
      return "/dashboard/admin";
    case "player":
    default:
      return "/dashboard/player";
  }
}

/**
 * Kuas Meda has no public operator signup. A member of the public can only ever
 * create a player account; the database enforces this too (see the
 * profiles_enforce_role trigger in supabase/schema.sql). Field operators are
 * created and approved by an admin, and admins are seeded.
 */
export const PUBLIC_SIGNUP_ROLE: UserRole = "player";

// ---------------------------------------------------------------------------
// Route ownership
// ---------------------------------------------------------------------------
// Each role gets its OWN surface. Player pages are not shown to an admin or an
// operator, and vice versa. That separation is enforced here, in middleware,
// and again by requireRole() inside each page.

/** Pages that belong to players only (browsing, joining, applying). */
export const PLAYER_ONLY_PREFIXES = [
  "/fields",
  "/groups",
  "/applications",
  "/messages",
  "/dashboard/player",
];

/** Pages that belong to field operators only. */
export const OPERATOR_ONLY_PREFIXES = ["/dashboard/operator"];

/** Pages that belong to admins only. */
export const ADMIN_ONLY_PREFIXES = ["/dashboard/admin"];

/** Signed-in-but-any-role pages (own account, help). */
export const SHARED_AUTHED_PREFIXES = ["/profile", "/support", "/banned"];

function matches(path: string, prefixes: string[]) {
  return prefixes.some((p) => path === p || path.startsWith(`${p}/`));
}

/**
 * Can `role` open `path`? Used by middleware for a fast edge-side redirect;
 * every page still calls requireRole() server-side as the real gate.
 */
export function canRoleAccess(role: UserRole, path: string): boolean {
  if (matches(path, SHARED_AUTHED_PREFIXES)) return true;
  if (matches(path, ADMIN_ONLY_PREFIXES)) return role === "admin";
  if (matches(path, OPERATOR_ONLY_PREFIXES)) return role === "field_operator";
  if (matches(path, PLAYER_ONLY_PREFIXES)) return role === "player";
  return true;
}

// ---------------------------------------------------------------------------
// Display helpers
// ---------------------------------------------------------------------------

/** Every status an operator can put a field into, with UI metadata. */
export const FIELD_STATUS_OPTIONS: {
  value: FieldStatus;
  label: string;
  labelAm: string;
  /** Badge variant used across the dashboards. */
  tone: "success" | "warning" | "danger" | "muted" | "navy";
  description: string;
  descriptionAm: string;
}[] = [
  {
    value: "available",
    label: "Available",
    labelAm: "ክፍት",
    tone: "success",
    description: "Open for bookings. Players can see it and book slots.",
    descriptionAm: "ለቦታ ማስያዣ ክፍት ነው። ተጫዋቾች አይተው ሰዓት መያዝ ይችላሉ።",
  },
  {
    value: "booked",
    label: "Booked",
    labelAm: "ተይዟል",
    tone: "navy",
    description: "Taken right now. Still listed, but shown as occupied.",
    descriptionAm: "አሁን ተይዟል። አሁንም ይታያል፣ ግን እንደተያዘ ይሳያል።",
  },
  {
    value: "unavailable",
    label: "Unavailable",
    labelAm: "ዝግ",
    tone: "muted",
    description: "Hidden from players entirely until you turn it back on.",
    descriptionAm: "እስኪመልሱት ድረስ ከተጫዋቾች ሙሉ በሙሉ ተደብቋል።",
  },
  {
    value: "out_of_service",
    label: "Out of service",
    labelAm: "ከአገልግሎት ውጭ",
    tone: "danger",
    description: "Visible but not bookable: pitch damage, flooding, power cut.",
    descriptionAm: "ይታያል ግን አይያዝም፣ የሜዳ ጉዳት፣ ጎርፍ፣ የመብራት መቋረጥ።",
  },
  {
    value: "under_construction",
    label: "Under construction",
    labelAm: "በግንባታ ላይ",
    tone: "warning",
    description: "Visible but not bookable: works in progress.",
    descriptionAm: "ይታያል ግን አይያዝም፣ ስራ በሂደት ላይ ነው።",
  },
];

/** Statuses in which a player may still book a slot. */
export const BOOKABLE_FIELD_STATUSES: FieldStatus[] = ["available"];

export function isFieldBookable(status: FieldStatus): boolean {
  return BOOKABLE_FIELD_STATUSES.includes(status);
}

export function fieldStatusMeta(status: FieldStatus) {
  return (
    FIELD_STATUS_OPTIONS.find((o) => o.value === status) ??
    FIELD_STATUS_OPTIONS[0]
  );
}
