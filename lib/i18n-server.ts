// Server side copy helpers, mirroring useT() on the client.

import { DEFAULT_LANG, type Lang } from "@/lib/i18n-shared";

export async function getLang(): Promise<Lang> {
  return DEFAULT_LANG;
}

export async function getServerT(): Promise<{ lang: Lang; t: (en: string) => string }> {
  return { lang: DEFAULT_LANG, t: (en: string) => en };
}
