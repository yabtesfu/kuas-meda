import { Redirect } from "expo-router";

import { useArea } from "@/lib/area";
import { useAuth } from "@/lib/auth";

export default function Start() {
  const { account } = useAuth();
  const [area] = useArea();
  if (account?.role === "player") return <Redirect href="/explore" />;
  if (account?.role === "field_operator") return <Redirect href="/today" />;
  if (area === undefined) return null;
  return <Redirect href={area ? "/fields" : "/area"} />;
}
