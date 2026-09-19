"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { requireRole } from "@/lib/auth/require-role";
import {
  normalizeUsername,
  usernameFormatError,
  USERNAME_MIN,
  USERNAME_MAX,
  USERNAME_COOLDOWN_DAYS,
} from "@/lib/auth/username-shared";
import { AVAILABILITY_STATUSES, type AvailabilityStatus } from "@/types/database";

export type AccountState = { ok: boolean; error?: string; message?: string };

const COOLDOWN_MS = USERNAME_COOLDOWN_DAYS * 24 * 60 * 60 * 1000;

/**
 * Every action here re-enters requireRole("admin"), which is what applies the
 * console's session policy (MFA step-up, 8 hour max age) to writes as well as
 * to page loads. Never trust the caller to have passed through the page.
 */
async function adminSelf() {
  const { user } = await requireRole("admin");
  const supabase = await createClient();
  if (!supabase) return { error: "Database is not configured." } as const;
  return { supabase, user } as const;
}

// ===========================================================================
// Profile details
// ===========================================================================

/** Name, username, phone and availability, in one save. */
export async function updateAdminProfile(
  _prev: AccountState,
  formData: FormData,
): Promise<AccountState> {
  const ctx = await adminSelf();
  if ("error" in ctx) return { ok: false, error: ctx.error };
  const { supabase, user } = ctx;

  const fullName = String(formData.get("full_name") ?? "").trim();
  const phoneRaw = String(formData.get("phone_number") ?? "").trim();
  const usernameRaw = String(formData.get("username") ?? "").trim();
  const availabilityRaw = String(formData.get("availability") ?? "available");
  const bio = String(formData.get("bio") ?? "").trim();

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

  const availability = (
    AVAILABILITY_STATUSES as readonly string[]
  ).includes(availabilityRaw)
    ? (availabilityRaw as AvailabilityStatus)
    : "available";

  const update: Record<string, unknown> = {
    full_name: fullName.slice(0, 120),
    phone_number: phoneRaw || null,
    availability,
    bio: bio.slice(0, 600),
  };

  // Username: only touched when it actually changes, so the cooldown isn't
  // spent on a save that left it alone.
  if (usernameRaw) {
    const next = normalizeUsername(usernameRaw);
    const { data: current } = await supabase
      .from("profiles")
      .select("username, username_changed_at")
      .eq("id", user.id)
      .single();

    const previous = current?.username
      ? normalizeUsername(current.username)
      : null;
    if (next !== previous) {
      if (usernameFormatError(next)) {
        return {
          ok: false,
          error: `Username must be ${USERNAME_MIN}-${USERNAME_MAX} characters: lowercase letters, digits, _ or . (starting with a letter or digit).`,
        };
      }
      if (previous && current?.username_changed_at) {
        const nextAllowed =
          new Date(current.username_changed_at).getTime() + COOLDOWN_MS;
        if (Date.now() < nextAllowed) {
          return {
            ok: false,
            error: `Usernames can only be changed once every ${USERNAME_COOLDOWN_DAYS} days. You can change yours again on ${new Date(nextAllowed).toLocaleDateString()}.`,
          };
        }
      }
      update.username = next;
      update.username_changed_at = new Date().toISOString();
    }
  }

  const { error } = await supabase
    .from("profiles")
    .update(update)
    .eq("id", user.id);
  if (error) {
    if (error.code === "23505" || /profiles_username_unique/i.test(error.message)) {
      return { ok: false, error: "That username is already taken." };
    }
    return { ok: false, error: error.message };
  }

  revalidatePath("/dashboard/admin/profile");
  return { ok: true, message: "Profile saved." };
}

// ===========================================================================
// Sign-in email
// ===========================================================================

/**
 * Change the address this admin signs in with.
 *
 * Supabase does NOT swap the address on the spot: it emails a confirmation
 * link to the new one, and the change only lands when that link is opened.
 * We say so plainly, because an admin who thinks their login changed but it
 * hasn't is one failed sign-in away from being locked out.
 */
export async function updateAdminEmail(
  _prev: AccountState,
  formData: FormData,
): Promise<AccountState> {
  const ctx = await adminSelf();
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

// ===========================================================================
// Password
// ===========================================================================

/**
 * Change the password, after proving the current one.
 *
 * Supabase's updateUser({ password }) does not ask for the old password, so a
 * grabbed session could silently take over an admin account. Re-signing in
 * with the current password first closes that: the whole point of the console
 * session policy is that admin credentials are worth protecting.
 */
export async function updateAdminPassword(
  _prev: AccountState,
  formData: FormData,
): Promise<AccountState> {
  const ctx = await adminSelf();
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

  // Re-authenticate. On success this also refreshes the session cookies, so
  // last_sign_in_at moves and the 8 hour clock restarts, which is correct:
  // they just proved who they are.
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

// ===========================================================================
// Sessions
// ===========================================================================

/**
 * End every session of this account except the one asking. Supabase keeps no
 * list of devices a page could show, so this is the control there is: one
 * switch for everything that is not this browser.
 */
export async function signOutOtherSessions(
  _prev: AccountState,
): Promise<AccountState> {
  const ctx = await adminSelf();
  if ("error" in ctx) return { ok: false, error: ctx.error };

  const { error } = await ctx.supabase.auth.signOut({ scope: "others" });
  if (error) return { ok: false, error: error.message };

  return { ok: true, message: "Every other device has been signed out." };
}
