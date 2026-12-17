import { ChevronRight } from "lucide-react-native";
import type { ReactNode } from "react";
import { Pressable, StyleSheet, Text, View, type StyleProp, type TextProps, type ViewStyle } from "react-native";

import { displayCase, fonts, radius, size, type, useColors } from "@/theme";

type Variant = "hero" | "display" | "figure" | "heading" | "section" | "title" | "body" | "muted" | "caption";

export function Txt({
  variant = "body",
  style,
  children,
  ...rest
}: TextProps & { variant?: Variant }) {
  const c = useColors();
  const base = {
    hero: { ...type.hero, color: c.ink },
    display: { ...type.display, color: c.ink },
    figure: { ...type.figure, color: c.ink },
    heading: { ...type.title, color: c.ink },
    // List headers in the reference's sentence case, not tracked capitals.
    section: { fontFamily: fonts.semibold, fontSize: 18, lineHeight: 24, letterSpacing: -0.2, color: c.ink },
    title: { ...type.headline, color: c.ink },
    body: { ...type.body, color: c.ink },
    muted: { fontFamily: fonts.regular, fontSize: 14, lineHeight: 20, color: c.muted },
    caption: { ...type.caption, color: c.muted },
  }[variant];
  const text =
    (variant === "display" || variant === "hero" || variant === "figure") && typeof children === "string"
      ? displayCase(children)
      : children;
  return (
    <Text style={[base, style]} {...rest}>
      {text}
    </Text>
  );
}

export function PillButton({
  label,
  onPress,
  kind = "primary",
  icon,
  style,
  disabled,
  small,
}: {
  label: string;
  onPress: () => void;
  kind?: "primary" | "outline";
  icon?: ReactNode;
  style?: StyleProp<ViewStyle>;
  disabled?: boolean;
  small?: boolean;
}) {
  const c = useColors();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ disabled: !!disabled }}
      disabled={disabled}
      onPress={onPress}
      style={({ pressed }) => [
        styles.pill,
        small && styles.pillSmall,
        kind === "primary"
          ? { backgroundColor: disabled ? c.disabled : pressed ? c.buttonPressed : c.button, borderWidth: 1, borderColor: disabled ? "transparent" : c.buttonEdge }
          : { borderWidth: 1.5, borderColor: c.outline, backgroundColor: pressed ? c.raised : "transparent" },
        pressed && { transform: [{ scale: 0.97 }] },
        style,
      ]}>
      {icon}
      <Text
        style={[
          type.label,
          small && { fontSize: 14 },
          { color: kind === "primary" ? (disabled ? c.muted : c.onButton) : disabled ? c.muted : c.ink },
        ]}>
        {label}
      </Text>
    </Pressable>
  );
}

export function Chip({
  label,
  active,
  onPress,
}: {
  label: string;
  active?: boolean;
  onPress: () => void;
}) {
  const c = useColors();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ selected: !!active }}
      onPress={onPress}
      hitSlop={4}
      style={({ pressed }) => [
        styles.chip,
        {
          borderColor: active ? c.accentInk : c.outline,
          backgroundColor: active ? c.olive : "transparent",
        },
        pressed && { transform: [{ scale: 0.97 }] },
      ]}>
      <Text style={{ fontFamily: fonts.semibold, fontSize: 13.5, color: active ? c.accentInk : c.ink }}>{label}</Text>
    </Pressable>
  );
}

/** A small outlined tag: field size, sub city, open count. */
export function Tag({ label, tone = "plain" }: { label: string; tone?: "plain" | "open" | "none" }) {
  const c = useColors();
  const color = tone === "open" ? c.accentInk : tone === "none" ? c.neutral : c.ink;
  return (
    <View style={[styles.tag, { borderColor: tone === "open" ? c.accentInk : c.hairline }]}>
      <Text style={{ fontFamily: fonts.semibold, fontSize: 11.5, color }}>{label}</Text>
    </View>
  );
}

const STATUS: Record<string, { label: string; tone: "ok" | "warn" | "bad" | "neutral" }> = {
  pending: { label: "Waiting", tone: "warn" },
  approved: { label: "Confirmed", tone: "ok" },
  completed: { label: "Played", tone: "neutral" },
  cancelled: { label: "Cancelled", tone: "bad" },
  no_show: { label: "No show", tone: "bad" },
};

/** A booking status as a filled pill: emerald, amber, red or slate. */
export function StatusPill({ status }: { status: string }) {
  const c = useColors();
  const s = STATUS[status] ?? { label: status, tone: "neutral" as const };
  const color = c[s.tone];
  return (
    <View style={[styles.status, { borderColor: color }]}>
      <Text style={{ fontFamily: fonts.semibold, fontSize: 11.5, color }}>{s.label}</Text>
    </View>
  );
}

/** A tappable settings style row: icon, label, chevron. */
export function MenuRow({
  icon,
  label,
  onPress,
  danger,
}: {
  icon: ReactNode;
  label: string;
  onPress: () => void;
  danger?: boolean;
}) {
  const c = useColors();
  return (
    <Pressable
      accessibilityRole="button"
      onPress={onPress}
      style={({ pressed }) => [styles.row, { backgroundColor: pressed ? c.raised : c.card }]}>
      {icon}
      <Text style={{ flex: 1, fontFamily: fonts.medium, fontSize: 15, color: danger ? c.bad : c.ink }}>{label}</Text>
      {!danger && <ChevronRight size={18} color={c.muted} strokeWidth={2} />}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  status: {
    borderWidth: 1,
    borderRadius: radius.pill,
    paddingHorizontal: 9,
    paddingVertical: 3,
  },
  row: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    minHeight: 52,
    paddingHorizontal: 16,
  },
  pill: {
    minHeight: size.button,
    borderRadius: radius.pill,
    paddingHorizontal: 22,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
  },
  pillSmall: { minHeight: size.buttonSmall, paddingHorizontal: 16 },
  chip: {
    height: 38,
    borderRadius: radius.pill,
    borderWidth: 1,
    paddingHorizontal: 14,
    alignItems: "center",
    justifyContent: "center",
  },
  tag: {
    borderWidth: 1,
    borderRadius: radius.pill,
    paddingHorizontal: 8,
    paddingVertical: 2,
  },
});
