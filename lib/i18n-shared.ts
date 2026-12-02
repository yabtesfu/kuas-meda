export type Lang = "en";

export const DEFAULT_LANG: Lang = "en";

/** The copy for the active language (only English today). */
export function tr(_lang: Lang, en: string): string {
  return en;
}
