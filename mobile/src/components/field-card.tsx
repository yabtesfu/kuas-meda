import { fieldPlace } from "@places";
import { Image } from "expo-image";
import { router } from "expo-router";
import { Star } from "lucide-react-native";
import { Pressable, StyleSheet, Text, View } from "react-native";

import type { FieldWithWeek } from "@/lib/fields";
import { photoUrl } from "@/lib/supabase";
import { fonts, useColors } from "@/theme";

import { Txt } from "./ui";

/** A pitch in the list: its photo, name, place and price per hour. */
export function FieldCard({ field }: { field: FieldWithWeek }) {
  const c = useColors();
  const open = field.week.length;
  return (
    <Pressable
      accessibilityRole="link"
      accessibilityLabel={`${field.name}, ${fieldPlace(field)}, ${Math.round(field.price_per_hour)} birr an hour`}
      onPress={() => router.push(`/fields/${field.id}`)}
      style={({ pressed }) => [styles.card, { backgroundColor: c.card, borderColor: c.hairline }, pressed && styles.pressed]}>
      <View style={[styles.photo, { backgroundColor: c.raised }]}>
        <Image source={photoUrl(field.image_url, 640)} style={StyleSheet.absoluteFill} contentFit="cover" transition={180} />
        <View style={styles.pills}>
          <Text style={styles.pill}>{field.field_type}</Text>
          <Text style={[styles.pill, open > 0 && styles.pillOpen]}>{open ? `${open} open this week` : "None open"}</Text>
        </View>
      </View>
      <View style={styles.foot}>
        <View style={styles.text}>
          <Txt variant="title" numberOfLines={1} style={styles.name}>
            {field.name}
          </Txt>
          <View style={styles.line}>
            <Txt variant="muted" numberOfLines={1} style={styles.place}>
              {fieldPlace(field)}
            </Txt>
            {field.rating_count > 0 && (
              <>
                <Star size={12} color={c.warn} fill={c.warn} strokeWidth={2} />
                <Txt variant="caption">{field.rating.toFixed(1)}</Txt>
              </>
            )}
          </View>
        </View>
        <View style={styles.price}>
          <Text style={[styles.figure, { color: c.ink }]}>{Math.round(field.price_per_hour).toLocaleString("en-US")}</Text>
          <Txt variant="caption">Br/hr</Txt>
        </View>
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  card: { borderRadius: 30, borderWidth: 1, padding: 10, gap: 4 },
  pressed: { transform: [{ scale: 0.985 }] },
  photo: { height: 176, borderRadius: 22, overflow: "hidden" },
  pills: { position: "absolute", top: 10, left: 10, flexDirection: "row", gap: 6 },
  pill: {
    fontFamily: fonts.semibold,
    fontSize: 12,
    color: "#ffffff",
    backgroundColor: "rgba(4, 8, 16, 0.62)",
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 999,
    overflow: "hidden",
  },
  pillOpen: { backgroundColor: "rgba(5, 150, 105, 0.9)" },
  foot: { flexDirection: "row", alignItems: "flex-end", gap: 12, paddingHorizontal: 8, paddingTop: 8, paddingBottom: 6 },
  text: { flex: 1, gap: 3 },
  name: { fontSize: 18, lineHeight: 23 },
  line: { flexDirection: "row", alignItems: "center", gap: 5 },
  place: { flexShrink: 1 },
  price: { alignItems: "flex-end" },
  // Anton's line height stays above its size, or iOS clips the digits.
  figure: { fontFamily: fonts.display, fontSize: 30, lineHeight: 38, paddingTop: 2 },
});
