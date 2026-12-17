import { Check, X } from "lucide-react-native";
import { Modal, Pressable, ScrollView, StyleSheet, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { radius, space, useColors } from "@/theme";

import { Txt } from "./ui";

export type PickOption<T extends string> = { value: T; label: string; hint?: string };

/** A bottom sheet with one choice per row, the current one ticked. */
export function PickSheet<T extends string>({
  visible,
  title,
  options,
  value,
  onChoose,
  onClose,
}: {
  visible: boolean;
  title: string;
  options: PickOption<T>[];
  value: T;
  onChoose: (value: T) => void;
  onClose: () => void;
}) {
  const c = useColors();
  const insets = useSafeAreaInsets();
  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={onClose}>
      <Pressable style={[styles.backdrop, { backgroundColor: c.scrim }]} onPress={onClose} accessibilityLabel="Close" />
      <View style={[styles.sheet, { backgroundColor: c.card, paddingBottom: insets.bottom + space.md }]}>
        <View style={[styles.grip, { backgroundColor: c.outline }]} />
        <View style={styles.head}>
          <Txt variant="heading">{title}</Txt>
          <Pressable onPress={onClose} accessibilityRole="button" accessibilityLabel="Close" hitSlop={12}>
            <X size={22} color={c.muted} strokeWidth={2} />
          </Pressable>
        </View>
        <ScrollView contentContainerStyle={styles.list}>
          {options.map((o) => {
            const on = o.value === value;
            return (
              <Pressable
                key={o.value}
                onPress={() => {
                  onChoose(o.value);
                  onClose();
                }}
                accessibilityRole="button"
                accessibilityState={{ selected: on }}
                style={({ pressed }) => [styles.row, pressed && { backgroundColor: c.raised }]}>
                <Txt variant="title" style={[styles.flex, { color: on ? c.accentInk : c.ink }]}>
                  {o.label}
                </Txt>
                {o.hint && <Txt variant="caption">{o.hint}</Txt>}
                {on && <Check size={18} color={c.accentInk} strokeWidth={2.6} />}
              </Pressable>
            );
          })}
        </ScrollView>
      </View>
    </Modal>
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
});
