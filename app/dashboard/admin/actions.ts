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
  const { supabase } = await adminContext();

  const userId = String(formData.get("user_id") ?? "");
  const subCity = String(formData.get("operator_sub_city") ?? "").trim();
  if (!userId) return { ok: false, error: "Missing user." };
  if (!SUB_CITIES.includes(subCity as (typeof SUB_CITIES)[number])) {
    return { ok: false, error: "Choose the sub-city this operator covers." };
  }

  const { error } = await supabase
    .from("profiles")
    .update({
      role: "field_operator",
      operator_status: "pending",
      operator_sub_city: subCity,
    })
    .eq("id", userId);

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
  const { supabase } = await adminContext();

  await supabase.from("fields").update({ operator_id: null }).eq("operator_id", operatorId);
  await supabase
    .from("profiles")
    .update({ role: "player", operator_status: "none", operator_sub_city: null })
    .eq("id", operatorId);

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
  if (!reason) return { ok: false, error: "Give a reason — the user sees it." };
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
    .eq("id", userId);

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

// ===========================================================================
// Fields
// ===========================================================================

/** Register a field. Only an admin can — operators never create their own. */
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
  const image_url = String(formData.get("image_url") ?? "").trim();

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

  const { error } = await supabase.from("fields").insert({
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
    image_url: image_url || null,
  });

  if (error) return { ok: false, error: error.message };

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
