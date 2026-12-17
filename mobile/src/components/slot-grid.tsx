import { Pressable, StyleSheet, Text, View } from "react-native";

import type { FieldSlot } from "@/lib/fields";
import { hhmm, nowInAddis } from "@/lib/format";
import { fonts, radius, size, useColors } from "@/theme";

const CLOSED: Record<string, string> = { booked: "Booked", blocked: "Closed", started: "Started" };

/** Why an hour can't be taken, or null when it can. */
export function closedReason(slot: FieldSlot) {
  if (slot.status !== "available") return slot.status === "blocked" ? "blocked" : "booked";
  return `${slot.date} ${hhmm(slot.start_time)}` <= nowInAddis() ? "started" : null;
}

/** The hours of one day in two columns. Only an open hour can be picked; the rest say why not. */
export function SlotGrid({
  slots,
  value,
  onPick,
}: {
  slots: FieldSlot[];
  value: string | null;
  onPick: (slot: FieldSlot) => void;
}) {
  const c = useColors();
  return (
    <View style={styles.grid}>
      {slots.map((s) => {
        const on = value === s.id;
        const closed = closedReason(s);
        const time = `${hhmm(s.start_time)} to ${hhmm(s.end_time)}`;
        return (
          <Pressable
            key={s.id}
            disabled={!!closed}
            onPress={() => onPick(s)}
            accessibilityRole="button"
            accessibilityState={{ selected: on, disabled: !!closed }}
            accessibilityLabel={closed ? `${time}, ${CLOSED[closed].toLowerCase()}` : time}
            style={({ pressed }) => [
              styles.cell,
              {
                backgroundColor: on ? c.olive : c.card,
                borderColor: on ? c.accentInk : "transparent",
              },
              pressed && styles.pressed,
            ]}>
            <Text
              style={[
                styles.time,
                { color: on ? c.accentInk : closed ? c.muted : c.ink },
                closed && styles.struck,
              ]}
              maxFontSizeMultiplier={1.4}>
              {time}
            </Text>
            {closed && (
              <Text style={[styles.note, { color: c.muted }]} maxFontSizeMultiplier={1.4}>
                {CLOSED[closed]}
              </Text>
            )}
          </Pressable>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  grid: { flexDirection: "row", flexWrap: "wrap", justifyContent: "space-between", rowGap: 10 },
  cell: {
    // Two equal columns; an odd last hour keeps its width instead of stretching.
    width: "48.5%",
    minHeight: size.slot + 6,
    borderRadius: radius.slot,
    borderWidth: 1.5,
    alignItems: "center",
    justifyContent: "center",
    paddingVertical: 6,
  },
  pressed: { transform: [{ scale: 0.97 }] },
  time: { fontFamily: fonts.semibold, fontSize: 15, lineHeight: 20 },
  struck: { textDecorationLine: "line-through" },
  note: { fontFamily: fonts.medium, fontSize: 12, lineHeight: 15 },
});
