import { ChevronRight } from "lucide-react-native";
import type { ReactNode } from "react";
import { Pressable, StyleSheet, Text, View, type StyleProp, type TextProps, type ViewStyle } from "react-native";

import { displayCase, fonts, radius, useColors } from "@/theme";

type Variant = "display" | "title" | "body" | "muted" | "caption" | "section";

export function Txt({
  variant = "body",
  style,
  children,
  ...rest
}: TextProps & { variant?: Variant }) {
  const c = useColors();
  const base = {
    // iOS clips glyphs above the line box: at a 34 line height Anton lost the
    // tops of its capitals and the dot on İ.
    display: { fontFamily: fonts.display, fontSize: 34, lineHeight: 44, paddingTop: 2, letterSpacing: 0.2, color: c.ink },
    title: { fontFamily: fonts.semibold, fontSize: 16, lineHeight: 21, color: c.ink },
    body: { fontFamily: fonts.regular, fontSize: 14.5, lineHeight: 20, color: c.ink },
    muted: { fontFamily: fonts.regular, fontSize: 13, lineHeight: 18, color: c.muted },
    caption: { fontFamily: fonts.medium, fontSize: 12, lineHeight: 16, color: c.muted },
    section: { fontFamily: fonts.semibold, fontSize: 11.5, lineHeight: 14, letterSpacing: 1.2, color: c.muted },
  }[variant];
  const text =
    variant === "display" && typeof children === "string"
      ? displayCase(children)
      : variant === "section" && typeof children === "string"
        ? children.toUpperCase()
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
          ? { backgroundColor: pressed ? c.buttonPressed : c.button }
          : { borderWidth: 1.5, borderColor: c.hairline, backgroundColor: pressed ? c.raised : "transparent" },
        pressed && { transform: [{ scale: 0.98 }] },
        disabled && { opacity: 0.45 },
        style,
      ]}>
      {icon}
      <Text
        style={{
          fontFamily: fonts.semibold,
          fontSize: small ? 14 : 16.5,
          color: kind === "primary" ? c.onButton : c.ink,
        }}>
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
      style={({ pressed }) => [
        styles.chip,
        {
          borderColor: active ? c.accent : c.hairline,
          backgroundColor: active ? c.accentTint : c.card,
        },
        pressed && { transform: [{ scale: 0.98 }] },
      ]}>
      <Text style={{ fontFamily: fonts.medium, fontSize: 13.5, color: active ? c.accentInk : c.ink }}>{label}</Text>
    </Pressable>
  );
}

/** A small outlined tag: field size, sub city, open count. */
export function Tag({ label, tone = "plain" }: { label: string; tone?: "plain" | "open" | "none" }) {
  const c = useColors();
  const color = tone === "open" ? c.accentInk : tone === "none" ? c.neutral : c.ink;
  return (
    <View style={[styles.tag, { borderColor: tone === "open" ? c.accent : c.hairline }]}>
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
    minHeight: 56,
    borderRadius: radius.pill,
    paddingHorizontal: 22,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
  },
  pillSmall: { minHeight: 38, paddingHorizontal: 16 },
  chip: {
    height: 36,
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
