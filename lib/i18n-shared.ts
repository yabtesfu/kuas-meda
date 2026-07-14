// ---------------------------------------------------------------------------
// Kuas Meda - internationalisation (shared, framework-neutral)
//
// Two languages: English ("en") and Amharic ("am", አማርኛ). No "use client" /
// server directive so it can be imported from both sides.
//
// Call convention everywhere: t(englishText, amharicText). Keeping both
// strings at the call site means there is no separate key dictionary to sync.
//
// Amharic glossary (keep consistent):
//   field->ሜዳ  fields->ሜዳዎች  group->ቡድን  groups->ቡድኖች
//   book->ማስያዝ  player->ተጫዋች  players->ተጫዋቾች  field operator->የሜዳ አንቀሳቃሽ
//   admin->አስተዳዳሪ  dashboard->ዳሽቦርድ  sign up->ይመዝገቡ  log in->ይግቡ  log out->ይውጡ
//   get started->ይጀምሩ  Addis Ababa->አዲስ አበባ  match/game->ጨዋታ
//   time slot->የሰዓት ክፍተት  available->ክፍት  apply->ማመልከት  application->ማመልከቻ
// ---------------------------------------------------------------------------

export type Lang = "en" | "am";

export const LANG_COOKIE = "kuas-lang";
export const DEFAULT_LANG: Lang = "en";

/** Normalise any unknown value into a supported Lang. */
export function coerceLang(value: string | undefined | null): Lang {
  return value === "am" ? "am" : "en";
}

/** Pick the string for the active language. */
export function tr(lang: Lang, en: string, am: string): string {
  return lang === "am" ? am : en;
}
