// ---------------------------------------------------------------------------
// Kuas Meda copy helpers (shared, framework neutral).
//
// The site is English only (the Amharic version was removed on 2026-11-08).
// Copy still goes through t("text") at the call site, so a second language
// could come back later without hunting for strings.
// ---------------------------------------------------------------------------

export type Lang = "en";

export const DEFAULT_LANG: Lang = "en";

/** The copy for the active language (only English today). */
export function tr(_lang: Lang, en: string): string {
  return en;
}
