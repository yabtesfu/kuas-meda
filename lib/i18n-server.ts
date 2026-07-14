// Server-side language helpers (import only from server components - uses
// next/headers). Reads the language cookie set by the client LanguageProvider.

import { cookies } from "next/headers";
import { LANG_COOKIE, coerceLang, tr, type Lang } from "@/lib/i18n-shared";

export async function getLang(): Promise<Lang> {
  const store = await cookies();
  return coerceLang(store.get(LANG_COOKIE)?.value);
}

export async function getServerT(): Promise<{
  lang: Lang;
  t: (en: string, am: string) => string;
}> {
  const lang = await getLang();
  return { lang, t: (en: string, am: string) => tr(lang, en, am) };
}
