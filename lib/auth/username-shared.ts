/**
 * Username rules, shared by the signup form (live feedback) and the server
 * actions (authoritative check). Client-safe: no server imports.
 *
 * Shape: 3-20 characters, lowercase letters / digits / underscores / dots,
 * must start with a letter or digit, no consecutive or trailing dots -- the
 * same envelope Instagram and Telegram handles live in.
 */
export const USERNAME_MIN = 3;
export const USERNAME_MAX = 20;

/** A username can be changed at most once per this many days. */
export const USERNAME_COOLDOWN_DAYS = 15;

export function normalizeUsername(raw: string): string {
  return raw.trim().toLowerCase();
}

/**
 * A handle suggested from a display name: "Abel Tesfaye" becomes abel.tesfaye.
 * Empty when the name has too few Latin letters or digits to make one, as an
 * Amharic name will, and the caller falls back.
 */
export function usernameFromName(name: string): string {
  const handle = name
    .normalize("NFKD")
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, "")
    .trim()
    .split(/\s+/)
    .filter(Boolean)
    .join(".")
    .slice(0, USERNAME_MAX)
    .replace(/\.$/, "");
  return usernameFormatError(handle) ? "" : handle;
}

export function usernameFormatError(raw: string): string | null {
  const u = normalizeUsername(raw);
  if (u.length < USERNAME_MIN) return "too_short";
  if (u.length > USERNAME_MAX) return "too_long";
  if (!/^[a-z0-9][a-z0-9._]*$/.test(u)) return "bad_chars";
  if (u.includes("..")) return "double_dot";
  if (u.endsWith(".")) return "trailing_dot";
  return null;
}
