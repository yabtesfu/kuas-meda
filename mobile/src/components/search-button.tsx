import { router } from "expo-router";
import { Search } from "lucide-react-native";
import { Pressable, StyleSheet } from "react-native";

import { radius, useColors } from "@/theme";

/** Opens the search over every pitch, whatever place is chosen. */
export function SearchButton() {
  const c = useColors();
  return (
    <Pressable
      onPress={() => router.push("/search")}
      accessibilityRole="button"
      accessibilityLabel="Search pitches"
      hitSlop={4}
      style={({ pressed }) => [styles.button, { backgroundColor: c.card, borderColor: c.hairline }, pressed && { transform: [{ scale: 0.95 }] }]}>
      <Search size={19} color={c.ink} strokeWidth={2.2} />
    </Pressable>
  );
}

const styles = StyleSheet.create({
  button: { width: 40, height: 40, borderRadius: radius.pill, borderWidth: 1, alignItems: "center", justifyContent: "center" },
});
