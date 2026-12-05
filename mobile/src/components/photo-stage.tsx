import { Image, type ImageSource } from "expo-image";
import { useId, type ReactNode } from "react";
import { Pressable, StyleSheet, Text, View, type StyleProp, type ViewStyle } from "react-native";
import Svg, { Defs, LinearGradient, Rect, Stop } from "react-native-svg";

import { fonts, radius } from "@/theme";

export const PHOTOS = {
  bibs: require("../../assets/images/intro/bibs.webp"),
  circle: require("../../assets/images/intro/circle.webp"),
  warmup: require("../../assets/images/intro/warmup.webp"),
  floodlit: require("../../assets/images/intro/floodlit.webp"),
};

/** A photo under a scrim that darkens the top for the status bar and the bottom for type. */
export function PhotoStage({ source, children, fadeTo }: { source: ImageSource; children?: ReactNode; fadeTo?: string }) {
  const end = fadeTo ?? "#04080f";
  // Gradient ids are global on the web, so each stage needs its own.
  const id = `scrim${useId().replace(/:/g, "")}`;
  return (
    <View style={StyleSheet.absoluteFill}>
      <Image source={source} style={StyleSheet.absoluteFill} contentFit="cover" transition={0} />
      <Svg style={StyleSheet.absoluteFill} width="100%" height="100%">
        <Defs>
          <LinearGradient id={id} x1="0" y1="0" x2="0" y2="1">
            <Stop offset="0" stopColor="#04080f" stopOpacity={0.6} />
            <Stop offset="0.22" stopColor="#04080f" stopOpacity={0.08} />
            <Stop offset="0.4" stopColor="#04080f" stopOpacity={0.2} />
            <Stop offset="0.58" stopColor={end} stopOpacity={0.72} />
            <Stop offset="0.75" stopColor={end} stopOpacity={0.9} />
            <Stop offset="1" stopColor={end} stopOpacity={0.97} />
          </LinearGradient>
        </Defs>
        <Rect x="0" y="0" width="100%" height="100%" fill={`url(#${id})`} />
      </Svg>
      {children}
    </View>
  );
}

/** A pill for use on a photograph, where the theme's own buttons would not read. */
export function PhotoButton({
  label,
  onPress,
  kind = "light",
  disabled,
  style,
}: {
  label: string;
  onPress: () => void;
  kind?: "primary" | "dark" | "light";
  disabled?: boolean;
  style?: StyleProp<ViewStyle>;
}) {
  const look = {
    primary: { backgroundColor: "#4ade80", color: "#05130b" },
    dark: { backgroundColor: "rgba(17, 22, 20, 0.92)", color: "#ffffff" },
    light: { backgroundColor: "#ffffff", color: "#0b1220" },
  }[kind];
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ disabled: !!disabled }}
      disabled={disabled}
      onPress={onPress}
      pressRetentionOffset={16}
      style={({ pressed }) => [
        styles.pill,
        { backgroundColor: look.backgroundColor },
        kind === "dark" && styles.dark,
        pressed && styles.pressed,
        disabled && styles.disabled,
        style,
      ]}>
      <Text style={[styles.label, { color: look.color }]}>{label}</Text>
    </Pressable>
  );
}

/** Two bars for the two sign up steps, in white on a photo or in the given ink. */
export function Steps({ at, ink = "#ffffff" }: { at: 1 | 2; ink?: string }) {
  return (
    <View style={styles.steps} accessibilityLabel={`Step ${at} of 2`}>
      {[1, 2].map((n) => (
        <View key={n} style={[styles.step, { backgroundColor: ink, opacity: n <= at ? 1 : 0.28 }]} />
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  steps: { flexDirection: "row", gap: 6 },
  step: { width: 34, height: 4, borderRadius: 2 },
  pill: { height: 62, borderRadius: radius.pill, alignItems: "center", justifyContent: "center", paddingHorizontal: 24 },
  dark: { borderWidth: StyleSheet.hairlineWidth, borderColor: "rgba(255, 255, 255, 0.12)" },
  pressed: { transform: [{ scale: 0.97 }] },
  disabled: { opacity: 0.4 },
  label: { fontFamily: fonts.semibold, fontSize: 17, letterSpacing: -0.1 },
});
