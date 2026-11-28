import { redirect } from "next/navigation";

/** More became Settings; old links land there. */
export default function MorePage() {
  redirect("/settings");
}
