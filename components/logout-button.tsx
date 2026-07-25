"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { Button, type ButtonProps } from "@/components/ui/button";
import { logout } from "@/lib/auth";
import { useT } from "@/lib/i18n";

/**
 * Reusable "Log out" button. Signs the user out via Supabase, then sends them
 * home and refreshes so Server Components re-render without a session.
 */
export function LogoutButton({
  onLoggedOut,
  children,
  ...buttonProps
}: ButtonProps & { onLoggedOut?: () => void }) {
  const router = useRouter();
  const t = useT();
  const [loading, setLoading] = useState(false);

  async function handleLogout() {
    setLoading(true);
    await logout();
    onLoggedOut?.();
    router.push("/");
    router.refresh();
  }

  return (
    <Button type="button" onClick={handleLogout} disabled={loading} {...buttonProps}>
      {children ?? t("Log out", "ይውጡ")}
    </Button>
  );
}
