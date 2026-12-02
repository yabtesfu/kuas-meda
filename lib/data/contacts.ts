import type { SupabaseClient } from "@supabase/supabase-js";

/** The phone numbers the caller may read, by profile id. */
export async function getPhones(
  supabase: SupabaseClient,
  ids: string[],
): Promise<Record<string, string>> {
  const unique = [...new Set(ids)].filter(Boolean);
  if (unique.length === 0) return {};
  const { data, error } = await supabase
    .from("profile_contacts")
    .select("id, phone_number")
    .in("id", unique);
  if (error || !data) return {};
  return Object.fromEntries(
    (data as { id: string; phone_number: string }[])
      .filter((r) => r.phone_number)
      .map((r) => [r.id, r.phone_number]),
  );
}

/** Fills `phone_number` on each profile the caller may read it for. */
export async function attachPhones<T extends { id: string; phone_number?: string | null }>(
  supabase: SupabaseClient,
  profiles: T[],
): Promise<T[]> {
  const phones = await getPhones(supabase, profiles.map((p) => p.id));
  return profiles.map((p) => ({ ...p, phone_number: phones[p.id] ?? null }));
}

/** Saves a person's own number (or any number, for an admin or the service role). */
export async function savePhone(
  supabase: SupabaseClient,
  id: string,
  phone: string | null,
): Promise<boolean> {
  const { error } = await supabase
    .from("profile_contacts")
    .upsert(
      { id, phone_number: phone?.trim() ?? "", updated_at: new Date().toISOString() },
      { onConflict: "id" },
    );
  return !error;
}
