"use server";

import { attachPrivate } from "@/lib/data/private-profile";
import { savePhone } from "@/lib/data/contacts";
import { revalidatePath } from "next/cache";
import { headers } from "next/headers";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { createClient as createBareClient } from "@supabase/supabase-js";
import {
  normalizeUsername,
  usernameFormatError,
  USERNAME_MIN,
  USERNAME_MAX,
  USERNAME_COOLDOWN_DAYS,
} from "@/lib/auth/username-shared";

export type UpdateProfileState = { ok: boolean; error?: string };

const COOLDOWN_MS = USERNAME_COOLDOWN_DAYS * 24 * 60 * 60 * 1000;

const AVATAR_BUCKET = "avatars";
const STORY_BUCKET = "stories";
const MAX_AVATAR_BYTES = 4 * 1024 * 1024;
const MAX_STORY_BYTES = 8 * 1024 * 1024;

async function ownContext() {
  const supabase = await createClient();
  if (!supabase) return { error: "Authentication isn't configured." as const };
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { error: "You are not signed in." as const };
  return { supabase, userId: user.id };
}

/**
 * Storage writes go through the service-role client (buckets are private to
 * the app; no public write policies). Every caller has already proven the
 * session above, and every object path starts with that user's own id.
 */
async function uploadImage(
  bucket: string,
  path: string,
  file: File,
): Promise<{ url: string } | { error: string }> {
  const admin = createAdminClient();
  if (!admin) {
    return {
      error:
        "SUPABASE_SERVICE_ROLE_KEY is not set, so photos can't be uploaded. Add it to .env.local and restart the dev server.",
    };
  }
  const { error: bucketError } = await admin.storage.createBucket(bucket, {
    public: true,
    fileSizeLimit: MAX_STORY_BYTES,
  });
  if (bucketError && !/already exists/i.test(bucketError.message)) {
    return { error: `Storage: ${bucketError.message}` };
  }
  const { error } = await admin.storage.from(bucket).upload(path, file, {
    contentType: file.type || "image/jpeg",
    upsert: false,
  });
  if (error) return { error: `Upload failed: ${error.message}` };
  return { url: admin.storage.from(bucket).getPublicUrl(path).data.publicUrl };
}

/** Best-effort delete of a storage object, addressed by its public URL. */
async function removeByPublicUrl(bucket: string, publicUrl: string) {
  const marker = `/object/public/${bucket}/`;
  const at = publicUrl.indexOf(marker);
  if (at < 0) return;
  const path = decodeURIComponent(publicUrl.slice(at + marker.length));
  await createAdminClient()?.storage.from(bucket).remove([path]);
}

const fileExt = (file: File) =>
  (file.name.split(".").pop() ?? "jpg").toLowerCase().replace(/[^a-z0-9]/g, "") || "jpg";

// ===========================================================================
// Profile details (name, phone, username)
// ===========================================================================

/**
 * Update the signed-in user's own profile. RLS ("profiles: update own")
 * guarantees a user can only ever touch their own row, but we still scope the
 * query to auth.uid() so the intent is explicit.
 *
 * The username is unique (case-insensitive, DB-enforced) and can be changed
 * at most once every USERNAME_COOLDOWN_DAYS days.
 */
export async function updateProfile(
  _prev: UpdateProfileState,
  formData: FormData,
): Promise<UpdateProfileState> {
  const ctx = await ownContext();
  if ("error" in ctx) return { ok: false, error: ctx.error };
  const { supabase, userId } = ctx;

  const fullName = String(formData.get("full_name") ?? "").trim();
  const phoneRaw = String(formData.get("phone_number") ?? "").trim();
  const usernameRaw = String(formData.get("username") ?? "").trim();
  const bio = String(formData.get("bio") ?? "").trim();

  if (!fullName) return { ok: false, error: "Full name is required." };
  if (bio.length > 160) return { ok: false, error: "Bios stay under 160 characters." };

  // The PhoneInput submits a normalized +<code><local> (no trunk zero); this
  // guard is the server-side backstop for hand-crafted requests.
  if (phoneRaw && !/^\+[1-9]\d{5,14}$/.test(phoneRaw)) {
    return {
      ok: false,
      error: "Phone number must be the country code plus the number, like +251966331110.",
    };
  }

  const update: Record<string, unknown> = {
    full_name: fullName,
    bio,
    is_private: formData.get("is_private") === "on",
  };

  // --- Username: only touched when it actually changes -------------------
  if (usernameRaw) {
    const next = normalizeUsername(usernameRaw);
    const { data: current } = await supabase
      .from("profiles")
      .select("username")
      .eq("id", userId)
      .single();
    const [clock] = await attachPrivate(supabase, [{ id: userId }]);
    const changedAt = (clock as { username_changed_at?: string | null }).username_changed_at;

    const previous = current?.username ? normalizeUsername(current.username) : null;
    if (next !== previous) {
      const formatError = usernameFormatError(next);
      if (formatError) {
        return {
          ok: false,
          error: `Username must be ${USERNAME_MIN}-${USERNAME_MAX} characters: lowercase letters, digits, _ or . (starting with a letter or digit).`,
        };
      }
      if (previous && changedAt) {
        const nextAllowed =
          new Date(changedAt).getTime() + COOLDOWN_MS;
        if (Date.now() < nextAllowed) {
          return {
            ok: false,
            error: `Usernames can only be changed once every ${USERNAME_COOLDOWN_DAYS} days. You can change yours again on ${new Date(nextAllowed).toLocaleDateString()}.`,
          };
        }
      }
      update.username = next;
    }
  }

  const { error } = await supabase.from("profiles").update(update).eq("id", userId);
  if (error) {
    if (error.code === "23505" || /profiles_username_unique/i.test(error.message)) {
      return { ok: false, error: "That username is already taken." };
    }
    if (/username cooldown/i.test(error.message)) {
      return { ok: false, error: `Usernames can only be changed once every ${USERNAME_COOLDOWN_DAYS} days.` };
    }
    return { ok: false, error: error.message };
  }
  // Its own update, so a database without migration-network.sql still saves the rest.
  if (formData.has("find_by_contact")) {
    await supabase.from("profiles").update({ find_by_contact: formData.get("find_by_contact") === "on" }).eq("id", userId);
  }
  // Only a form with a phone field touches the phone (the signup finish step has none).
  if (formData.has("phone_number") && !(await savePhone(supabase, userId, phoneRaw || null))) {
    return { ok: false, error: "Your phone number could not be saved. Try again." };
  }

  revalidatePath("/profile");
  return { ok: true };
}

// ===========================================================================
// Avatar
// ===========================================================================

/** Upload a new profile picture and point the profile at it, in one step. */
export async function updateAvatar(
  formData: FormData,
): Promise<{ ok: boolean; error?: string; url?: string }> {
  const ctx = await ownContext();
  if ("error" in ctx) return { ok: false, error: ctx.error };
  const { supabase, userId } = ctx;

  const file = formData.get("avatar");
  if (!(file instanceof File) || file.size === 0) {
    return { ok: false, error: "Choose a picture first." };
  }
  if (!file.type.startsWith("image/")) {
    return { ok: false, error: "The profile picture must be an image." };
  }
  if (file.size > MAX_AVATAR_BYTES) {
    return { ok: false, error: "Profile pictures can be up to 4MB." };
  }

  const { data: current } = await supabase
    .from("profiles")
    .select("avatar_url")
    .eq("id", userId)
    .single();

  const uploaded = await uploadImage(
    AVATAR_BUCKET,
    `${userId}/avatar-${Date.now()}.${fileExt(file)}`,
    file,
  );
  if ("error" in uploaded) return { ok: false, error: uploaded.error };

  const { error } = await supabase
    .from("profiles")
    .update({ avatar_url: uploaded.url })
    .eq("id", userId);
  if (error) {
    await removeByPublicUrl(AVATAR_BUCKET, uploaded.url);
    return { ok: false, error: error.message };
  }

  // The old picture is unreachable now; don't hoard it.
  if (current?.avatar_url) await removeByPublicUrl(AVATAR_BUCKET, current.avatar_url);

  revalidatePath("/profile");
  // The admin console keeps its own profile route; refresh that too, or the
  // new photo only appears there after a hard reload.
  revalidatePath("/dashboard/admin/profile");
  return { ok: true, url: uploaded.url };
}

// ===========================================================================
// Stories (24-hour, owner-only)
// ===========================================================================

export type StoryActionState = { ok: boolean; error?: string };

export async function postStory(
  _prev: StoryActionState,
  formData: FormData,
): Promise<StoryActionState> {
  const ctx = await ownContext();
  if ("error" in ctx) return { ok: false, error: ctx.error };
  const { supabase, userId } = ctx;

  const file = formData.get("story_image");
  const caption = String(formData.get("caption") ?? "").trim().slice(0, 200);
  const isHighlight = formData.get("is_highlight") === "on";

  if (!(file instanceof File) || file.size === 0) {
    return { ok: false, error: "Pick a photo for your story." };
  }
  if (!file.type.startsWith("image/")) {
    return { ok: false, error: "Stories are photos. Choose an image." };
  }
  if (file.size > MAX_STORY_BYTES) {
    return { ok: false, error: "Story photos can be up to 8MB." };
  }

  const uploaded = await uploadImage(
    STORY_BUCKET,
    `${userId}/${crypto.randomUUID()}.${fileExt(file)}`,
    file,
  );
  if ("error" in uploaded) return { ok: false, error: uploaded.error };

  // The row itself goes through the user's own session, so the "stories: own
  // all" RLS policy is what authorizes it.
  const { error } = await supabase.from("stories").insert({
    user_id: userId,
    image_url: uploaded.url,
    caption,
    is_highlight: isHighlight,
  });
  if (error) {
    await removeByPublicUrl(STORY_BUCKET, uploaded.url);
    return {
      ok: false,
      error: /relation .* does not exist/i.test(error.message)
        ? "Stories are not switched on for this deployment yet."
        : error.message,
    };
  }

  revalidatePath("/profile");
  return { ok: true };
}

/**
 * Star / unstar a story. A highlight is permanent on the profile: it survives
 * the 24-hour expiry sweep until the owner unstars or deletes it.
 */
export async function toggleStoryHighlight(
  storyId: string,
  on: boolean,
): Promise<StoryActionState> {
  const ctx = await ownContext();
  if ("error" in ctx) return { ok: false, error: ctx.error };
  const { supabase, userId } = ctx;

  const { error } = await supabase
    .from("stories")
    .update({ is_highlight: on })
    .eq("id", storyId)
    .eq("user_id", userId);
  if (error) return { ok: false, error: error.message };

  revalidatePath("/profile");
  return { ok: true };
}

export async function deleteStory(storyId: string): Promise<StoryActionState> {
  const ctx = await ownContext();
  if ("error" in ctx) return { ok: false, error: ctx.error };
  const { supabase, userId } = ctx;

  const { data: story } = await supabase
    .from("stories")
    .select("id, image_url")
    .eq("id", storyId)
    .eq("user_id", userId)
    .single();
  if (!story) return { ok: false, error: "Story not found." };

  const { error } = await supabase.from("stories").delete().eq("id", story.id);
  if (error) return { ok: false, error: error.message };

  await removeByPublicUrl(STORY_BUCKET, story.image_url);
  revalidatePath("/profile");
  return { ok: true };
}

// ===========================================================================
// Cover photo + password (player console "Edit profile")
// ===========================================================================

const COVER_BUCKET = "covers";
const MAX_COVER_BYTES = 6 * 1024 * 1024;

/** Upload a banner photo for the player hero and point the profile at it. */
export async function updateCover(
  formData: FormData,
): Promise<{ ok: boolean; error?: string; url?: string }> {
  const ctx = await ownContext();
  if ("error" in ctx) return { ok: false, error: ctx.error };
  const { supabase, userId } = ctx;

  const file = formData.get("cover");
  if (!(file instanceof File) || file.size === 0) {
    return { ok: false, error: "Choose a picture first." };
  }
  if (!file.type.startsWith("image/")) {
    return { ok: false, error: "The cover must be an image." };
  }
  if (file.size > MAX_COVER_BYTES) {
    return { ok: false, error: "Cover photos can be up to 6MB." };
  }

  const { data: current } = await supabase
    .from("profiles")
    .select("cover_url")
    .eq("id", userId)
    .single();

  const uploaded = await uploadImage(
    COVER_BUCKET,
    `${userId}/cover-${Date.now()}.${fileExt(file)}`,
    file,
  );
  if ("error" in uploaded) return { ok: false, error: uploaded.error };

  const { error } = await supabase
    .from("profiles")
    .update({ cover_url: uploaded.url })
    .eq("id", userId);
  if (error) {
    await removeByPublicUrl(COVER_BUCKET, uploaded.url);
    return {
      ok: false,
      error: /cover_url/.test(error.message)
        ? "Cover photos are not switched on for this deployment yet."
        : error.message,
    };
  }
  if (current?.cover_url) await removeByPublicUrl(COVER_BUCKET, current.cover_url);

  revalidatePath("/profile");
  revalidatePath("/dashboard/player");
  return { ok: true, url: uploaded.url };
}

/** Take the banner down: clear the pointer, then drop the file behind it. */
export async function removeCover(): Promise<{ ok: boolean; error?: string }> {
  const ctx = await ownContext();
  if ("error" in ctx) return { ok: false, error: ctx.error };
  const { supabase, userId } = ctx;

  const { data: current } = await supabase
    .from("profiles")
    .select("cover_url")
    .eq("id", userId)
    .single();

  const { error } = await supabase
    .from("profiles")
    .update({ cover_url: null })
    .eq("id", userId);
  if (error) return { ok: false, error: error.message };
  if (current?.cover_url) await removeByPublicUrl(COVER_BUCKET, current.cover_url);

  revalidatePath("/profile");
  revalidatePath("/dashboard/player");
  return { ok: true };
}

/** Set a new password for the signed-in user (needs a live session). */
export async function changePassword(
  formData: FormData,
): Promise<{ ok: boolean; error?: string }> {
  const ctx = await ownContext();
  if ("error" in ctx) return { ok: false, error: ctx.error };
  const { supabase } = ctx;

  const password = String(formData.get("password") ?? "");
  const confirm = String(formData.get("confirm") ?? "");
  if (password.length < 8) {
    return { ok: false, error: "Use at least 8 characters for your password." };
  }
  if (password !== confirm) return { ok: false, error: "Passwords do not match." };

  const { error } = await supabase.auth.updateUser({ password });
  if (error) return { ok: false, error: error.message };
  return { ok: true };
}

// ===========================================================================
// Changing the sign in email (players only)
// ===========================================================================

/**
 * Start an email change for the signed in player, after proving it is really
 * them: the password is checked on a throwaway client (so the live session is
 * never touched), and an account with a verified authenticator must have
 * stepped this session up to AAL2 first (the dialog verifies the code before
 * calling here). Supabase then mails a confirmation link and the address
 * switches only after it is clicked, so a typo cannot lock anyone out and a
 * stolen session cannot quietly steal the account. The admin's email lives
 * with the infrastructure and an operator's is managed by the admin who
 * provisioned it, so both are refused here.
 */
export async function changeEmail(
  formData: FormData,
): Promise<{ ok: boolean; error?: string }> {
  const ctx = await ownContext();
  if ("error" in ctx) return { ok: false, error: ctx.error };
  const { supabase, userId } = ctx;

  const email = String(formData.get("email") ?? "").trim().toLowerCase();
  const password = String(formData.get("password") ?? "");
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    return { ok: false, error: "Enter a valid email address." };
  }
  if (!password) {
    return { ok: false, error: "Enter your password to confirm it is you." };
  }

  const { data: profile } = await supabase
    .from("profiles")
    .select("role")
    .eq("id", userId)
    .maybeSingle();
  if (profile?.role !== "player") {
    return { ok: false, error: "Only players change their email here." };
  }

  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user?.email) return { ok: false, error: "You are not signed in." };
  if (user.email.toLowerCase() === email) {
    return {
      ok: false,
      error: "That is already the email on this account. Enter a different one.",
    };
  }

  // Prove the password without touching the live session's cookies.
  const bare = createBareClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
    { auth: { persistSession: false, autoRefreshToken: false } },
  );
  const { error: pwError } = await bare.auth.signInWithPassword({
    email: user.email,
    password,
  });
  if (pwError) {
    return { ok: false, error: "That password is not right. Try again." };
  }
  await bare.auth.signOut();

  // An account with a verified authenticator must have entered its code this
  // session; the dialog verifies it client side, which raises the session to
  // AAL2, and this is the server side proof of that step.
  const { data: factors } = await supabase.auth.mfa.listFactors();
  const hasTotp = (factors?.totp ?? []).some((f) => f.status === "verified");
  if (hasTotp) {
    const { data: aal } = await supabase.auth.mfa.getAuthenticatorAssuranceLevel();
    if (aal?.currentLevel !== "aal2") {
      return {
        ok: false,
        error: "Confirm the code from your authenticator app first.",
      };
    }
  }

  const origin = (await headers()).get("origin");
  const { error } = await supabase.auth.updateUser(
    { email },
    origin ? { emailRedirectTo: `${origin}/auth/callback` } : undefined,
  );
  if (error) return { ok: false, error: error.message };
  return { ok: true };
}

// ===========================================================================
// Closing an account
// ===========================================================================

/**
 * Delete the signed in account and everything hanging off it.
 *
 * profiles.id references auth.users on delete cascade, and every row a player
 * owns (memberships, applications, dues, ratings, bookings, stories) cascades
 * from profiles, so removing the auth user is the whole job.
 *
 * One thing is refused: closing an account with dues still outstanding. Those
 * rows are an operator's record of money owed, and letting a player erase them
 * by pressing delete would turn this into a way to walk out on a debt. They
 * settle first, the operator marks it paid, and then the account can go.
 */
export async function deleteOwnAccount(): Promise<{ ok: boolean; error?: string }> {
  const ctx = await ownContext();
  if ("error" in ctx) return { ok: false, error: ctx.error };
  const { supabase, userId } = ctx;

  const { data: profile } = await supabase
    .from("profiles")
    .select("role")
    .eq("id", userId)
    .single();

  // An admin closing their own account could leave the platform with nobody
  // able to appoint operators or settle disputes. That goes through a person.
  if (profile?.role === "admin") {
    return {
      ok: false,
      error: "Admin accounts are closed by another admin, not from this dialog.",
    };
  }

  const { data: open } = await supabase
    .from("group_dues")
    .select("amount")
    .eq("player_id", userId)
    .eq("status", "unpaid");

  if (open?.length) {
    const total = open.reduce((sum, d) => sum + Number(d.amount), 0);
    return {
      ok: false,
      error: `You still owe ${total.toLocaleString("en-US")} Br. Settle it with your field operator, wait for them to mark it paid, then close the account.`,
    };
  }

  const admin = createAdminClient();
  if (!admin) {
    return { ok: false, error: "Account deletion isn't configured on this deployment." };
  }

  // Photos live outside the database, so no cascade reaches them.
  for (const bucket of [AVATAR_BUCKET, COVER_BUCKET, STORY_BUCKET]) {
    const { data: files } = await admin.storage.from(bucket).list(userId);
    if (files?.length) {
      await admin.storage.from(bucket).remove(files.map((f) => `${userId}/${f.name}`));
    }
  }

  const { error } = await admin.auth.admin.deleteUser(userId);
  if (error) return { ok: false, error: error.message };

  await supabase.auth.signOut();
  return { ok: true };
}

/**
 * Turn a set of archived stories into a named highlight reel. Every id has to
 * belong to the caller; RLS backs that up even if the filter were bypassed.
 */
export async function createHighlight(
  name: string,
  storyIds: string[],
): Promise<{ ok: boolean; error?: string }> {
  const ctx = await ownContext();
  if ("error" in ctx) return { ok: false, error: ctx.error };
  const { supabase, userId } = ctx;

  const trimmed = name.trim();
  if (!trimmed) return { ok: false, error: "Give the highlight a name." };
  if (trimmed.length > 30) return { ok: false, error: "Highlight names stay under 30 characters." };
  if (!storyIds.length) return { ok: false, error: "Pick at least one story." };

  const ids = storyIds.slice(0, 60);
  const { error } = await supabase
    .from("stories")
    .update({ is_highlight: true, highlight_name: trimmed })
    .in("id", ids)
    .eq("user_id", userId);

  // A database still on the older schema has no highlight_name column. The
  // reel is saved unnamed rather than lost, and it picks up its name once the
  // schema catches up.
  if (error && /highlight_name/.test(error.message)) {
    const fallback = await supabase
      .from("stories")
      .update({ is_highlight: true })
      .in("id", ids)
      .eq("user_id", userId);
    if (fallback.error) return { ok: false, error: fallback.error.message };
    revalidatePath("/profile");
    return { ok: true };
  }
  if (error) return { ok: false, error: error.message };

  revalidatePath("/profile");
  return { ok: true };
}
