"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { requireRole } from "@/lib/auth/require-role";
import { POSITIONS, type Position, type SkillLevel } from "@/types/database";

/** `bookError` is set when the group was made but its first match could not be booked. */
export type CreateGroupState = { ok: boolean; error?: string; groupId?: string; bookError?: string };
export type ApplyState = { ok: boolean; error?: string };

const SKILL_LEVELS: SkillLevel[] = [
  "beginner",
  "intermediate",
  "advanced",
  "mixed",
];

/**
 * Create a group. RLS ("groups: player insert own") requires created_by =
 * auth.uid() and the player role. The creator is seated as the owner; the
 * first match is booked afterwards with bookMatch.
 */
/**
 * The need_<position> fields of the group forms as { goalkeeper: 1, ... },
 * whole counts from 1 to 20 only; null when the form had none of them.
 */
function readPositionsNeeded(formData: FormData): Partial<Record<Position, number>> | null {
  if (!POSITIONS.some((p) => formData.has(`need_${p}`))) return null;
  const out: Partial<Record<Position, number>> = {};
  for (const p of POSITIONS) {
    const n = Math.round(Number(formData.get(`need_${p}`) ?? 0));
    if (Number.isFinite(n) && n > 0) out[p] = Math.min(n, 20);
  }
  return out;
}

const POSITIONS_MIGRATION =
  "Positions needed aren't set up on this server yet: supabase/migration-football-preferences.sql has to run in the Supabase SQL editor.";
const missingColumn = (code?: string) => code === "42703" || code === "PGRST204";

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
  const slot_id = String(formData.get("slot_id") ?? "");
  const title = String(formData.get("title") ?? "").trim();
  const description = String(formData.get("description") ?? "").trim();
  const skillRaw = String(formData.get("skill_level") ?? "intermediate");
  const skill_level: SkillLevel = SKILL_LEVELS.includes(skillRaw as SkillLevel)
    ? (skillRaw as SkillLevel)
    : "intermediate";
  const max_players = Number(formData.get("max_players") ?? 10);
  const price_per_player = Number(formData.get("price_per_player") ?? 0);
  const positions_needed = readPositionsNeeded(formData);

  if (!field_id) return { ok: false, error: "Please choose a field." };
  // One group at a time: say so before creating anything.
  const { count: inGroup } = await supabase
    .from("group_members")
    .select("id", { count: "exact", head: true })
    .eq("player_id", user.id)
    .eq("status", "active");
  if (inGroup) return { ok: false, error: "already in a group" };
  if (!title) return { ok: false, error: "Group title is required." };
  if (!Number.isFinite(max_players) || max_players < 2) {
    return { ok: false, error: "Max players must be at least 2." };
  }

  const { data: group, error } = await supabase
    .from("groups")
    .insert({
      field_id,
      created_by: user.id,
      title,
      description,
      skill_level,
      max_players,
      current_players: 1,
      price_per_player: Number.isFinite(price_per_player) ? price_per_player : 0,
      status: "recruiting",
      // Only sent when set, so groups still open before the migration runs.
      ...(positions_needed && Object.keys(positions_needed).length > 0 ? { positions_needed } : {}),
    })
    .select("id")
    .single();

  if (error || !group) {
    if (missingColumn(error?.code)) return { ok: false, error: POSITIONS_MIGRATION };
    return { ok: false, error: error?.message ?? "Could not create the group." };
  }

  const seat = await supabase.from("group_members").insert({
    group_id: group.id as string,
    player_id: user.id,
    role_in_group: "captain",
  });
  if (seat.error) return { ok: false, error: seat.error.message };

  let bookError: string | undefined;
  if (slot_id) {
    const booked = await supabase.rpc("book_group_match", { gid: group.id, slot: slot_id });
    bookError = booked.error?.message;
  }

  revalidatePath("/groups");
  return { ok: true, groupId: group.id as string, bookError };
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
  revalidatePath("/dashboard/player/matches");
  revalidatePath("/network");
  return { ok: true };
}

export type GroupActionState = { ok: boolean; error?: string };
export type SquadState = { ok: boolean; error?: string; message?: string };

/**
 * The membership, invite, match and chat actions. Each calls the database
 * function of the same name, which checks the caller's role in the group
 * itself; the raw refusal comes back in `error` for groupErrorCopy() to word.
 */
async function call(fn: string, args: Record<string, unknown>, groupId?: string): Promise<GroupActionState & { data?: unknown }> {
  await requireRole("player");
  const supabase = await createClient();
  if (!supabase) return { ok: false, error: "Authentication isn't configured." };
  const { data, error } = await supabase.rpc(fn, args);
  if (error) return { ok: false, error: error.message };
  if (groupId) revalidatePath(`/groups/${groupId}`);
  revalidatePath("/groups");
  return { ok: true, data };
}

export async function respondToApplication(groupId: string, applicationId: string, accept: boolean) {
  const res = await call("respond_to_application", { application: applicationId, accept }, groupId);
  revalidatePath("/dashboard/player/matches");
  revalidatePath("/network");
  return { ok: res.ok, error: res.error };
}

/** A player takes back their own pending application. */
export async function withdrawApplication(applicationId: string): Promise<void> {
  const supabase = await createClient();
  if (!supabase) return;

  await supabase.from("group_applications").delete().eq("id", applicationId);
  revalidatePath("/dashboard/player/matches");
  revalidatePath("/network");
}

export async function inviteToGroup(groupId: string, playerId: string) {
  const res = await call("invite_to_group", { gid: groupId, player: playerId }, groupId);
  return { ok: res.ok, error: res.error };
}

export async function respondToInvite(groupId: string, inviteId: string, accept: boolean) {
  const res = await call("respond_to_invite", { invite: inviteId, accept }, groupId);
  return { ok: res.ok, error: res.error };
}

export async function cancelInvite(groupId: string, inviteId: string) {
  const res = await call("cancel_invite", { invite: inviteId }, groupId);
  return { ok: res.ok, error: res.error };
}

export async function leaveGroup(groupId: string) {
  const res = await call("leave_group", { gid: groupId }, groupId);
  return { ok: res.ok, error: res.error };
}

export async function removeMember(groupId: string, memberId: string, reason: string) {
  const res = await call("remove_member", { gid: groupId, member: memberId, reason }, groupId);
  return { ok: res.ok, error: res.error };
}

export async function setMemberRole(groupId: string, memberId: string, role: "admin" | "player") {
  const res = await call("set_member_role", { gid: groupId, member: memberId, role }, groupId);
  return { ok: res.ok, error: res.error };
}

export async function transferOwnership(groupId: string, memberId: string) {
  const res = await call("transfer_group_ownership", { gid: groupId, member: memberId }, groupId);
  return { ok: res.ok, error: res.error };
}

export async function deleteGroup(groupId: string, confirmTitle: string) {
  const res = await call("delete_group", { gid: groupId, confirm_title: confirmTitle }, groupId);
  return { ok: res.ok, error: res.error };
}

export async function bookMatch(groupId: string, slotId: string) {
  const res = await call("book_group_match", { gid: groupId, slot: slotId }, groupId);
  revalidatePath("/dashboard/player/matches");
  return { ok: res.ok, error: res.error, matchId: (res.data as string | undefined) ?? undefined };
}

export async function cancelMatch(groupId: string, matchId: string) {
  const res = await call("cancel_group_match", { match: matchId }, groupId);
  revalidatePath("/dashboard/player/matches");
  return { ok: res.ok, error: res.error };
}

export async function respondToMatch(groupId: string, matchId: string, response: "in" | "out") {
  const res = await call("respond_to_match", { match: matchId, response }, groupId);
  return { ok: res.ok, error: res.error };
}

export async function remindCallup(groupId: string, matchId: string) {
  const res = await call("remind_callup", { match: matchId }, groupId);
  return { ok: res.ok, error: res.error, reminded: (res.data as number | undefined) ?? 0 };
}

export async function pinMessage(groupId: string, messageId: string) {
  const res = await call("pin_group_message", { gid: groupId, message: messageId }, groupId);
  return { ok: res.ok, error: res.error };
}

export async function unpinMessage(groupId: string) {
  const res = await call("unpin_group_message", { gid: groupId }, groupId);
  return { ok: res.ok, error: res.error };
}

/** The owner edits the group: name, about, skill, size, and whether it recruits. */
export async function updateGroup(groupId: string, formData: FormData): Promise<GroupActionState> {
  await requireRole("player");
  const supabase = await createClient();
  if (!supabase) return { ok: false, error: "Authentication isn't configured." };

  const title = String(formData.get("title") ?? "").trim();
  const description = String(formData.get("description") ?? "").trim();
  const skillRaw = String(formData.get("skill_level") ?? "");
  const max_players = Number(formData.get("max_players") ?? 0);
  const recruiting = formData.get("recruiting") === "on";
  const positions_needed = readPositionsNeeded(formData);
  if (!title) return { ok: false, error: "Group title is required." };
  if (!Number.isInteger(max_players) || max_players < 2) return { ok: false, error: "Max players must be at least 2." };

  const { data: group } = await supabase.from("groups").select("current_players").eq("id", groupId).maybeSingle();
  if (group && max_players < (group.current_players as number)) {
    return { ok: false, error: "Max players can't be below the players already in the group." };
  }

  const { error } = await supabase
    .from("groups")
    .update({
      title,
      description,
      ...(SKILL_LEVELS.includes(skillRaw as SkillLevel) ? { skill_level: skillRaw } : {}),
      max_players,
      status: recruiting ? "recruiting" : "closed",
      ...(positions_needed ? { positions_needed } : {}),
    })
    .eq("id", groupId);
  if (error) return { ok: false, error: missingColumn(error.code) ? POSITIONS_MIGRATION : error.message };
  revalidatePath(`/groups/${groupId}`);
  revalidatePath("/groups");
  return { ok: true };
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
  const matchId = String(formData.get("match_id") ?? "");
  const ratedPlayerId = String(formData.get("rated_player_id") ?? "");
  const comment = String(formData.get("comment") ?? "").trim();

  if (!groupId || !matchId || !ratedPlayerId) {
    return { ok: false, error: "Missing match or player." };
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

  // The database accepts a review only between two players who were In for
  // this played match, once each.
  const { error } = await supabase.from("ratings").upsert(
    { group_id: groupId, match_id: matchId, rated_player_id: ratedPlayerId, rated_by: user.id, ...scores, comment },
    { onConflict: "match_id,rated_player_id,rated_by" },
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
