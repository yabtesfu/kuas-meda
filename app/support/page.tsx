import type { Metadata } from "next";
import { SupportPageContent } from "@/components/support-page-content";

export const metadata: Metadata = {
  title: "Support",
  description:
    "Get help with Kuas Meda bookings, groups, payments, accounts, and field listings.",
};

export default function SupportPage() {
  return <SupportPageContent />;
}
