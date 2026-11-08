import { redirect } from "next/navigation";

/** Friends live inside My network now. */
export default function FriendsPage() {
  redirect("/network?view=friends");
}
