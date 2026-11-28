import { Image } from "expo-image";
import { router } from "expo-router";
import { MapPin, Star } from "lucide-react-native";
import { Pressable, StyleSheet, View } from "react-native";

import { formatBirr } from "@/lib/format";
import type { FieldWithWeek } from "@/lib/fields";
import { photoUrl } from "@/lib/supabase";
import { radius, useColors } from "@/theme";

import { Tag, Txt } from "./ui";

export function FieldRow({ field }: { field: FieldWithWeek }) {
  const c = useColors();
  const open = field.week.length;
  return (
    <Pressable
      accessibilityRole="link"
      onPress={() => router.push(`/fields/${field.id}`)}
      style={({ pressed }) => [styles.row, { borderColor: c.hairline }, pressed && { opacity: 0.7 }]}>
      <Image
        source={photoUrl(field.image_url)}
        style={[styles.thumb, { backgroundColor: c.raised }]}
        contentFit="cover"
        transition={150}
      />
      <View style={styles.body}>
        <View style={styles.top}>
          <Txt variant="title" numberOfLines={2} style={styles.name}>
            {field.name}
          </Txt>
          <View style={styles.price}>
            <Txt variant="title">{formatBirr(field.price_per_hour)}</Txt>
            <Txt variant="caption">per hour</Txt>
          </View>
        </View>
        <View style={styles.line}>
          <MapPin size={13} color={c.muted} strokeWidth={2} />
          <Txt variant="muted" numberOfLines={1} style={styles.flex}>
            {field.location_name}
          </Txt>
        </View>
        <View style={styles.line}>
          <Star size={13} color={field.rating_count ? c.warn : c.muted} strokeWidth={2} />
          <Txt variant="caption">
            {field.rating_count ? `${field.rating.toFixed(1)} (${field.rating_count})` : "New field"}
          </Txt>
        </View>
        <View style={styles.tags}>
          <Tag label={field.field_type} />
          <Tag label={field.sub_city} />
          <Tag label={open ? `${open} open` : "None open"} tone={open ? "open" : "none"} />
        </View>
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: "row",
    gap: 12,
    paddingVertical: 14,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  thumb: { width: 84, height: 84, borderRadius: radius.media },
  body: { flex: 1, gap: 5 },
  top: { flexDirection: "row", gap: 10 },
  name: { flex: 1 },
  price: { alignItems: "flex-end" },
  line: { flexDirection: "row", alignItems: "center", gap: 5 },
  flex: { flex: 1 },
  tags: { flexDirection: "row", gap: 6, marginTop: 2, overflow: "hidden" },
});
