import type { Metadata } from "next";
import { SupportTemplate } from "@/components/support-template";

export const metadata: Metadata = {
  title: "Support",
  description:
    "Get help with Kuas Meda bookings, groups, payments, accounts, and field listings.",
};

export default function SupportPage() {
  return <SupportTemplate />;
}
