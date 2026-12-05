import { Redirect } from "expo-router";

import { useAuth } from "@/lib/auth";

export default function Start() {
  const { account, notice } = useAuth();
  if (account?.role === "player") return <Redirect href="/explore" />;
  if (account?.role === "field_operator") return <Redirect href="/today" />;
  // A session that ended on its own says why on the log in screen.
  return <Redirect href={notice ? "/login" : "/welcome"} />;
}
