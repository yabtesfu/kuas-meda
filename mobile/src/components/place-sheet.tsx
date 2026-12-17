import { AREA_PREFIX, fieldInPlace, neighbourhoodsIn } from "@places";
import { Check, ChevronDown, MapPin, X } from "lucide-react-native";
import { useMemo } from "react";
import { Modal, Pressable, ScrollView, StyleSheet, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import type { Area } from "@/lib/area";
import { fonts, photo, radius, space, useColors } from "@/theme";

import { Txt } from "./ui";

type Placed = { sub_city: string; area: string | null };

/** The neighbourhoods of one sub city, those with pitches first, each with its count. */
export function NeighbourhoodSheet({
  visible,
  subCity,
  value,
  fields,
  onChoose,
  onClose,
}: {
  visible: boolean;
  subCity: string;
  value: Area;
  fields: Placed[];
  onChoose: (value: Area) => void;
  onClose: () => void;
}) {
  const c = useColors();
  const insets = useSafeAreaInsets();
  const rows = useMemo(
    () => [
      { v: subCity, label: `All of ${subCity}`, n: fields.filter((f) => f.sub_city === subCity).length },
      ...neighbourhoodsIn(subCity)
        .map((a) => {
          const v = `${AREA_PREFIX}${a.id}`;
          return { v, label: a.name, n: fields.filter((f) => fieldInPlace(f, v)).length };
        })
        .sort((x, y) => y.n - x.n || x.label.localeCompare(y.label)),
    ],
    [subCity, fields],
  );

  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={onClose}>
      <Pressable style={[styles.backdrop, { backgroundColor: c.scrim }]} onPress={onClose} accessibilityLabel="Close" />
      <View style={[styles.sheet, { backgroundColor: c.card, paddingBottom: insets.bottom + space.md }]}>
        <View style={[styles.grip, { backgroundColor: c.outline }]} />
        <View style={styles.head}>
          <Txt variant="heading">Where in {subCity}?</Txt>
          <Pressable onPress={onClose} accessibilityRole="button" accessibilityLabel="Close" hitSlop={12}>
            <X size={22} color={c.muted} strokeWidth={2} />
          </Pressable>
        </View>
        <ScrollView contentContainerStyle={styles.list}>
          {rows.map(({ v, label, n }) => {
            const on = value === v;
            return (
              <Pressable
                key={v}
                onPress={() => {
                  onChoose(v);
                  onClose();
                }}
                accessibilityRole="button"
                accessibilityState={{ selected: on }}
                style={({ pressed }) => [styles.row, pressed && { backgroundColor: c.raised }]}>
                <Txt variant="title" style={[styles.flex, { color: on ? c.accentInk : n ? c.ink : c.muted }]}>
                  {label}
                </Txt>
                <Txt variant="caption">{n === 1 ? "1 pitch" : `${n} pitches`}</Txt>
                {on && <Check size={18} color={c.accentInk} strokeWidth={2.6} />}
              </Pressable>
            );
          })}
        </ScrollView>
      </View>
    </Modal>
  );
}

/** The current place as a pill; it opens the place chooser. `onPhoto` sets it in glass over a photograph. */
export function PlacePill({ label, onPress, onPhoto }: { label: string; onPress: () => void; onPhoto?: boolean }) {
  const c = useColors();
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={`Place: ${label}. Change`}
      style={({ pressed }) => [
        styles.pill,
        onPhoto ? { backgroundColor: photo.glass, borderColor: photo.edge } : { backgroundColor: c.card, borderColor: c.hairline },
        pressed && { transform: [{ scale: 0.97 }] },
      ]}>
      <MapPin size={16} color={onPhoto ? photo.glow : c.accentInk} strokeWidth={2.2} />
      <Txt variant="title" numberOfLines={1} style={[styles.pillText, onPhoto && { color: photo.ink }]}>
        {label}
      </Txt>
      <ChevronDown size={16} color={onPhoto ? photo.soft : c.muted} strokeWidth={2.2} />
    </Pressable>
  );
}

const styles = StyleSheet.create({
  backdrop: { flex: 1 },
  sheet: { maxHeight: "78%", borderTopLeftRadius: radius.card, borderTopRightRadius: radius.card, paddingTop: 8 },
  grip: { alignSelf: "center", width: 40, height: 5, borderRadius: 3, marginBottom: 8 },
  head: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", paddingHorizontal: space.lg, paddingBottom: space.sm },
  list: { paddingHorizontal: space.sm, paddingBottom: space.md },
  row: { flexDirection: "row", alignItems: "center", gap: space.md, minHeight: 52, paddingHorizontal: space.md, borderRadius: radius.chip },
  flex: { flex: 1 },
  pill: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    height: 40,
    maxWidth: 210,
    borderRadius: radius.pill,
    borderWidth: 1,
    paddingHorizontal: 14,
  },
  pillText: { flexShrink: 1, fontFamily: fonts.semibold, fontSize: 14 },
});
