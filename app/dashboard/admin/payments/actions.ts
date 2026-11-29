"use server";

import { revalidatePath } from "next/cache";
import { requireRole } from "@/lib/auth/require-role";
import { createClient } from "@/lib/supabase/server";

export type ReviewState = { ok: boolean; error?: string; done?: "paid" | "refund_due" | "rejected" };

const ERRORS: Record<string, string> = {
  "amount required": "Enter the amount the bank's page shows.",
  "reason required": "Say why the receipt is refused.",
  "receipt not under review": "Someone already decided this receipt.",
  "not allowed": "Only an admin can decide receipts.",
};

/**
 * Approves a receipt with the amount read on the bank's own page, or refuses
 * it with a reason. review_transfer_receipt checks the admin role itself.
 */
export async function reviewReceipt(_prev: ReviewState, formData: FormData): Promise<ReviewState> {
  await requireRole("admin");
  const supabase = await createClient();
  if (!supabase) return { ok: false, error: "Supabase is not configured." };

  const approve = formData.get("decision") === "approve";
  const birr = Number(String(formData.get("amount") ?? "").replace(/,/g, ""));
  const { data, error } = await supabase.rpc("review_transfer_receipt", {
    p_receipt: String(formData.get("receipt_id") ?? ""),
    p_approve: approve,
    p_amount_santim: approve && Number.isFinite(birr) && birr > 0 ? Math.round(birr * 100) : null,
    p_note: String(formData.get("note") ?? "").trim(),
  });
  if (error) {
    const known = Object.entries(ERRORS).find(([key]) => error.message.includes(key));
    if (!known) console.error("payments: receipt review failed", error.message);
    return { ok: false, error: known?.[1] ?? "The decision could not be saved. Try again." };
  }
  revalidatePath("/dashboard/admin/payments");
  return { ok: true, done: data as ReviewState["done"] };
}
