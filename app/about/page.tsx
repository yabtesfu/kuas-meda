import type { Metadata } from "next";
import { AboutContent } from "@/components/about-content";

export const metadata: Metadata = {
  title: "About",
  description:
    "How Kuas Meda helps players, organizers, and field operators in Addis Ababa manage football fields fairly.",
};

export default function AboutPage() {
  return <AboutContent />;
}
