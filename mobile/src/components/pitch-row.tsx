import { fieldPlace } from "@places";
import { Image } from "expo-image";
import { router } from "expo-router";
import { MapPin, Ticket, Users } from "lucide-react-native";
import { Pressable, StyleSheet, Text, View } from "react-native";

import { PitchArt } from "@/components/pitch-art";
import { hasPrice, lineup, type FieldSlot, type FieldWithWeek } from "@/lib/fields";
import { formatBirr, hhmm } from "@/lib/format";
import { distanceLabel } from "@/lib/location";
import { photoUrl } from "@/lib/supabase";
import { fonts, radius, useColors } from "@/theme";

/** A pitch as a row: photo, name, place, price and size, with its next open hour on the right. */
export function PitchRow({ field, next, open, km }: { field: FieldWithWeek; next: FieldSlot | null; open: number; km: number | null }) {
  const c = useColors();
  const players = lineup(field.field_type);
  const place = km != null ? `${fieldPlace(field)}, ${distanceLabel(km)}` : fieldPlace(field);
  return (
    <Pressable
      onPress={() => router.push(`/fields/${field.id}`)}
      accessibilityRole="link"
      accessibilityLabel={`${field.name}, ${place}, ${hasPrice(field.price_per_hour) ? `${formatBirr(field.price_per_hour)} an hour` : "no price yet"}${next ? `, next open at ${hhmm(next.start_time)}` : ", no open hours"}`}
      style={({ pressed }) => [styles.row, pressed && { opacity: 0.75 }]}>
      {field.image_url ? (
        <Image source={photoUrl(field.image_url, 256)} style={[styles.photo, { backgroundColor: c.raised }]} contentFit="cover" transition={150} />
      ) : (
        <View style={[styles.photo, styles.art]}>
          <PitchArt />
        </View>
      )}
      <View style={styles.body}>
        <Text style={[styles.name, { color: c.ink }]} numberOfLines={2}>
          {field.name}
        </Text>
        <View style={styles.line}>
          <MapPin size={12} color={c.muted} strokeWidth={2} />
          <Text style={[styles.meta, { color: c.muted }]} numberOfLines={1}>
            {place}
          </Text>
        </View>
        <View style={styles.line}>
          <Ticket size={12} color={c.muted} strokeWidth={2} />
          <Text style={[styles.meta, { color: c.muted }]} numberOfLines={1}>
            {hasPrice(field.price_per_hour) ? `${formatBirr(field.price_per_hour)}/hr, ${formatBirr(field.price_per_hour / players)} each` : "No price yet"}
          </Text>
        </View>
        <View style={styles.chips}>
          <Text style={[styles.chip, { color: c.ink, backgroundColor: c.raised }]}>{field.field_type}</Text>
          {open > 0 && <Text style={[styles.chip, { color: c.accentInk, backgroundColor: c.accentTint }]}>{open} open</Text>}
        </View>
      </View>
      <View style={styles.side}>
        {next ? (
          <Text style={[styles.time, { color: c.ink }]}>{hhmm(next.start_time)}</Text>
        ) : (
          <Text style={[styles.none, { color: c.muted }]}>No hours</Text>
        )}
        <View style={[styles.count, { borderColor: c.outline }]} accessibilityLabel={`${players} players`}>
          <Users size={11} color={c.ink} strokeWidth={2.2} />
          <Text style={[styles.countText, { color: c.ink }]}>{players}</Text>
        </View>
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: "row", gap: 12, paddingVertical: 12 },
  photo: { width: 78, height: 78, borderRadius: 14 },
  art: { overflow: "hidden" },
  body: { flex: 1, gap: 3 },
  name: { fontFamily: fonts.bold, fontSize: 13, lineHeight: 17, letterSpacing: -0.1 },
  line: { flexDirection: "row", alignItems: "center", gap: 5 },
  meta: { flexShrink: 1, fontFamily: fonts.medium, fontSize: 11, lineHeight: 15 },
  chips: { flexDirection: "row", gap: 5, marginTop: 2 },
  chip: { fontFamily: fonts.bold, fontSize: 11, paddingHorizontal: 8, paddingVertical: 3, borderRadius: radius.pill, overflow: "hidden" },
  side: { alignItems: "flex-end", gap: 6 },
  time: { fontFamily: fonts.bold, fontSize: 14.5, lineHeight: 19 },
  none: { fontFamily: fonts.medium, fontSize: 11, lineHeight: 19 },
  count: { flexDirection: "row", alignItems: "center", gap: 4, borderWidth: 1, borderRadius: radius.pill, paddingHorizontal: 8, paddingVertical: 3 },
  countText: { fontFamily: fonts.bold, fontSize: 11 },
});
