import type { Metadata } from "next";
import { requireRole } from "@/lib/auth/require-role";
import { FinishForm } from "./finish-form";

export const metadata: Metadata = { title: "Finish signing up" };

/**
 * The step after a first Google sign in. The profile already exists, with the
 * Google name and a handle made from it; here the person checks the name and
 * picks the handle before they see the app.
 */
export default async function FinishSignupPage() {
  const { profile } = await requireRole("player");
  return <FinishForm name={profile.full_name} username={profile.username ?? ""} />;
}
