"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";
import { useSession, dashboardPathForRole } from "@/lib/auth";
import { useT } from "@/lib/i18n";

/** Entry point - routes each user to their role-specific dashboard. */
export default function DashboardRedirect() {
  const { user, loading } = useSession();
  const router = useRouter();
  const t = useT();

  useEffect(() => {
    if (loading) return;
    if (!user) router.replace("/login");
    else router.replace(dashboardPathForRole(user.role));
  }, [user, loading, router]);

  return (
    <div className="container grid min-h-[40vh] place-items-center text-sm text-muted-foreground">
      {t("Taking you to your dashboard…", "ወደ ዳሽቦርድዎ በመውሰድ ላይ…")}
    </div>
  );
}
