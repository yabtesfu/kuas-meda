"use server";

import { createClient } from "@/lib/supabase/server";

export interface SupportRequestInput {
  reference: string;
  topic: string;
  fullName: string;
  email: string;
  phone: string;
  role: string;
  message: string;
}

/**
 * File a support request.
 *
 * Open to signed-out visitors on purpose — someone locked out of their account
 * is exactly who needs support — so the insert policy is `with check (true)`
 * and only admins can read the table back. When the sender happens to be
 * signed in we stamp their id, which saves the admin guessing who they are.
 *
 * The row is what makes the admin console's notification bell ring; before
 * this existed the form only wrote to localStorage and nobody ever saw it.
 */
export async function submitSupportRequest(
  input: SupportRequestInput,
): Promise<{ ok: boolean; error?: string }> {
  const supabase = await createClient();
  if (!supabase) {
    return { ok: false, error: "Support is not available right now." };
  }

  const message = input.message.trim();
  const fullName = input.fullName.trim();
  const email = input.email.trim();
  if (!fullName || !email || !message) {
    return { ok: false, error: "Please fill in your name, email and message." };
  }

  const {
    data: { user },
  } = await supabase.auth.getUser();

  const { error } = await supabase.from("support_requests").insert({
    reference: input.reference,
    topic: input.topic,
    full_name: fullName.slice(0, 120),
    email: email.slice(0, 200),
    phone: input.phone.trim().slice(0, 40),
    reporter_role: input.role.slice(0, 40),
    message: message.slice(0, 4000),
    user_id: user?.id ?? null,
  });

  if (error) return { ok: false, error: error.message };
  return { ok: true };
}
