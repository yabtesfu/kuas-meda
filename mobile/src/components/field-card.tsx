import { fieldPlace } from "@places";
import { Image } from "expo-image";
import { router } from "expo-router";
import { Star } from "lucide-react-native";
import { Pressable, StyleSheet, Text, View } from "react-native";

import { hasPrice, type FieldWithWeek } from "@/lib/fields";
import { PitchArt } from "@/components/pitch-art";
import { distanceLabel } from "@/lib/location";
import { photoUrl } from "@/lib/supabase";
import { fonts, photo, radius, type, useColors } from "@/theme";

import { Txt } from "./ui";

/** A pitch in the list: its photo, name, place, distance when known, and price per hour. */
export function FieldCard({ field, km }: { field: FieldWithWeek; km?: number | null }) {
  const c = useColors();
  const open = field.week.length;
  const place = km != null ? `${fieldPlace(field)} · ${distanceLabel(km)}` : fieldPlace(field);
  return (
    <Pressable
      accessibilityRole="link"
      accessibilityLabel={`${field.name}, ${place}, ${hasPrice(field.price_per_hour) ? `${Math.round(field.price_per_hour)} birr an hour` : "no price yet"}, ${open ? `${open} open hours this week` : "no open hours this week"}`}
      onPress={() => router.push(`/fields/${field.id}`)}
      style={({ pressed }) => [styles.card, { backgroundColor: c.card }, pressed && styles.pressed]}>
      <View style={[styles.photo, { backgroundColor: c.raised }]}>
        {field.image_url ? (
          <Image source={photoUrl(field.image_url, 640)} style={StyleSheet.absoluteFill} contentFit="cover" transition={180} />
        ) : (
          <PitchArt />
        )}
        <View style={styles.pills}>
          <Text style={styles.pill}>{field.field_type}</Text>
          <Text style={[styles.pill, open > 0 && styles.pillOpen]}>{open ? `${open} open this week` : "None open this week"}</Text>
        </View>
      </View>
      <View style={styles.foot}>
        <View style={styles.text}>
          <Txt variant="title" numberOfLines={1} style={styles.name} maxFontSizeMultiplier={1.6}>
            {field.name}
          </Txt>
          <View style={styles.line}>
            <Txt variant="muted" numberOfLines={1} style={styles.place}>
              {place}
            </Txt>
            {field.rating_count > 0 && (
              <>
                <Star size={12} color={c.warn} fill={c.warn} strokeWidth={2} />
                <Txt variant="caption">{field.rating.toFixed(1)}</Txt>
              </>
            )}
          </View>
        </View>
        {hasPrice(field.price_per_hour) ? (
          <View style={styles.price}>
            <Text style={[styles.figure, { color: c.ink }]}>{Math.round(field.price_per_hour).toLocaleString("en-US")}</Text>
            <Txt variant="caption">Br/hr</Txt>
          </View>
        ) : (
          <Txt variant="caption">No price yet</Txt>
        )}
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  card: { borderRadius: radius.card, padding: 10, gap: 4 },
  pressed: { transform: [{ scale: 0.985 }] },
  photo: { height: 180, borderRadius: radius.card - 10, overflow: "hidden" },
  pills: { position: "absolute", top: 10, left: 10, flexDirection: "row", gap: 6 },
  pill: {
    fontFamily: fonts.semibold,
    fontSize: 12,
    color: photo.ink,
    backgroundColor: photo.glass,
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 999,
    overflow: "hidden",
  },
  pillOpen: { color: photo.glow },
  foot: { flexDirection: "row", alignItems: "flex-end", gap: 12, paddingHorizontal: 8, paddingTop: 8, paddingBottom: 6 },
  text: { flex: 1, gap: 3 },
  name: { fontSize: 17, lineHeight: 22 },
  line: { flexDirection: "row", alignItems: "center", gap: 5 },
  place: { flexShrink: 1 },
  price: { alignItems: "flex-end" },
  figure: type.figure,
});
