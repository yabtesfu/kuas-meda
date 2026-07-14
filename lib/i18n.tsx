"use client";

// Client-side language context. <html lang> is set on the server from a
// cookie; this mirrors it so client components re-render instantly on toggle,
// while router.refresh() re-renders server components with the new cookie.

import * as React from "react";
import { useRouter } from "next/navigation";
import { LANG_COOKIE, coerceLang, tr, type Lang } from "@/lib/i18n-shared";

type Ctx = {
  lang: Lang;
  setLang: (lang: Lang) => void;
  toggle: () => void;
  t: (en: string, am: string) => string;
};

const LanguageContext = React.createContext<Ctx | null>(null);

export function LanguageProvider({
  initial,
  children,
}: {
  initial: Lang;
  children: React.ReactNode;
}) {
  const router = useRouter();
  const [lang, setLangState] = React.useState<Lang>(initial);

  React.useEffect(() => {
    setLangState(initial);
  }, [initial]);

  const setLang = React.useCallback(
    (next: Lang) => {
      const value = coerceLang(next);
      document.cookie = `${LANG_COOKIE}=${value};path=/;max-age=31536000;samesite=lax`;
      document.documentElement.lang = value;
      setLangState(value);
      router.refresh();
    },
    [router],
  );

  const toggle = React.useCallback(() => {
    setLang(lang === "am" ? "en" : "am");
  }, [lang, setLang]);

  const t = React.useCallback(
    (en: string, am: string) => tr(lang, en, am),
    [lang],
  );

  const value = React.useMemo<Ctx>(
    () => ({ lang, setLang, toggle, t }),
    [lang, setLang, toggle, t],
  );

  return (
    <LanguageContext.Provider value={value}>
      {children}
    </LanguageContext.Provider>
  );
}

export function useLanguage(): Ctx {
  const ctx = React.useContext(LanguageContext);
  if (!ctx) {
    return {
      lang: "en",
      setLang: () => {},
      toggle: () => {},
      t: (en: string) => en,
    };
  }
  return ctx;
}

export function useT() {
  return useLanguage().t;
}
