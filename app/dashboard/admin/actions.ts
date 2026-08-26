"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { requireRole } from "@/lib/auth/require-role";
import type {
  AdminAction,
  FieldStatus,
  FieldType,
  OperatorStatus,
  ReportStatus,
} from "@/types/database";
import { SUB_CITIES } from "@/types/database";
import { parseMapCoords } from "@/lib/map-link";

export type ActionState = { ok: boolean; error?: string; message?: string };

const FIELD_TYPES: FieldType[] = ["5v5", "7v7", "11v11"];
const FIELD_STATUSES: FieldStatus[] = [
  "available",
  "unavailable",
  "out_of_service",
  "under_construction",
  "booked",
];

/**
 * Every action in this file re-proves the caller is an admin server-side.
 * The dashboard already gates on requireRole("admin"), but a Server Action is a
 * public HTTP endpoint — hidden UI is not authorization.
 */
async function adminContext() {
  const { user } = await requireRole("admin");
  const supabase = await createClient();
  if (!supabase) throw new Error("Supabase isn't configured.");
  return { supabase, adminId: user.id };
}

function revalidateAdmin() {
  revalidatePath("/dashboard/admin");
  revalidatePath("/dashboard/admin/users");
  revalidatePath("/dashboard/admin/operators");
  revalidatePath("/dashboard/admin/fields");
  revalidatePath("/dashboard/admin/reports");
}

// ===========================================================================
// Field operators
// ===========================================================================

/**
 * Create a field operator's login and profile.
 *
 * Operators never sign up. The admin types their details here; we create the
 * auth user with the service-role key (email pre-confirmed, so they can log in
 * straight away with the temporary password), then write the profile row
 * through the ADMIN'S session so the profiles_enforce_role trigger sees an
 * admin and honours role = 'field_operator'.
 */
export async function createOperator(
  _prev: ActionState,
  formData: FormData,
): Promise<ActionState> {
  const { supabase } = await adminContext();

  const fullName = String(formData.get("full_name") ?? "").trim();
  const email = String(formData.get("email") ?? "").trim().toLowerCase();
  const password = String(formData.get("password") ?? "");
  const phone = String(formData.get("phone_number") ?? "").trim();
  const subCity = String(formData.get("operator_sub_city") ?? "").trim();

  if (!fullName) return { ok: false, error: "Full name is required." };
  if (!email) return { ok: false, error: "Email is required." };
  if (password.length < 8) {
    return { ok: false, error: "Temporary password must be at least 8 characters." };
  }
  if (!SUB_CITIES.includes(subCity as (typeof SUB_CITIES)[number])) {
    return { ok: false, error: "Choose the sub-city this operator covers." };
  }

  const admin = createAdminClient();
  if (!admin) {
    return {
      ok: false,
      error:
        "SUPABASE_SERVICE_ROLE_KEY is not set. Add it to .env.local (Supabase → Project Settings → API → service_role) and restart the dev server to create operator logins.",
    };
  }

  const { data: created, error: createError } = await admin.auth.admin.createUser({
    email,
    password,
    email_confirm: true,
    user_metadata: { full_name: fullName, phone_number: phone || null },
  });

  if (createError || !created?.user) {
    return {
      ok: false,
      error: createError?.message ?? "Could not create that login.",
    };
  }

  // Profile row written as the admin, so the role trigger allows a non-player.
  const { error: profileError } = await supabase.from("profiles").insert({
    id: created.user.id,
    full_name: fullName,
    phone_number: phone || null,
    role: "field_operator",
    operator_status: "approved",
    operator_sub_city: subCity,
    skill_level: "intermediate",
  });

  if (profileError) {
    // Roll the orphaned auth user back so the admin can simply try again.
    await admin.auth.admin.deleteUser(created.user.id);
    return { ok: false, error: profileError.message };
  }

  revalidateAdmin();
  return {
    ok: true,
    message: `${fullName} can now log in with ${email}. Share the temporary password with them and ask them to change it.`,
  };
}

/** Promote an existing signed-up user to field operator (still needs approval). */
export async function promoteToOperator(
  _prev: ActionState,
  formData: FormData,
): Promise<ActionState> {
  const { supabase, adminId } = await adminContext();

  const userId = String(formData.get("user_id") ?? "");
  const subCity = String(formData.get("operator_sub_city") ?? "").trim();
  if (!userId) return { ok: false, error: "Missing user." };
  if (userId === adminId) {
    return { ok: false, error: "You can't change your own role." };
  }
  if (!SUB_CITIES.includes(subCity as (typeof SUB_CITIES)[number])) {
    return { ok: false, error: "Choose the sub-city this operator covers." };
  }

  // Only a PLAYER can be promoted — never an admin (that would silently strip
  // their admin role) and never a banned account.
  const { data: target } = await supabase
    .from("profiles")
    .select("role, account_status")
    .eq("id", userId)
    .maybeSingle();
  if (!target) return { ok: false, error: "That user no longer exists." };
  if (target.role !== "player") {
    return { ok: false, error: "Only players can be promoted to field operator." };
  }
  if (target.account_status === "banned") {
    return { ok: false, error: "Lift their ban before promoting them." };
  }

  const { error } = await supabase
    .from("profiles")
    .update({
      role: "field_operator",
      operator_status: "pending",
      operator_sub_city: subCity,
    })
    .eq("id", userId)
    // Belt to the check above's braces: the filter makes the check-then-update
    // race-proof — a role that changed in between simply matches zero rows.
    .eq("role", "player");

  if (error) return { ok: false, error: error.message };

  revalidateAdmin();
  return { ok: true, message: "Promoted. Approve them to unlock their fields." };
}

/** Approve / reject / suspend / re-approve an operator. */
export async function setOperatorStatus(
  operatorId: string,
  status: OperatorStatus,
): Promise<void> {
  const { supabase } = await adminContext();

  await supabase
    .from("profiles")
    .update({ operator_status: status })
    .eq("id", operatorId)
    .eq("role", "field_operator");

  revalidateAdmin();
}

/** Demote an operator back to a plain player and unassign their fields. */
export async function demoteOperator(operatorId: string): Promise<void> {
  const { supabase, adminId } = await adminContext();

  // Only an actual FIELD OPERATOR can be demoted. Without this, the endpoint
  // could strip an admin's role (bypassing every "admins can't be moderated"
  // guard) or let an admin demote themself out of the console.
  if (operatorId === adminId) return;
  const { data: target } = await supabase
    .from("profiles")
    .select("role")
    .eq("id", operatorId)
    .maybeSingle();
  if (target?.role !== "field_operator") return;

  await supabase.from("fields").update({ operator_id: null }).eq("operator_id", operatorId);
  await supabase
    .from("profiles")
    .update({ role: "player", operator_status: "none", operator_sub_city: null })
    .eq("id", operatorId)
    // Race-proof: same filter setOperatorStatus uses.
    .eq("role", "field_operator");

  revalidateAdmin();
}

// ===========================================================================
// Users
// ===========================================================================

/** Ban a user. They keep their login but every write is refused. */
export async function banUser(
  _prev: ActionState,
  formData: FormData,
): Promise<ActionState> {
  const { supabase, adminId } = await adminContext();

  const userId = String(formData.get("user_id") ?? "");
  const reason = String(formData.get("reason") ?? "").trim();

  if (!userId) return { ok: false, error: "Missing user." };
  if (!reason) return { ok: false, error: "Give a reason: the user sees it." };
  if (userId === adminId) {
    return { ok: false, error: "You can't ban your own account." };
  }

  const { data: target } = await supabase
    .from("profiles")
    .select("role")
    .eq("id", userId)
    .maybeSingle();

  if (target?.role === "admin") {
    return { ok: false, error: "Admins can't be banned from the dashboard." };
  }

  const { error } = await supabase
    .from("profiles")
    .update({
      account_status: "banned",
      ban_reason: reason,
      banned_at: new Date().toISOString(),
      banned_by: adminId,
    })
    .eq("id", userId)
    // The admin check above, made race-proof inside the update itself.
    .neq("role", "admin");

  if (error) return { ok: false, error: error.message };

  revalidateAdmin();
  return { ok: true, message: "User banned." };
}

/** Lift a ban. */
export async function unbanUser(userId: string): Promise<void> {
  const { supabase } = await adminContext();

  await supabase
    .from("profiles")
    .update({
      account_status: "active",
      ban_reason: null,
      banned_at: null,
      banned_by: null,
    })
    .eq("id", userId);

  revalidateAdmin();
}

const STORY_BUCKET = "stories";

/**
 * Remove someone's story (moderation, from the admin user-profile view).
 * Stories RLS is owner-scoped, so this goes through the service-role client —
 * adminContext() has already re-proven the caller is an admin.
 */
export async function deleteStoryAsAdmin(storyId: string): Promise<ActionState> {
  await adminContext();

  const admin = createAdminClient();
  if (!admin) {
    return {
      ok: false,
      error:
        "SUPABASE_SERVICE_ROLE_KEY is not set, so stories can't be moderated from here.",
    };
  }

  const { data: story } = await admin
    .from("stories")
    .select("id, user_id, image_url")
    .eq("id", storyId)
    .maybeSingle();
  if (!story) return { ok: false, error: "That story is already gone." };

  const { error } = await admin.from("stories").delete().eq("id", storyId);
  if (error) return { ok: false, error: error.message };

  // Best-effort: drop the image behind it too.
  const marker = `/object/public/${STORY_BUCKET}/`;
  const at = (story.image_url as string).indexOf(marker);
  if (at >= 0) {
    const path = decodeURIComponent(
      (story.image_url as string).slice(at + marker.length),
    );
    await admin.storage.from(STORY_BUCKET).remove([path]);
  }

  revalidateAdmin();
  revalidatePath(`/dashboard/admin/users/${story.user_id}`);
  return { ok: true, message: "Story removed." };
}

// ===========================================================================
// Fields
// ===========================================================================

/** Register a field. Only an admin can — operators never create their own. */
/**
 * Expand a pasted map link server-side and return its pinned coordinates.
 * Shortened links (maps.app.goo.gl, goo.gl/maps) don't allow CORS, so the
 * browser can't follow them — this action does, then parses the final URL
 * (and, as a fallback, the page itself, where Google embeds the pin).
 */
/**
 * Exact-domain allowlist for resolveMapLink. Matched as `host === d` or
 * `host.endsWith("." + d)` — never as a substring, so google.evil.com or
 * sphere.com can't sneak through and point this server-side fetch at
 * internal addresses.
 */
const MAP_LINK_HOSTS = [
  "google.com",
  "google.com.et",
  "goo.gl",
  "g.co",
  "apple.com",
  "openstreetmap.org",
  "osm.org",
  "waze.com",
  "bing.com",
  "here.com",
];

function isAllowedMapHost(hostname: string): boolean {
  const h = hostname.toLowerCase().replace(/\.$/, "");
  return MAP_LINK_HOSTS.some((d) => h === d || h.endsWith(`.${d}`));
}

export async function resolveMapLink(
  link: string,
): Promise<{ ok: boolean; lat?: number; lng?: number }> {
  await requireRole("admin");

  let url: URL;
  try {
    url = new URL(link.trim());
  } catch {
    return { ok: false };
  }
  if (url.protocol !== "https:" && url.protocol !== "http:") return { ok: false };
  // Only hop out to known map hosts — this action fetches whatever it's given.
  if (!isAllowedMapHost(url.hostname)) {
    return { ok: false };
  }

  try {
    const res = await fetch(url.toString(), {
      redirect: "follow",
      signal: AbortSignal.timeout(8000),
      headers: { "user-agent": "Mozilla/5.0 (compatible; KuasMeda/1.0)" },
    });
    // Redirects were followed above; refuse to parse anything that landed
    // outside the allowlist (a listed host 302-ing us somewhere else).
    let finalHost = "";
    try {
      finalHost = new URL(res.url).hostname;
    } catch {
      return { ok: false };
    }
    if (!isAllowedMapHost(finalHost)) return { ok: false };

    const fromUrl = parseMapCoords(res.url);
    if (fromUrl) return { ok: true, ...fromUrl };
    // The pin often only lives in the page markup (escaped &s included).
    const body = (await res.text()).slice(0, 400_000).replace(/\\u0026/g, "&");
    const fromBody = parseMapCoords(body);
    if (fromBody) return { ok: true, ...fromBody };
  } catch {
    /* timeout or network failure: treated as not found */
  }
  return { ok: false };
}

const PHOTO_BUCKET = "field-photos";
const MAX_PHOTO_BYTES = 8 * 1024 * 1024;
const MAX_PHOTOS = 8;

/**
 * Upload the admin's chosen photos to Supabase Storage and return their public
 * URLs (first one = the card). Uses the service-role client: storage writes are
 * privileged, and every caller has already passed requireRole("admin").
 */
async function uploadFieldPhotos(
  fieldName: string,
  photos: File[],
): Promise<{ urls: string[]; paths: string[] } | { error: string }> {
  const admin = createAdminClient();
  if (!admin) {
    return {
      error:
        "SUPABASE_SERVICE_ROLE_KEY is not set, so photos can't be uploaded. Add it to .env.local and restart the dev server.",
    };
  }

  // Idempotent: creating an existing bucket just tells us it's there.
  const { error: bucketError } = await admin.storage.createBucket(PHOTO_BUCKET, {
    public: true,
    fileSizeLimit: MAX_PHOTO_BYTES,
  });
  if (bucketError && !/already exists/i.test(bucketError.message)) {
    return { error: `Photo storage: ${bucketError.message}` };
  }

  const slug =
    fieldName.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "") || "field";
  const folder = `${slug}-${crypto.randomUUID().slice(0, 8)}`;
  const urls: string[] = [];
  const paths: string[] = [];

  for (let i = 0; i < photos.length; i++) {
    const photo = photos[i];
    const ext =
      (photo.name.split(".").pop() ?? "jpg").toLowerCase().replace(/[^a-z0-9]/g, "") || "jpg";
    const path = `${folder}/${i + 1}.${ext}`;
    const { error } = await admin.storage.from(PHOTO_BUCKET).upload(path, photo, {
      contentType: photo.type || "image/jpeg",
      upsert: false,
    });
    if (error) {
      // Don't leave a half-uploaded set behind.
      if (paths.length) await admin.storage.from(PHOTO_BUCKET).remove(paths);
      return { error: `Photo upload failed: ${error.message}` };
    }
    paths.push(path);
    urls.push(admin.storage.from(PHOTO_BUCKET).getPublicUrl(path).data.publicUrl);
  }
  return { urls, paths };
}

export async function createFieldAsAdmin(
  _prev: ActionState,
  formData: FormData,
): Promise<ActionState> {
  const { supabase, adminId } = await adminContext();

  const name = String(formData.get("name") ?? "").trim();
  const location_name = String(formData.get("location_name") ?? "").trim();
  const sub_city = String(formData.get("sub_city") ?? "").trim();
  const description = String(formData.get("description") ?? "").trim();
  const operatorRaw = String(formData.get("operator_id") ?? "");
  const typeRaw = String(formData.get("field_type") ?? "5v5");
  const price_per_hour = Number(formData.get("price_per_hour") ?? 0);
  const monthly_fee_per_player = Number(formData.get("monthly_fee_per_player") ?? 0);
  const latRaw = String(formData.get("latitude") ?? "").trim();
  const lngRaw = String(formData.get("longitude") ?? "").trim();
  const photos = formData
    .getAll("photos")
    .filter((p): p is File => p instanceof File && p.size > 0)
    .slice(0, MAX_PHOTOS);

  for (const photo of photos) {
    if (!photo.type.startsWith("image/")) {
      return { ok: false, error: `${photo.name} is not an image.` };
    }
    if (photo.size > MAX_PHOTO_BYTES) {
      return { ok: false, error: `${photo.name} is over 8MB — resize it and try again.` };
    }
  }

  if (!name || !location_name) {
    return { ok: false, error: "Field name and location are required." };
  }
  if (!SUB_CITIES.includes(sub_city as (typeof SUB_CITIES)[number])) {
    return { ok: false, error: "Choose a sub-city." };
  }
  if (!Number.isFinite(price_per_hour) || price_per_hour < 0) {
    return { ok: false, error: "Enter a valid price per hour." };
  }
  if (!Number.isFinite(monthly_fee_per_player) || monthly_fee_per_player < 0) {
    return { ok: false, error: "Enter a valid monthly fee per player." };
  }

  const latitude = latRaw === "" ? null : Number(latRaw);
  const longitude = lngRaw === "" ? null : Number(lngRaw);
  if (latitude !== null && !Number.isFinite(latitude)) {
    return { ok: false, error: "Latitude must be a number (or left blank)." };
  }
  if (longitude !== null && !Number.isFinite(longitude)) {
    return { ok: false, error: "Longitude must be a number (or left blank)." };
  }

  // Upload first so the field row is only created once its photos are safe.
  let photoUrls: string[] = [];
  let photoPaths: string[] = [];
  if (photos.length) {
    const uploaded = await uploadFieldPhotos(name, photos);
    if ("error" in uploaded) return { ok: false, error: uploaded.error };
    photoUrls = uploaded.urls;
    photoPaths = uploaded.paths;
  }

  const { data: created, error } = await supabase
    .from("fields")
    .insert({
      operator_id: operatorRaw || null,
      created_by: adminId,
      name,
      description,
      location_name,
      city: "Addis Ababa",
      sub_city,
      latitude,
      longitude,
      price_per_hour,
      monthly_fee_per_player,
      field_type: FIELD_TYPES.includes(typeRaw as FieldType)
        ? (typeRaw as FieldType)
        : "5v5",
      status: "available",
      image_url: photoUrls[0] ?? null,
    })
    .select("id")
    .single();

  if (error || !created) {
    // Don't strand the uploads if the row never landed.
    if (photoPaths.length) {
      await createAdminClient()?.storage.from(PHOTO_BUCKET).remove(photoPaths);
    }
    return { ok: false, error: error?.message ?? "Could not register the field." };
  }

  // Every photo goes in the gallery; the field page dedupes the cover itself.
  if (photoUrls.length) {
    await supabase.from("field_images").insert(
      photoUrls.map((url, i) => ({ field_id: created.id, url, sort_order: i })),
    );
  }

  revalidateAdmin();
  revalidatePath("/fields");
  return { ok: true, message: `${name} registered.` };
}

/** Edit a field's details (admin only — the operator can't change these). */
export async function updateFieldAsAdmin(
  _prev: ActionState,
  formData: FormData,
): Promise<ActionState> {
  const { supabase } = await adminContext();

  const id = String(formData.get("field_id") ?? "");
  if (!id) return { ok: false, error: "Missing field." };

  const name = String(formData.get("name") ?? "").trim();
  const location_name = String(formData.get("location_name") ?? "").trim();
  const sub_city = String(formData.get("sub_city") ?? "").trim();
  const description = String(formData.get("description") ?? "").trim();
  const typeRaw = String(formData.get("field_type") ?? "5v5");
  const price_per_hour = Number(formData.get("price_per_hour") ?? 0);
  const monthly_fee_per_player = Number(formData.get("monthly_fee_per_player") ?? 0);

  if (!name || !location_name) {
    return { ok: false, error: "Field name and location are required." };
  }
  if (!SUB_CITIES.includes(sub_city as (typeof SUB_CITIES)[number])) {
    return { ok: false, error: "Choose a sub-city." };
  }
  if (!Number.isFinite(price_per_hour) || price_per_hour < 0) {
    return { ok: false, error: "Enter a valid price per hour." };
  }
  if (!Number.isFinite(monthly_fee_per_player) || monthly_fee_per_player < 0) {
    return { ok: false, error: "Enter a valid monthly fee per player." };
  }

  const { error } = await supabase
    .from("fields")
    .update({
      name,
      description,
      location_name,
      sub_city,
      price_per_hour,
      monthly_fee_per_player,
      field_type: FIELD_TYPES.includes(typeRaw as FieldType)
        ? (typeRaw as FieldType)
        : "5v5",
    })
    .eq("id", id);

  if (error) return { ok: false, error: error.message };

  revalidateAdmin();
  revalidatePath(`/fields/${id}`);
  return { ok: true, message: "Field updated." };
}

/** Assign (or unassign) the operator who runs a field. */
export async function assignFieldOperator(
  fieldId: string,
  operatorId: string | null,
): Promise<void> {
  const { supabase } = await adminContext();

  await supabase
    .from("fields")
    .update({ operator_id: operatorId })
    .eq("id", fieldId);

  revalidateAdmin();
  revalidatePath(`/fields/${fieldId}`);
}

/** An admin can also force a field's status (e.g. shut a disputed pitch). */
export async function setFieldStatusAsAdmin(
  fieldId: string,
  status: FieldStatus,
): Promise<void> {
  const { supabase } = await adminContext();
  if (!FIELD_STATUSES.includes(status)) return;

  await supabase.from("fields").update({ status }).eq("id", fieldId);

  revalidateAdmin();
  revalidatePath("/fields");
  revalidatePath(`/fields/${fieldId}`);
}

// ===========================================================================
// Disputes
// ===========================================================================

/**
 * Resolve a dispute: record the decision, and carry out the action in the same
 * step so "reviewed" never means "and then nothing happened".
 */
export async function resolveReport(
  _prev: ActionState,
  formData: FormData,
): Promise<ActionState> {
  const { supabase, adminId } = await adminContext();

  const reportId = String(formData.get("report_id") ?? "");
  const statusRaw = String(formData.get("status") ?? "resolved");
  const actionRaw = String(formData.get("action_taken") ?? "none");
  const note = String(formData.get("resolution_note") ?? "").trim();

  if (!reportId) return { ok: false, error: "Missing report." };

  const status: ReportStatus = (
    ["pending", "reviewed", "dismissed", "resolved"] as ReportStatus[]
  ).includes(statusRaw as ReportStatus)
    ? (statusRaw as ReportStatus)
    : "resolved";

  const action: AdminAction = (
    [
      "none",
      "warning",
      "suspended_operator",
      "banned_user",
      "dismissed",
    ] as AdminAction[]
  ).includes(actionRaw as AdminAction)
    ? (actionRaw as AdminAction)
    : "none";

  const { data: report } = await supabase
    .from("reports")
    .select("reported_player_id, reported_operator_id")
    .eq("id", reportId)
    .maybeSingle();

  if (!report) return { ok: false, error: "That report no longer exists." };

  // Carry out the decision.
  if (action === "banned_user") {
    const targetId =
      (report.reported_player_id as string | null) ??
      (report.reported_operator_id as string | null);
    if (targetId) {
      if (targetId === adminId) {
        return { ok: false, error: "You can't ban your own account." };
      }
      await supabase
        .from("profiles")
        .update({
          account_status: "banned",
          ban_reason: note || "Banned following a dispute review.",
          banned_at: new Date().toISOString(),
          banned_by: adminId,
        })
        .eq("id", targetId)
        .neq("role", "admin");
    }
  }

  if (action === "suspended_operator" && report.reported_operator_id) {
    await supabase
      .from("profiles")
      .update({ operator_status: "suspended" })
      .eq("id", report.reported_operator_id as string)
      .eq("role", "field_operator");
  }

  const { error } = await supabase
    .from("reports")
    .update({
      status,
      action_taken: action,
      resolution_note: note || null,
      resolved_by: adminId,
      resolved_at: new Date().toISOString(),
    })
    .eq("id", reportId);

  if (error) return { ok: false, error: error.message };

  revalidateAdmin();
  return { ok: true, message: "Dispute closed." };
}
