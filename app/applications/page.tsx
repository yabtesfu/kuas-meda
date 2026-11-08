import { redirect } from "next/navigation";

/** Applications live inside Matches now. */
export default function ApplicationsPage() {
  redirect("/dashboard/player/matches?tab=applications");
}
