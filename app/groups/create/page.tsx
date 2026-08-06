import { requireRole } from "@/lib/auth/require-role";
import { getBookableFieldsWithAvailableSlots } from "@/lib/data/fields";
import { CreateGroupForm } from "./create-group-form";

/**
 * Create a group. Players only (RLS + server gate). Only offers pitches that
 * are actually bookable — a field its operator has marked out of service or
 * under construction can't host a new group.
 */
export default async function CreateGroupPage() {
  await requireRole("player");
  const fields = await getBookableFieldsWithAvailableSlots();
  return <CreateGroupForm fields={fields} />;
}
