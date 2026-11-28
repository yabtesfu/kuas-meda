import { Image } from "expo-image";
import { Text, View } from "react-native";

import { fonts, useColors } from "@/theme";

/** A round photo, or the person's initials on the accent tint. */
export function Avatar({ name, url, size }: { name: string; url: string | null; size: number }) {
  const c = useColors();
  const box = { width: size, height: size, borderRadius: size / 2 };
  if (url) return <Image source={url} style={[box, { backgroundColor: c.raised }]} contentFit="cover" />;
  const initials = name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((w) => w[0]?.toUpperCase())
    .join("");
  return (
    <View style={[box, { alignItems: "center", justifyContent: "center", backgroundColor: c.accentTint }]}>
      <Text style={{ fontFamily: fonts.bold, fontSize: Math.round(size * 0.36), color: c.accentInk }}>{initials || "?"}</Text>
    </View>
  );
}
