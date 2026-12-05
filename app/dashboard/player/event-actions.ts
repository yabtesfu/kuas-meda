"use server";

import { revalidatePath } from "next/cache";
import { requireRole } from "@/lib/auth/require-role";
import { createClient } from "@/lib/supabase/server";

const TIME = /^([01]\d|2[0-3]):[0-5]\d$/;
const DAY = /^\d{4}-\d{2}-\d{2}$/;

/** Adds one of the player's own events to their schedule. RLS keeps it theirs. */
export async function addPlayerEvent(input: { title: string; date: string; start: string; end: string; note?: string }): Promise<{ ok: boolean; error?: string }> {
  await requireRole("player");
  const title = input.title.trim();
  const note = (input.note ?? "").trim();
  if (!title || title.length > 80) return { ok: false, error: "Give the event a name of up to 80 characters." };
  if (note.length > 280) return { ok: false, error: "Keep the note under 280 characters." };
  if (!DAY.test(input.date) || !TIME.test(input.start) || !TIME.test(input.end)) return { ok: false, error: "Pick a day, a start and an end." };
  if (input.end !== "00:00" && input.end <= input.start) return { ok: false, error: "The event has to end after it starts." };
  const supabase = await createClient();
  if (!supabase) return { ok: false, error: "Events need the database." };
  const { error } = await supabase.from("player_events").insert({ title, note, date: input.date, start_time: input.start, end_time: input.end });
  if (error) {
    if (error.code === "PGRST205" || error.code === "42P01") return { ok: false, error: "Your schedule needs a database update first." };
    return { ok: false, error: "Could not save the event." };
  }
  revalidatePath("/fields");
  return { ok: true };
}

export async function deletePlayerEvent(id: string): Promise<{ ok: boolean; error?: string }> {
  await requireRole("player");
  const supabase = await createClient();
  if (!supabase) return { ok: false, error: "Events need the database." };
  const { error } = await supabase.from("player_events").delete().eq("id", id);
  if (error) return { ok: false, error: "Could not remove the event." };
  revalidatePath("/fields");
  return { ok: true };
}
