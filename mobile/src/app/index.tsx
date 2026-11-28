import { Redirect } from "expo-router";

import { useArea } from "@/lib/area";

export default function Start() {
  const [area] = useArea();
  if (area === undefined) return null;
  return <Redirect href={area ? "/fields" : "/area"} />;
}
