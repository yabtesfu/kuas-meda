"use client";

import { useEffect } from "react";
import { Button } from "@/components/ui/button";
import { useT } from "@/lib/i18n";

// What a browser throws when a page's scripts are gone: a tab opened before
// a deploy asks for files the new build no longer has.
const STALE_BUILD = /ChunkLoadError|Loading (CSS )?chunk|dynamically imported module|Importing a module script failed/i;
const RELOADED_AT = "km-stale-reload";

/**
 * The root error screen. A stale build reloads once by itself, so the guest
 * lands on the new build without doing anything; the time stamp stops a
 * loop if the reload does not help. Anything else gets the 404 page's
 * calm layout with a reload and a retry.
 */
export default function RootError({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  const t = useT();

  useEffect(() => {
    if (!STALE_BUILD.test(`${error.name} ${error.message}`)) return;
    try {
      const last = Number(sessionStorage.getItem(RELOADED_AT) ?? 0);
      if (Date.now() - last < 30_000) return;
      sessionStorage.setItem(RELOADED_AT, String(Date.now()));
    } catch {
      // Storage blocked (private mode): reload anyway, this mount only runs once.
    }
    window.location.reload();
  }, [error]);

  return (
    <div className="container flex max-w-md flex-col items-center justify-center py-28 text-center">
      <p className="text-6xl font-extrabold text-pitch">{t("Oops")}</p>
      <h1 className="mt-4 text-2xl font-bold">{t("This page tripped up")}</h1>
      <p className="mt-2 text-muted-foreground">
        {t("Reload to get the latest version of Kuas Meda. Your account and bookings are safe.")}
      </p>
      <div className="mt-6 flex gap-3">
        <Button onClick={() => window.location.reload()}>{t("Reload")}</Button>
        <Button variant="outline" onClick={reset}>
          {t("Try again")}
        </Button>
      </div>
    </div>
  );
}
