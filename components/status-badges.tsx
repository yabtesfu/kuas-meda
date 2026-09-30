"use client";

import { Badge } from "@/components/ui/badge";
import { useT } from "@/lib/i18n";
import { fieldStatusMeta } from "@/lib/auth/roles";
import type {
  AccountStatus,
  ApplicationStatus,
  DuesStatus,
  FieldStatus,
  OperatorStatus,
  ReportStatus,
  UserRole,
} from "@/types/database";

/** One place for every status pill, so the same state reads the same everywhere. */

export function FieldStatusBadge({ status }: { status: FieldStatus }) {
  const t = useT();
  const meta = fieldStatusMeta(status);
  return <Badge variant={meta.tone}>{t(meta.label, meta.labelAm)}</Badge>;
}

export function RoleBadge({ role }: { role: UserRole }) {
  const t = useT();
  if (role === "admin") return <Badge variant="navy">{t("Admin", "አስተዳዳሪ")}</Badge>;
  if (role === "field_operator") {
    return <Badge variant="outline">{t("Field operator", "የሜዳ አንቀሳቃሽ")}</Badge>;
  }
  return <Badge variant="muted">{t("Player", "ተጫዋች")}</Badge>;
}

export function AccountStatusBadge({ status }: { status: AccountStatus }) {
  const t = useT();
  return status === "banned" ? (
    <Badge variant="danger">{t("Banned", "ታግዷል")}</Badge>
  ) : (
    <Badge variant="success">{t("Active", "ንቁ")}</Badge>
  );
}

export function OperatorStatusBadge({ status }: { status: OperatorStatus }) {
  const t = useT();
  switch (status) {
    case "approved":
      return <Badge variant="success">{t("Approved", "ጸድቋል")}</Badge>;
    case "pending":
      return <Badge variant="warning">{t("Pending approval", "ማጽደቅ በመጠበቅ ላይ")}</Badge>;
    case "rejected":
      return <Badge variant="danger">{t("Rejected", "ተቀባይነት አላገኘም")}</Badge>;
    case "suspended":
      return <Badge variant="danger">{t("Suspended", "ታግዷል")}</Badge>;
    default:
      return <Badge variant="muted">{t("Not an operator", "አንቀሳቃሽ አይደለም")}</Badge>;
  }
}

export function DuesStatusBadge({ status }: { status: DuesStatus }) {
  const t = useT();
  switch (status) {
    case "paid":
      return <Badge variant="success">{t("Paid", "ተከፍሏል")}</Badge>;
    case "waived":
      return <Badge variant="muted">{t("Waived", "ተሰርዟል")}</Badge>;
    default:
      return <Badge variant="danger">{t("Unpaid", "አልተከፈለም")}</Badge>;
  }
}

export function ReportStatusBadge({ status }: { status: ReportStatus }) {
  const t = useT();
  switch (status) {
    case "resolved":
      return <Badge variant="success">{t("Resolved", "ተፈትቷል")}</Badge>;
    case "reviewed":
      return <Badge variant="navy">{t("Reviewed", "ተገምግሟል")}</Badge>;
    case "dismissed":
      return <Badge variant="muted">{t("Dismissed", "ውድቅ ተደርጓል")}</Badge>;
    default:
      return <Badge variant="warning">{t("Open", "ክፍት")}</Badge>;
  }
}

/** `embedded` draws the console's .pk-badge instead of the marketing pill. */
export function ApplicationStatusBadge({
  status,
  embedded = false,
}: {
  status: ApplicationStatus;
  embedded?: boolean;
}) {
  const t = useT();
  const meta =
    status === "accepted"
      ? { tone: "success" as const, label: t("Accepted", "ተቀባይነት አግኝቷል") }
      : status === "rejected"
        ? { tone: "danger" as const, label: t("Rejected", "ተቀባይነት አላገኘም") }
        : status === "expired"
          ? { tone: "muted" as const, label: t("Expired", "ጊዜው አልፎበታል") }
          : { tone: "warning" as const, label: t("Pending", "በመጠባበቅ ላይ") };
  if (embedded) {
    return <span className={`pk-badge pk-badge--${meta.tone}`}>{meta.label}</span>;
  }
  return <Badge variant={meta.tone}>{meta.label}</Badge>;
}
