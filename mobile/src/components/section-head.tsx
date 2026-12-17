import { Pressable, StyleSheet, View } from "react-native";

import { space, useColors } from "@/theme";

import { Txt } from "./ui";

/** A list's title in sentence case, with one small link at the end when there is somewhere to go. */
export function SectionHead({ title, action }: { title: string; action?: { label: string; onPress: () => void } }) {
  const c = useColors();
  return (
    <View style={styles.head}>
      <Txt variant="heading" accessibilityRole="header" numberOfLines={1} style={styles.title}>
        {title}
      </Txt>
      {action && (
        <Pressable onPress={action.onPress} accessibilityRole="button" hitSlop={12} style={styles.link}>
          <Txt variant="caption" style={{ color: c.accentInk, fontSize: 13.5 }}>
            {action.label}
          </Txt>
        </Pressable>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  head: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: space.md, minHeight: 32 },
  title: { flexShrink: 1 },
  link: { minHeight: 32, justifyContent: "center" },
});
