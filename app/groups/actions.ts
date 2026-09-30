"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { requireRole } from "@/lib/auth/require-role";
import type { SkillLevel } from "@/types/database";

export type CreateGroupState = { ok: boolean; error?: string; groupId?: string };
export type ApplyState = { ok: boolean; error?: string };

const SKILL_LEVELS: SkillLevel[] = [
  "beginner",
  "intermediate",
  "advanced",
  "mixed",
];

/**
 * Create a group. RLS ("groups: player insert own") requires created_by =
 * auth.uid() and the player role. The creator is also seated as captain.
 */
export async function createGroup(
  _prev: CreateGroupState,
  formData: FormData,
): Promise<CreateGroupState> {
  const supabase = await createClient();
  if (!supabase) return { ok: false, error: "Authentication isn't configured." };

  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { ok: false, error: "You are not signed in." };

  const field_id = String(formData.get("field_id") ?? "");
  const slotRaw = String(formData.get("slot_id") ?? "");
  const slot_id = slotRaw || null;
  const title = String(formData.get("title") ?? "").trim();
  const description = String(formData.get("description") ?? "").trim();
  const skillRaw = String(formData.get("skill_level") ?? "intermediate");
  const skill_level: SkillLevel = SKILL_LEVELS.includes(skillRaw as SkillLevel)
    ? (skillRaw as SkillLevel)
    : "intermediate";
  const max_players = Number(formData.get("max_players") ?? 10);
  const price_per_player = Number(formData.get("price_per_player") ?? 0);

  if (!field_id) return { ok: false, error: "Please choose a field." };
  if (!title) return { ok: false, error: "Group title is required." };
  if (!Number.isFinite(max_players) || max_players < 2) {
    return { ok: false, error: "Max players must be at least 2." };
  }

  const { data: group, error } = await supabase
    .from("groups")
    .insert({
      field_id,
      slot_id,
      created_by: user.id,
      title,
      description,
      skill_level,
      max_players,
      current_players: 1,
      price_per_player: Number.isFinite(price_per_player) ? price_per_player : 0,
      status: "open",
    })
    .select("id")
    .single();

  if (error || !group) {
    return { ok: false, error: error?.message ?? "Could not create the group." };
  }

  // Seat the creator as captain. Best-effort: the group already exists.
  await supabase.from("group_members").insert({
    group_id: group.id as string,
    player_id: user.id,
    role_in_group: "captain",
  });

  revalidatePath("/groups");
  return { ok: true, groupId: group.id as string };
}

/**
 * Apply to join a group. RLS ("apps: player insert own") requires player_id =
 * auth.uid() and the player role. The unique (group_id, player_id) constraint
 * stops duplicate applications.
 */
export async function applyToGroup(
  _prev: ApplyState,
  formData: FormData,
): Promise<ApplyState> {
  const supabase = await createClient();
  if (!supabase) return { ok: false, error: "Authentication isn't configured." };

  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { ok: false, error: "You are not signed in." };

  const group_id = String(formData.get("group_id") ?? "");
  const message = String(formData.get("message") ?? "").trim();
  if (!group_id) return { ok: false, error: "Missing group." };

  const { error } = await supabase.from("group_applications").insert({
    group_id,
    player_id: user.id,
    message,
    status: "pending",
  });

  if (error) {
    // 23505 = unique_violation → already applied.
    if (error.code === "23505") {
      return { ok: false, error: "You've already applied to this group." };
    }
    return { ok: false, error: error.message };
  }

  revalidatePath(`/groups/${group_id}`);
  revalidatePath("/applications");
  return { ok: true };
}

/**
 * Organizer accepts or rejects an application. On accept, the player is seated
 * as a member and the group's player count is refreshed. RLS restricts every
 * write here to the group's creator.
 */
export async function respondToApplication(
  applicationId: string,
  decision: "accepted" | "rejected",
): Promise<void> {
  const supabase = await createClient();
  if (!supabase) return;

  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return;

  const { data: application } = await supabase
    .from("group_applications")
    .select("group_id, player_id")
    .eq("id", applicationId)
    .maybeSingle();
  if (!application) return;

  const groupId = application.group_id as string;

  // The database refuses to accept anyone for a match already played.
  const { error } = await supabase
    .from("group_applications")
    .update({ status: decision })
    .eq("id", applicationId);
  if (error) {
    revalidatePath(`/groups/${groupId}`);
    return;
  }

  if (decision === "accepted") {
    // Seat the player (RLS: "members: creator adds to own group").
    await supabase.from("group_members").insert({
      group_id: groupId,
      player_id: application.player_id as string,
      role_in_group: "player",
    });

    // Refresh the group's current player count from the ACTIVE member rows, 
    // players who were removed don't count towards the squad size.
    const { count } = await supabase
      .from("group_members")
      .select("id", { count: "exact", head: true })
      .eq("group_id", groupId)
      .eq("status", "active");

    if (typeof count === "number") {
      await supabase
        .from("groups")
        .update({ current_players: count })
        .eq("id", groupId);
    }
  }

  revalidatePath(`/groups/${groupId}`);
}

/** A player withdraws (deletes) their own application. */
export async function withdrawApplication(applicationId: string): Promise<void> {
  const supabase = await createClient();
  if (!supabase) return;

  await supabase.from("group_applications").delete().eq("id", applicationId);
  revalidatePath("/applications");
}

// ===========================================================================
// Squad management (the captain's side)
// ===========================================================================

export type SquadState = { ok: boolean; error?: string; message?: string };

/**
 * The captain removes a player from their own squad.
 *
 * This is the group's own remedy, separate from the operator removing someone
 * for unpaid dues. It's used when a player punched someone, insulted the squad,
 * or simply doesn't fit. The row is kept with status='removed' and a reason so
 * the player (and, if it escalates, an admin) can see what was said.
 */
export async function removeMemberAsCaptain(
  _prev: SquadState,
  formData: FormData,
): Promise<SquadState> {
  const { user } = await requireRole("player");
  const supabase = await createClient();
  if (!supabase) return { ok: false, error: "Authentication isn't configured." };

  const groupId = String(formData.get("group_id") ?? "");
  const playerId = String(formData.get("player_id") ?? "");
  const reason = String(formData.get("reason") ?? "").trim();

  if (!groupId || !playerId) return { ok: false, error: "Missing group or player." };
  if (!reason) {
    return { ok: false, error: "Give a reason: the player sees it." };
  }

  const { data: group } = await supabase
    .from("groups")
    .select("created_by")
    .eq("id", groupId)
    .maybeSingle();

  if (!group) return { ok: false, error: "That group no longer exists." };
  if (group.created_by !== user.id) {
    return { ok: false, error: "Only the group's captain can remove a player." };
  }
  if (playerId === user.id) {
    return { ok: false, error: "You can't remove yourself: cancel the group instead." };
  }

  const { error } = await supabase
    .from("group_members")
    .update({
      status: "removed",
      removed_at: new Date().toISOString(),
      removed_by: user.id,
      removal_reason: reason,
    })
    .eq("group_id", groupId)
    .eq("player_id", playerId);

  if (error) return { ok: false, error: error.message };

  const { count } = await supabase
    .from("group_members")
    .select("id", { count: "exact", head: true })
    .eq("group_id", groupId)
    .eq("status", "active");

  if (typeof count === "number") {
    await supabase.from("groups").update({ current_players: count }).eq("id", groupId);
  }

  revalidatePath(`/groups/${groupId}`);
  return { ok: true, message: "Player removed from the squad." };
}

/**
 * A player reviews a team-mate they actually played with.
 *
 * The four scores roll up into that player's profile rating (see the
 * ratings_rollup trigger), so a reputation follows someone into their next
 * application, which is exactly what an organizer wants to see before
 * accepting a stranger.
 */
export async function ratePlayer(
  _prev: SquadState,
  formData: FormData,
): Promise<SquadState> {
  const { user } = await requireRole("player");
  const supabase = await createClient();
  if (!supabase) return { ok: false, error: "Authentication isn't configured." };

  const groupId = String(formData.get("group_id") ?? "");
  const ratedPlayerId = String(formData.get("rated_player_id") ?? "");
  const comment = String(formData.get("comment") ?? "").trim();

  if (!groupId || !ratedPlayerId) {
    return { ok: false, error: "Missing group or player." };
  }
  if (ratedPlayerId === user.id) {
    return { ok: false, error: "You can't rate yourself." };
  }

  const scores = {
    attendance_score: Number(formData.get("attendance_score") ?? 0),
    behavior_score: Number(formData.get("behavior_score") ?? 0),
    teamwork_score: Number(formData.get("teamwork_score") ?? 0),
    payment_score: Number(formData.get("payment_score") ?? 0),
  };

  for (const [key, value] of Object.entries(scores)) {
    if (!Number.isInteger(value) || value < 1 || value > 5) {
      return {
        ok: false,
        error: `Give a score from 1 to 5 for ${key.replace("_score", "")}.`,
      };
    }
  }

  const { error } = await supabase.from("ratings").upsert(
    { group_id: groupId, rated_player_id: ratedPlayerId, rated_by: user.id, ...scores, comment },
    { onConflict: "group_id,rated_player_id,rated_by" },
  );

  if (error) return { ok: false, error: error.message };

  revalidatePath(`/groups/${groupId}`);
  return { ok: true, message: "Review saved." };
}

/** A player reports another player to an admin. */
export async function reportPlayer(
  _prev: SquadState,
  formData: FormData,
): Promise<SquadState> {
  const { user } = await requireRole("player");
  const supabase = await createClient();
  if (!supabase) return { ok: false, error: "Authentication isn't configured." };

  const groupId = String(formData.get("group_id") ?? "");
  const playerId = String(formData.get("reported_player_id") ?? "");
  const reason = String(formData.get("reason") ?? "").trim();
  const description = String(formData.get("description") ?? "").trim();

  if (!playerId) return { ok: false, error: "Missing player." };
  if (!reason) return { ok: false, error: "Tell the admin what happened." };
  if (playerId === user.id) return { ok: false, error: "You can't report yourself." };

  const { error } = await supabase.from("reports").insert({
    target_type: "player",
    reported_player_id: playerId,
    reported_by: user.id,
    group_id: groupId || null,
    reason,
    description,
    status: "pending",
  });

  if (error) return { ok: false, error: error.message };

  revalidatePath(`/groups/${groupId}`);
  return { ok: true, message: "Sent to the admins. They'll review it and decide." };
}
