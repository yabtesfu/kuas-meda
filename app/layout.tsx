import type { Metadata } from "next";
import { Inter } from "next/font/google";
import "./globals.css";
import { SiteHeader } from "@/components/site-header";
import { SiteFooter } from "@/components/site-footer";

const inter = Inter({ subsets: ["latin"], variable: "--font-sans" });

export const metadata: Metadata = {
  title: {
    default: "Kuas Meda — Book fields & find your football game in Addis Ababa",
    template: "%s · Kuas Meda",
  },
  description:
    "Kuas Meda helps players in Addis Ababa find nearby football fields, see available time slots, join open groups, and lets field operators manage bookings fairly.",
  keywords: [
    "football",
    "Addis Ababa",
    "field booking",
    "soccer",
    "Ethiopia",
    "5v5",
    "matchmaking",
  ],
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en" className={inter.variable}>
      <body className="flex min-h-screen flex-col">
        <SiteHeader />
        <div className="flex-1">{children}</div>
        <SiteFooter />
      </body>
    </html>
  );
}
