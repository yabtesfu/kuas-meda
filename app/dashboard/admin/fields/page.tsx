import { requireRole } from "@/lib/auth/require-role";
import { getAllFieldsForAdmin } from "@/lib/data/admin";
import AdminFieldsClient from "./fields-client";

export const metadata = { title: "Fields" };

/**
 * Admin → Fields. Register a pitch, assign it to an operator, and see at a
 * glance which fields are available or down, grouped by operator and sub-city.
 */
export default async function AdminFieldsPage() {
  await requireRole("admin");
  const { fields, operators } = await getAllFieldsForAdmin();
  return <AdminFieldsClient fields={fields} operators={operators} />;
}
