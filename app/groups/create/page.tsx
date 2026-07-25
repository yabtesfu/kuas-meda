import { requireRole } from "@/lib/auth/require-role";
import { getActiveFieldsWithAvailableSlots } from "@/lib/data/fields";
import { CreateGroupForm } from "./create-group-form";

/**
 * Create a group. Players only (RLS + server gate). Loads active fields with
 * their available slots for the picker.
 */
export default async function CreateGroupPage() {
  await requireRole("player");
  const fields = await getActiveFieldsWithAvailableSlots();
  return <CreateGroupForm fields={fields} />;
}
