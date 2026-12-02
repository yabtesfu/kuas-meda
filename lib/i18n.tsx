"use client";

import { DEFAULT_LANG, type Lang } from "@/lib/i18n-shared";

type Ctx = {
  lang: Lang;
  t: (en: string) => string;
};

const CTX: Ctx = { lang: DEFAULT_LANG, t: (en: string) => en };

export function useLanguage(): Ctx {
  return CTX;
}

export function useT() {
  return CTX.t;
}
