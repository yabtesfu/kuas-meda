"use server";

import { savePhone } from "@/lib/data/contacts";
import { areaById, subCityOf } from "@/lib/locations";
import { attachPrivate } from "@/lib/data/private-profile";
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
import { FIELD_TYPES, SUB_CITIES } from "@/types/database";
import { parseMapCoords } from "@/lib/map-link";
import {
  sendOperatorLoginEmail,
  sendOperatorPromotedEmail,
} from "@/lib/email/operator";

export type ActionState = { ok: boolean; error?: string; message?: string };

/** Adding an operator also reports where their email went, and whether it did. */
export type OperatorAddedState = ActionState & { email?: string; emailed?: boolean };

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
 * public HTTP endpoint, hidden UI is not authorization.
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
 * admin and honours role = 'field_operator'. Last, the login is emailed to
 * them. A failed email does not undo the account: `emailed` comes back false
 * and the admin passes the password on themselves.
 */
export async function createOperator(
  _prev: ActionState,
  formData: FormData,
): Promise<OperatorAddedState> {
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
  // The operator's number is for admins only, kept in profile_contacts.
  if (phone) await savePhone(supabase, created.user.id, phone);

  const emailed = await sendOperatorLoginEmail({
    to: email,
    name: fullName,
    password,
    subCity,
  });

  revalidateAdmin();
  return { ok: true, email, emailed };
}

/** Promote an existing signed-up user to field operator (still needs approval). */
export async function promoteToOperator(
  _prev: ActionState,
  formData: FormData,
): Promise<OperatorAddedState> {
  const { supabase, adminId } = await adminContext();

  const userId = String(formData.get("user_id") ?? "");
  const subCity = String(formData.get("operator_sub_city") ?? "").trim();
  if (!userId) return { ok: false, error: "Choose a player to promote." };
  if (userId === adminId) {
    return { ok: false, error: "You can't change your own role." };
  }
  if (!SUB_CITIES.includes(subCity as (typeof SUB_CITIES)[number])) {
    return { ok: false, error: "Choose the sub-city this operator covers." };
  }

  // Only a PLAYER can be promoted, never an admin (that would silently strip
  // their admin role) and never a banned account.
  const { data: target } = await supabase
    .from("profiles")
    .select("role, full_name")
    .eq("id", userId)
    .maybeSingle();
  if (!target) return { ok: false, error: "That user no longer exists." };
  if (target.role !== "player") {
    return { ok: false, error: "Only players can be promoted to field operator." };
  }
  const [withStatus] = await attachPrivate(supabase, [{ id: userId }]);
  if ((withStatus as { account_status?: string }).account_status === "banned") {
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
    // race-proof, a role that changed in between simply matches zero rows.
    .eq("role", "player");

  if (error) return { ok: false, error: error.message };

  // Their address lives in auth.users, which only the service role can read.
  const { data: account } =
    (await createAdminClient()?.auth.admin.getUserById(userId)) ?? {};
  const email = account?.user?.email;
  const emailed = email
    ? await sendOperatorPromotedEmail({
        to: email,
        name: target.full_name,
        subCity,
      })
    : false;

  revalidateAdmin();
  return { ok: true, email, emailed };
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
/**
 * Move a field operator's sign in email. Admin only, and immediate: the
 * operator asked the admin (Reach admin) and the admin is the confirmation,
 * so no link round trip. Applies through the service role; Supabase refuses
 * an address that is already taken.
 */
export async function changeOperatorEmail(
  operatorId: string,
  email: string,
): Promise<ActionState> {
  const { supabase } = await adminContext();

  const next = email.trim().toLowerCase();
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(next)) {
    return { ok: false, error: "Enter a valid email address." };
  }

  const { data: target } = await supabase
    .from("profiles")
    .select("role")
    .eq("id", operatorId)
    .maybeSingle();
  if (target?.role !== "field_operator") {
    return { ok: false, error: "That account is not a field operator." };
  }

  const admin = createAdminClient();
  if (!admin) {
    return { ok: false, error: "The service role key is not configured." };
  }
  const { error } = await admin.auth.admin.updateUserById(operatorId, {
    email: next,
    email_confirm: true,
  });
  if (error) return { ok: false, error: error.message };

  revalidatePath(`/dashboard/admin/operators/${operatorId}`);
  return { ok: true };
}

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

  // Ban details live in profile_private, which only admins write.
  const { error } = await supabase
    .from("profile_private")
    .update({
      account_status: "banned",
      ban_reason: reason,
      banned_at: new Date().toISOString(),
      banned_by: adminId,
    })
    .eq("id", userId);

  if (error) return { ok: false, error: error.message };

  revalidateAdmin();
  return { ok: true, message: "User banned." };
}

/** Lift a ban. */
export async function unbanUser(userId: string): Promise<void> {
  const { supabase } = await adminContext();

  await supabase
    .from("profile_private")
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
 * Stories RLS is owner-scoped, so this goes through the service-role client, 
 * adminContext() has already re-proven the caller is an admin.
 */
export async function deleteStoryAsAdmin(storyId: string): Promise<ActionState> {
  const { adminId } = await adminContext();

  const admin = createAdminClient(adminId);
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

/** Register a field. Only an admin can, operators never create their own. */
/**
 * Expand a pasted map link server-side and return its pinned coordinates.
 * Shortened links (maps.app.goo.gl, goo.gl/maps) don't allow CORS, so the
 * browser can't follow them, this action does, then parses the final URL
 * (and, as a fallback, the page itself, where Google embeds the pin).
 */
/**
 * Exact-domain allowlist for resolveMapLink. Matched as `host === d` or
 * `host.endsWith("." + d)`, never as a substring, so google.evil.com or
 * sphere.com can't sneak through and point this server-side fetch at
 * internal addresses.
 */
const MAP_LINK_HOSTS = [
  "google.com",
  "google.com.et",
  "goo.gl",
  "g.co",
  "apple.com",
  // Apple's short share links live on the bare .apple TLD (maps.apple/p/…).
  "maps.apple",
  "openstreetmap.org",
  "osm.org",
  "waze.com",
  "bing.com",
  "here.com",
];

const MAP_LINK_TIMEOUT_MS = 25_000;
const MAP_LINK_MAX_REDIRECTS = 6;

function isAllowedMapHost(hostname: string): boolean {
  const h = hostname.toLowerCase().replace(/\.$/, "");
  return MAP_LINK_HOSTS.some((d) => h === d || h.endsWith(`.${d}`));
}

/**
 * Google's normal place page is comparatively slow and often puts a city-wide
 * viewport before the actual pin in its markup. Its lightweight embed response
 * is faster and includes the selected feature's exact coordinate pair.
 */
function googleEmbedLookupUrl(url: URL): URL | null {
  if (!/(^|\.)google\.com(?:\.et)?$/i.test(url.hostname)) return null;
  if (url.pathname.startsWith("/maps/embed") || url.searchParams.get("output") === "embed") {
    return null;
  }

  const placeId = url.searchParams.get("query_place_id");
  let query = url.searchParams.get("q") ?? url.searchParams.get("query");
  if (placeId) query = `place_id:${placeId}`;

  if (!query) {
    const placeMatch = url.pathname.match(/\/maps\/place\/([^/]+)/i);
    if (placeMatch) {
      try {
        query = decodeURIComponent(placeMatch[1].replace(/\+/g, " "));
      } catch {
        query = placeMatch[1].replace(/\+/g, " ");
      }
    }
  }
  if (!query) return null;

  const embed = new URL("https://maps.google.com/maps");
  embed.searchParams.set("q", query);
  const featureId = url.searchParams.get("ftid");
  if (featureId) embed.searchParams.set("ftid", featureId);
  embed.searchParams.set("output", "embed");
  return embed;
}

async function resolveMapLinkCoordinates(
  link: string,
): Promise<{ ok: boolean; lat?: number; lng?: number }> {
  let url: URL;
  try {
    url = new URL(link.trim());
  } catch {
    return { ok: false };
  }
  if (url.protocol !== "https:" && url.protocol !== "http:") return { ok: false };
  if (!isAllowedMapHost(url.hostname)) return { ok: false };

  const direct = parseMapCoords(url.toString());
  if (direct) return { ok: true, ...direct };

  // A single deadline covers every redirect and response-body read.
  const signal = AbortSignal.timeout(MAP_LINK_TIMEOUT_MS);
  let current = googleEmbedLookupUrl(url) ?? url;

  try {
    for (let hop = 0; hop <= MAP_LINK_MAX_REDIRECTS; hop++) {
      if (!isAllowedMapHost(current.hostname)) return { ok: false };

      const res = await fetch(current.toString(), {
        redirect: "manual",
        signal,
        headers: {
          accept: "text/html,application/xhtml+xml",
          "accept-language": "en",
          "user-agent": "Mozilla/5.0 (compatible; KuasMeda/1.0)",
        },
      });

      if (res.status >= 300 && res.status < 400) {
        const location = res.headers.get("location");
        if (!location || hop === MAP_LINK_MAX_REDIRECTS) return { ok: false };

        let next: URL;
        try {
          next = new URL(location, current);
        } catch {
          return { ok: false };
        }
        if (
          (next.protocol !== "https:" && next.protocol !== "http:") ||
          !isAllowedMapHost(next.hostname)
        ) {
          return { ok: false };
        }

        const fromRedirect = parseMapCoords(next.toString());
        if (fromRedirect) return { ok: true, ...fromRedirect };
        current = googleEmbedLookupUrl(next) ?? next;
        continue;
      }

      if (!res.ok) return { ok: false };

      const fromUrl = parseMapCoords(res.url || current.toString());
      if (fromUrl) return { ok: true, ...fromUrl };
      const fromBody = parseMapCoords((await res.text()).slice(0, 1_000_000));
      if (fromBody) return { ok: true, ...fromBody };
      return { ok: false };
    }
  } catch {
    /* timeout or network failure: treated as not found */
  }
  return { ok: false };
}

export async function resolveMapLink(
  link: string,
): Promise<{ ok: boolean; lat?: number; lng?: number }> {
  await requireRole("admin");
  return resolveMapLinkCoordinates(link);
}

const PHOTO_BUCKET = "field-photos";
const MAX_PHOTO_BYTES = 8 * 1024 * 1024;
const MAX_PHOTOS = 8;

export interface FieldPhotoUploadTicket {
  path: string;
  token: string;
}

interface FieldPhotoMetadata {
  name: string;
  size: number;
  type: string;
}

async function ensureFieldPhotoBucket() {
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
  if (bucketError && !/already exists|duplicate/i.test(bucketError.message)) {
    return { error: `Photo storage: ${bucketError.message}` };
  }
  return { admin };
}

function photoExtension(file: FieldPhotoMetadata): string {
  const fromName = (file.name.split(".").pop() ?? "").toLowerCase().replace(/[^a-z0-9]/g, "");
  if (fromName) return fromName.slice(0, 10);
  return (file.type.split("/")[1] ?? "jpg").toLowerCase().replace(/[^a-z0-9]/g, "") || "jpg";
}

function validatePhotoMetadata(files: FieldPhotoMetadata[]): string | null {
  if (!Array.isArray(files)) return "The photo selection is invalid. Choose the photos again.";
  if (files.length > MAX_PHOTOS) return `Choose no more than ${MAX_PHOTOS} photos.`;
  for (const file of files) {
    if (
      !file ||
      typeof file.name !== "string" ||
      typeof file.type !== "string" ||
      typeof file.size !== "number"
    ) {
      return "The photo selection is invalid. Choose the photos again.";
    }
    if (!file.type.startsWith("image/")) return `${file.name} is not an image.`;
    if (!Number.isFinite(file.size) || file.size <= 0) return `${file.name} is empty.`;
    if (file.size > MAX_PHOTO_BYTES) return `${file.name} is over 8MB. Resize it and try again.`;
  }
  return null;
}

/**
 * Mint one-use Supabase upload tokens. The browser sends the photo bytes
 * straight to Storage, so they never count against the host's request body
 * limit.
 */
export async function prepareFieldPhotoUploads(
  files: FieldPhotoMetadata[],
): Promise<{ ok: true; uploads: FieldPhotoUploadTicket[] } | { ok: false; error: string }> {
  const { user } = await requireRole("admin");
  const metadataError = validatePhotoMetadata(files);
  if (metadataError) return { ok: false, error: metadataError };
  if (files.length === 0) return { ok: true, uploads: [] };

  const bucket = await ensureFieldPhotoBucket();
  if ("error" in bucket) {
    return { ok: false, error: bucket.error ?? "Photo storage is not configured." };
  }

  const folder = `${user.id}/${crypto.randomUUID()}`;
  const uploads: FieldPhotoUploadTicket[] = [];
  for (let i = 0; i < files.length; i++) {
    const path = `${folder}/${i + 1}.${photoExtension(files[i])}`;
    const { data, error } = await bucket.admin.storage
      .from(PHOTO_BUCKET)
      .createSignedUploadUrl(path);
    if (error || !data?.token) {
      return { ok: false, error: `Could not prepare photo upload: ${error?.message ?? "No upload token returned."}` };
    }
    uploads.push({ path, token: data.token });
  }
  return { ok: true, uploads };
}

function validatePreparedPhotoPaths(
  value: unknown,
  adminId: string,
): { paths: string[] } | { error: string } {
  let parsed: unknown = value;
  if (typeof value === "string") {
    if (!value.trim()) return { paths: [] };
    try {
      parsed = JSON.parse(value);
    } catch {
      return { error: "The photo upload information is invalid. Choose the photos again." };
    }
  }
  if (!Array.isArray(parsed) || parsed.length > MAX_PHOTOS) {
    return { error: `Choose no more than ${MAX_PHOTOS} photos.` };
  }

  const pathPattern = new RegExp(
    `^${adminId.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}/[0-9a-f-]{36}/[1-8]\\.[a-z0-9]{1,10}$`,
    "i",
  );
  const paths = parsed.filter((path): path is string => typeof path === "string");
  if (paths.length !== parsed.length || new Set(paths).size !== paths.length || paths.some((p) => !pathPattern.test(p))) {
    return { error: "The photo upload information is invalid. Choose the photos again." };
  }
  return { paths };
}

async function removeFieldPhotos(paths: string[]) {
  if (!paths.length) return;
  await createAdminClient()?.storage.from(PHOTO_BUCKET).remove(paths);
}

/** The Storage path behind a field photo's public URL; null for a photo kept anywhere else. */
function bucketPath(url: string | null | undefined) {
  const marker = `/object/public/${PHOTO_BUCKET}/`;
  const at = url ? url.indexOf(marker) : -1;
  return at >= 0 ? decodeURIComponent(url!.slice(at + marker.length)) : null;
}

/** The map pin from a form. No pin at all leaves `pin` out, so an edit keeps the saved one. */
async function readPin(formData: FormData): Promise<{ pin?: { lat: number; lng: number } } | { error: string }> {
  const latRaw = String(formData.get("latitude") ?? "").trim();
  const lngRaw = String(formData.get("longitude") ?? "").trim();
  const mapLink = String(formData.get("map_link") ?? "").trim();
  if (latRaw === "" && lngRaw === "") {
    if (!mapLink) return {};
    // Saved while the browser was still reading the link: read it here, so a
    // pasted pin is never dropped without a word.
    const resolved = await resolveMapLinkCoordinates(mapLink);
    if (!resolved.ok || resolved.lat === undefined || resolved.lng === undefined) {
      return { error: "Could not read that map link. Copy the place's Share link from Google Maps and try again." };
    }
    return { pin: { lat: resolved.lat, lng: resolved.lng } };
  }
  const lat = Number(latRaw);
  const lng = Number(lngRaw);
  if (latRaw === "" || lngRaw === "") return { error: "The map location needs both latitude and longitude." };
  if (!Number.isFinite(lat) || !Number.isFinite(lng)) return { error: "The map location must be two numbers." };
  return { pin: { lat, lng } };
}

const AREA_MISSING = /column .*area.* does not exist|could not find the 'area' column/i;

/** The neighbourhood from the form: empty, or an id from lib/locations that sits in the chosen sub city. */
function readArea(formData: FormData, sub_city: string): { area: string | null } | { error: string } {
  const id = String(formData.get("area") ?? "").trim();
  if (!id) return { area: null };
  const area = areaById(id);
  if (!area) return { error: "That neighbourhood is not on the list. Pick one from the suggestions." };
  const sub = subCityOf(area)?.name;
  if (sub !== sub_city) return { error: `${area.name} is in ${sub}, not ${sub_city}. Change the sub city or the neighbourhood.` };
  return { area: id };
}

const OFFER_MISSING = /column .*(field_sizes|price_per_(player|day|month|year)).* does not exist|could not find the '(field_sizes|price_per_(player|day|month|year))' column/i;
const OFFER_NOTE = "run supabase/migration-field-offer.sql in the Supabase SQL editor to save pitch sizes and the other prices.";

/** The ticked sizes, smallest first; the largest is the field's main size. */
function readSizes(formData: FormData): { field_type: FieldType; field_sizes: FieldType[] } | { error: string } {
  const picked = formData.getAll("field_sizes").map(String);
  const field_sizes = FIELD_TYPES.filter((ty) => picked.includes(ty));
  if (!field_sizes.length) return { error: "Pick at least one pitch size." };
  return { field_type: field_sizes[field_sizes.length - 1], field_sizes };
}

const OPTIONAL_PRICES = [
  ["price_per_player", "price per player"],
  ["price_per_day", "price per day"],
  ["price_per_month", "price per month"],
  ["price_per_year", "price per year"],
] as const;
type OptionalPrices = Record<(typeof OPTIONAL_PRICES)[number][0], number | null>;

/** The prices a field may leave out; an empty box means it does not sell that way. */
function readOptionalPrices(formData: FormData): OptionalPrices | { error: string } {
  const prices = {} as OptionalPrices;
  for (const [key, label] of OPTIONAL_PRICES) {
    const raw = String(formData.get(key) ?? "").trim();
    const value = Number(raw);
    if (raw && (!Number.isFinite(value) || value < 0)) return { error: `Enter a valid ${label}, or leave it empty.` };
    prices[key] = raw ? value : null;
  }
  return prices;
}

/** Remove a partially uploaded batch when a browser-side Storage upload fails. */
export async function discardFieldPhotoUploads(paths: string[]): Promise<ActionState> {
  const { user } = await requireRole("admin");
  const validated = validatePreparedPhotoPaths(paths, user.id);
  if ("error" in validated) return { ok: false, error: validated.error };
  const admin = createAdminClient();
  if (!admin) return { ok: false, error: "Photo storage is not configured." };
  if (validated.paths.length) {
    const { error } = await admin.storage.from(PHOTO_BUCKET).remove(validated.paths);
    if (error) return { ok: false, error: error.message };
  }
  return { ok: true };
}

export async function createFieldAsAdmin(
  _prev: ActionState,
  formData: FormData,
): Promise<ActionState & { id?: string }> {
  const { supabase, adminId } = await adminContext();

  const name = String(formData.get("name") ?? "").trim();
  const location_name = String(formData.get("location_name") ?? "").trim();
  const sub_city = String(formData.get("sub_city") ?? "").trim();
  const description = String(formData.get("description") ?? "").trim();
  const operatorRaw = String(formData.get("operator_id") ?? "");
  const price_per_hour = Number(formData.get("price_per_hour") ?? 0);
  const monthly_fee_per_player = Number(formData.get("monthly_fee_per_player") ?? 0);
  const preparedPaths = validatePreparedPhotoPaths(formData.get("photo_paths"), adminId);
  if ("error" in preparedPaths) return { ok: false, error: preparedPaths.error };
  const photoPaths = preparedPaths.paths;
  const fail = async (error: string): Promise<ActionState> => {
    await removeFieldPhotos(photoPaths);
    return { ok: false, error };
  };

  const photoAdmin = photoPaths.length ? createAdminClient() : null;
  if (photoPaths.length && !photoAdmin) {
    return fail("Photo storage is not configured. Check SUPABASE_SERVICE_ROLE_KEY.");
  }
  const photoUrls = photoPaths.map(
    (path) => photoAdmin!.storage.from(PHOTO_BUCKET).getPublicUrl(path).data.publicUrl,
  );

  if (!name || !location_name) {
    return fail("Field name and location are required.");
  }
  if (!SUB_CITIES.includes(sub_city as (typeof SUB_CITIES)[number])) {
    return fail("Choose a sub-city.");
  }
  const picked = readArea(formData, sub_city);
  if ("error" in picked) return fail(picked.error);
  if (!Number.isFinite(price_per_hour) || price_per_hour < 0) {
    return fail("Enter a valid price per hour.");
  }
  if (!Number.isFinite(monthly_fee_per_player) || monthly_fee_per_player < 0) {
    return fail("Enter a valid monthly fee per player.");
  }
  const sizes = readSizes(formData);
  if ("error" in sizes) return fail(sizes.error);
  const prices = readOptionalPrices(formData);
  if ("error" in prices) return fail(prices.error);

  // One name per sub city, whatever the capitals. ilike reads % and _ as
  // wildcards, so they are escaped.
  const { data: twin } = await supabase
    .from("fields")
    .select("id")
    .eq("sub_city", sub_city)
    .ilike("name", name.replace(/[\\%_]/g, "\\$&"))
    .limit(1);
  if (twin?.length) {
    return fail(`Duplicate field. ${name} is already registered in ${sub_city}.`);
  }

  const located = await readPin(formData);
  if ("error" in located) return fail(located.error);

  const row = {
    operator_id: operatorRaw || null,
    created_by: adminId,
    name,
    description,
    location_name,
    city: "Addis Ababa",
    sub_city,
    ...(picked.area ? { area: picked.area } : {}),
    latitude: located.pin?.lat ?? null,
    longitude: located.pin?.lng ?? null,
    price_per_hour,
    monthly_fee_per_player,
    field_type: sizes.field_type,
    status: "available" as const,
    image_url: photoUrls[0] ?? null,
  };
  const insert = (values: object) => supabase.from("fields").insert(values).select("id").single();
  let { data: created, error } = await insert({ ...row, field_sizes: sizes.field_sizes, ...prices });
  let offerSkipped = false;
  if (error && OFFER_MISSING.test(error.message)) {
    // The live database has not run migration-field-offer.sql yet: register the rest.
    ({ data: created, error } = await insert(row));
    offerSkipped = true;
  }

  if (error || !created) {
    if (error && AREA_MISSING.test(error.message)) {
      return fail(
        "The database doesn't know neighbourhoods yet. Run supabase/migration-field-areas.sql in the Supabase SQL editor, or clear the neighbourhood and register again.",
      );
    }
    if (error && /invalid input value for enum field_type/i.test(error.message)) {
      return fail(
        "The database doesn't know this field size yet. Run supabase/migration-field-types.sql in the Supabase SQL editor, then register again.",
      );
    }
    return fail(error?.message ?? "Could not register the field.");
  }

  // Every photo goes in the gallery; the field page dedupes the cover itself.
  if (photoUrls.length) {
    await supabase.from("field_images").insert(
      photoUrls.map((url, i) => ({ field_id: created.id, url, sort_order: i })),
    );
  }

  revalidateAdmin();
  revalidatePath("/fields");
  return {
    ok: true,
    id: created.id,
    message: offerSkipped ? `${name} registered with its main size and hourly price only: ${OFFER_NOTE}` : `${name} registered.`,
  };
}

/** Edit a field's details (admin only, the operator can't change these). */
export async function updateFieldAsAdmin(
  _prev: ActionState,
  formData: FormData,
): Promise<ActionState> {
  const { supabase, adminId } = await adminContext();

  const id = String(formData.get("field_id") ?? "");
  if (!id) return { ok: false, error: "Missing field." };

  // Photos picked in this edit are already in Storage; every refusal below removes them again.
  const prepared = validatePreparedPhotoPaths(formData.get("photo_paths"), adminId);
  if ("error" in prepared) return { ok: false, error: prepared.error };
  const newPaths = prepared.paths;
  const fail = async (error: string): Promise<ActionState> => {
    await removeFieldPhotos(newPaths);
    return { ok: false, error };
  };

  const name = String(formData.get("name") ?? "").trim();
  const location_name = String(formData.get("location_name") ?? "").trim();
  const sub_city = String(formData.get("sub_city") ?? "").trim();
  const description = String(formData.get("description") ?? "").trim();
  const price_per_hour = Number(formData.get("price_per_hour") ?? 0);
  const monthly_fee_per_player = Number(formData.get("monthly_fee_per_player") ?? 0);

  if (!name || !location_name) {
    return fail("Field name and location are required.");
  }
  if (!SUB_CITIES.includes(sub_city as (typeof SUB_CITIES)[number])) {
    return fail("Choose a sub-city.");
  }
  const picked = readArea(formData, sub_city);
  if ("error" in picked) return fail(picked.error);
  if (!Number.isFinite(price_per_hour) || price_per_hour < 0) {
    return fail("Enter a valid price per hour.");
  }
  if (!Number.isFinite(monthly_fee_per_player) || monthly_fee_per_player < 0) {
    return fail("Enter a valid monthly fee per player.");
  }
  const sizes = readSizes(formData);
  if ("error" in sizes) return fail(sizes.error);
  const prices = readOptionalPrices(formData);
  if ("error" in prices) return fail(prices.error);
  const located = await readPin(formData);
  if ("error" in located) return fail(located.error);

  // photo_order lists the field's photos as they should end up, cover first:
  // a URL it already has, or new:<i> for the i-th photo uploaded in this edit.
  let photos: { urls: string[]; dropped: string[] } | null = null;
  const orderRaw = formData.get("photo_order");
  if (typeof orderRaw === "string") {
    const BAD = "The photo list is out of date. Close the form, open it again and redo the photos.";
    const [{ data: field }, { data: rows }] = await Promise.all([
      supabase.from("fields").select("image_url").eq("id", id).maybeSingle(),
      supabase.from("field_images").select("url").eq("field_id", id),
    ]);
    if (!field) return fail("That field is gone.");
    const saved = new Set([field.image_url as string | null, ...(rows ?? []).map((r) => r.url as string)].filter((u): u is string => !!u));
    let order: unknown;
    try {
      order = JSON.parse(orderRaw);
    } catch {
      return fail(BAD);
    }
    if (!Array.isArray(order) || order.length > MAX_PHOTOS || order.some((e) => typeof e !== "string") || new Set(order).size !== order.length) {
      return fail(BAD);
    }
    const photoAdmin = newPaths.length ? createAdminClient() : null;
    if (newPaths.length && !photoAdmin) return fail("Photo storage is not configured. Check SUPABASE_SERVICE_ROLE_KEY.");
    const urls: string[] = [];
    const used = new Set<number>();
    for (const entry of order as string[]) {
      const fresh = /^new:(\d)$/.exec(entry);
      if (fresh) {
        const i = Number(fresh[1]);
        if (i >= newPaths.length || used.has(i)) return fail(BAD);
        used.add(i);
        urls.push(photoAdmin!.storage.from(PHOTO_BUCKET).getPublicUrl(newPaths[i]).data.publicUrl);
      } else if (saved.has(entry)) {
        urls.push(entry);
      } else {
        return fail(BAD);
      }
    }
    if (used.size !== newPaths.length) return fail(BAD);
    photos = { urls, dropped: [...saved].filter((u) => !urls.includes(u)) };
  }

  const changes = {
    name,
    description,
    location_name,
    sub_city,
    price_per_hour,
    monthly_fee_per_player,
    field_type: sizes.field_type,
    ...(located.pin ? { latitude: located.pin.lat, longitude: located.pin.lng } : {}),
    ...(photos ? { image_url: photos.urls[0] ?? null } : {}),
  };
  const update = (values: object) => supabase.from("fields").update(values).eq("id", id);
  const offer = { field_sizes: sizes.field_sizes, ...prices };
  let { error } = await update({ ...changes, ...offer, area: picked.area });
  let areaSkipped = false;
  let offerSkipped = false;
  // A live database that has not run migration-field-areas.sql or migration-field-offer.sql still saves the rest.
  for (let tries = 0; error && tries < 2; tries++) {
    if (AREA_MISSING.test(error.message) && !areaSkipped) areaSkipped = true;
    else if (OFFER_MISSING.test(error.message) && !offerSkipped) offerSkipped = true;
    else break;
    ({ error } = await update({ ...changes, ...(offerSkipped ? {} : offer), ...(areaSkipped ? {} : { area: picked.area }) }));
  }

  if (error) {
    if (/invalid input value for enum field_type/i.test(error.message)) {
      return fail(
        "The database doesn't know this field size yet. Run supabase/migration-field-types.sql in the Supabase SQL editor, then save again.",
      );
    }
    return fail(error.message);
  }

  if (photos) {
    // The gallery is rewritten in the new order; the cover went in with the update above.
    const { error: cleared } = await supabase.from("field_images").delete().eq("field_id", id);
    const { error: listed } = cleared || !photos.urls.length
      ? { error: cleared }
      : await supabase.from("field_images").insert(photos.urls.map((url, i) => ({ field_id: id, url, sort_order: i })));
    if (listed) return { ok: false, error: `The details saved, but the photo gallery did not: ${listed.message}` };
    await removeFieldPhotos(photos.dropped.map(bucketPath).filter((p): p is string => !!p));
  }

  revalidateAdmin();
  revalidatePath("/fields");
  revalidatePath(`/fields/${id}`);
  return {
    ok: true,
    message: [
      areaSkipped ? "Field updated, without the neighbourhood: run supabase/migration-field-areas.sql in the Supabase SQL editor to save neighbourhoods." : "",
      offerSkipped ? `Field updated with its main size and hourly price only: ${OFFER_NOTE}` : "",
    ].filter(Boolean).join(" ") || "Field updated.",
  };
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

/**
 * Remove a field outright (a duplicate registration, a pitch that no longer
 * exists). Slots, groups, bookings and image rows cascade with it in the
 * database; reports keep their row with field_id set to null.
 */
export async function deleteFieldAsAdmin(fieldId: string): Promise<ActionState> {
  const { supabase } = await adminContext();

  // Collect the photo URLs before the rows cascade away with the field.
  const [{ data: field }, { data: images }] = await Promise.all([
    supabase.from("fields").select("id, image_url").eq("id", fieldId).maybeSingle(),
    supabase.from("field_images").select("url").eq("field_id", fieldId),
  ]);
  if (!field) return { ok: false, error: "That field is already gone." };

  const { error } = await supabase.from("fields").delete().eq("id", fieldId);
  if (error) return { ok: false, error: error.message };

  // Best-effort: drop the photos behind it too (storage needs the service key).
  await removeFieldPhotos(
    [field.image_url as string | null, ...(images ?? []).map((i) => i.url as string)]
      .map(bucketPath)
      .filter((p): p is string => !!p),
  );

  revalidateAdmin();
  revalidatePath("/fields");
  return { ok: true, message: "Field deleted." };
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
      const { data: who } = await supabase.from("profiles").select("role").eq("id", targetId).maybeSingle();
      if (who && who.role !== "admin") {
        await supabase
          .from("profile_private")
          .update({
            account_status: "banned",
            ban_reason: note || "Banned following a dispute review.",
            banned_at: new Date().toISOString(),
            banned_by: adminId,
          })
          .eq("id", targetId);
      }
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

// ===========================================================================
// Groups, from a dispute
// ===========================================================================

/** Takes the reported player out of the group, with the dispute as the reason. */
export async function removeGroupMemberAsAdmin(groupId: string, memberId: string, reason: string): Promise<ActionState> {
  const { supabase } = await adminContext();
  const { error } = await supabase.rpc("remove_member", { gid: groupId, member: memberId, reason });
  if (error) return { ok: false, error: error.message };
  revalidateAdmin();
  return { ok: true };
}

/** Closes a group down: everyone freed, booked matches cancelled. */
export async function deleteGroupAsAdmin(groupId: string, confirmTitle: string): Promise<ActionState> {
  const { supabase } = await adminContext();
  const { error } = await supabase.rpc("delete_group", { gid: groupId, confirm_title: confirmTitle });
  if (error) return { ok: false, error: error.message };
  revalidateAdmin();
  return { ok: true };
}
