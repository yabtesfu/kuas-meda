import { redirect } from "next/navigation";

export const metadata = { title: "Friends" };

/** My network left the console; friends and requests live in the notifications panel now. */
export default function NetworkPage() {
  redirect("/dashboard/player?panel=friends");
}
