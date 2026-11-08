"use server";

import { savePhone } from "@/lib/data/contacts";
import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { requireRole } from "@/lib/auth/require-role";

export type AccountState = { ok: boolean; error?: string; message?: string };

/**
 * Every action here re-enters requireRole("field_operator"): Server Actions
 * are public HTTP endpoints, and the page gate is not authorization on its
 * own. RLS scopes the writes to the caller's own row regardless.
 */
async function operatorSelf() {
  const { user } = await requireRole("field_operator");
  const supabase = await createClient();
  if (!supabase) return { error: "Database is not configured." } as const;
  return { supabase, user } as const;
}

/** Name and phone, in one save. */
export async function updateOperatorProfile(
  _prev: AccountState,
  formData: FormData,
): Promise<AccountState> {
  const ctx = await operatorSelf();
  if ("error" in ctx) return { ok: false, error: ctx.error };
  const { supabase, user } = ctx;

  const fullName = String(formData.get("full_name") ?? "").trim();
  const phoneRaw = String(formData.get("phone_number") ?? "").trim();

  if (!fullName) return { ok: false, error: "Full name is required." };

  // The PhoneInput submits a normalized +<code><local>; this is the backstop
  // for hand-crafted requests.
  if (phoneRaw && !/^\+[1-9]\d{5,14}$/.test(phoneRaw)) {
    return {
      ok: false,
      error:
        "Phone number must be the country code plus the number, like +251966331110.",
    };
  }

  const { error } = await supabase
    .from("profiles")
    .update({ full_name: fullName.slice(0, 120) })
    .eq("id", user.id);
  if (error) return { ok: false, error: error.message };
  if (!(await savePhone(supabase, user.id, phoneRaw || null))) {
    return { ok: false, error: "Your phone number could not be saved. Try again." };
  }

  revalidatePath("/dashboard/operator/profile");
  return { ok: true, message: "Profile saved." };
}

/**
 * Change the sign in email. Supabase does NOT swap the address on the spot:
 * it emails a confirmation link to the new one, and the change only lands
 * when that link is opened. Said plainly, so nobody locks themselves out.
 */
export async function updateOperatorEmail(
  _prev: AccountState,
  formData: FormData,
): Promise<AccountState> {
  const ctx = await operatorSelf();
  if ("error" in ctx) return { ok: false, error: ctx.error };
  const { supabase, user } = ctx;

  const email = String(formData.get("email") ?? "")
    .trim()
    .toLowerCase();
  if (!email) return { ok: false, error: "Email is required." };
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    return { ok: false, error: "That does not look like an email address." };
  }
  if (email === (user.email ?? "").toLowerCase()) {
    return { ok: false, error: "That is already your sign in email." };
  }

  const { error } = await supabase.auth.updateUser({ email });
  if (error) return { ok: false, error: error.message };

  return {
    ok: true,
    message: `Confirm the change from the link we sent to ${email}. Until you do, keep signing in with your current address.`,
  };
}

/**
 * Change the password, after proving the current one. updateUser({ password })
 * alone would let a grabbed session silently take over the account.
 */
export async function updateOperatorPassword(
  _prev: AccountState,
  formData: FormData,
): Promise<AccountState> {
  const ctx = await operatorSelf();
  if ("error" in ctx) return { ok: false, error: ctx.error };
  const { supabase, user } = ctx;

  const current = String(formData.get("current_password") ?? "");
  const next = String(formData.get("new_password") ?? "");
  const confirm = String(formData.get("confirm_password") ?? "");

  if (!current) return { ok: false, error: "Enter your current password." };
  if (next.length < 8) {
    return { ok: false, error: "New password must be at least 8 characters." };
  }
  if (next !== confirm) return { ok: false, error: "The new passwords do not match." };
  if (next === current) {
    return { ok: false, error: "The new password must be different." };
  }
  if (!user.email) {
    return { ok: false, error: "This account has no email to verify against." };
  }

  const { error: reauthError } = await supabase.auth.signInWithPassword({
    email: user.email,
    password: current,
  });
  if (reauthError) {
    return { ok: false, error: "That current password is not right." };
  }

  const { error } = await supabase.auth.updateUser({ password: next });
  if (error) return { ok: false, error: error.message };

  return { ok: true, message: "Password changed." };
}
