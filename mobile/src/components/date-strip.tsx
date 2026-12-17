import { Pressable, ScrollView, StyleSheet, Text } from "react-native";

import { dayLabel, dayParts } from "@/lib/format";
import { fonts, radius, type, useColors } from "@/theme";

/** A row of day tiles: the date in Anton over the weekday. Days with nothing open stay tappable but recede. */
export function DateStrip({
  days,
  value,
  onChange,
}: {
  days: { date: string; open: number }[];
  value: string;
  onChange: (date: string) => void;
}) {
  const c = useColors();
  return (
    <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.row}>
      {days.map(({ date, open }) => {
        const on = date === value;
        const { weekday, day } = dayParts(date);
        return (
          <Pressable
            key={date}
            onPress={() => onChange(date)}
            accessibilityRole="button"
            accessibilityState={{ selected: on }}
            accessibilityLabel={`${dayLabel(date)}, ${open ? `${open} open` : "nothing open"}`}
            style={({ pressed }) => [
              styles.tile,
              { backgroundColor: on ? c.olive : c.card, borderColor: on ? c.accentInk : "transparent" },
              !open && !on && styles.quiet,
              pressed && styles.pressed,
            ]}>
            <Text style={[styles.day, { color: c.ink }]} maxFontSizeMultiplier={1.3}>
              {day}
            </Text>
            <Text style={[styles.weekday, { color: on ? c.accentInk : c.muted }]} maxFontSizeMultiplier={1.3}>
              {weekday}
            </Text>
          </Pressable>
        );
      })}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  row: { gap: 10, paddingHorizontal: 20 },
  tile: { width: 72, height: 90, borderRadius: radius.tile, borderWidth: 2, alignItems: "center", justifyContent: "center" },
  quiet: { opacity: 0.45 },
  pressed: { transform: [{ scale: 0.97 }] },
  day: { ...type.figure, fontSize: 32, lineHeight: 40 },
  weekday: { fontFamily: fonts.medium, fontSize: 14, lineHeight: 18 },
});
