import { useEffect, type ReactNode } from "react";
import { StyleSheet, Text, View } from "react-native";
import Animated, { useAnimatedStyle, useSharedValue, withDelay, withTiming } from "react-native-reanimated";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import Svg, { Circle, ClipPath, Defs, G, Line, LinearGradient, Polygon, Rect, Stop } from "react-native-svg";

import { untilLanding, whenIntroStarts } from "@/lib/motion";
import { fonts, photo, useColors } from "@/theme";

// Where the intro's lockup lands; the overlay flies to these numbers.
export const BRAND = { left: 24, top: 10, mark: 30, gap: 7, word: 19, wordLine: 24 };

/** The pin with the pitch and ball, drawn as the website's logo. */
export function BrandMark({ size, id = "brand" }: { size: number; id?: string }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 64 64">
      <Defs>
        <LinearGradient id={`${id}Fill`} x1="0" y1="0" x2="0" y2="1">
          <Stop offset="0" stopColor="#3cc177" />
          <Stop offset="1" stopColor="#178a49" />
        </LinearGradient>
        <ClipPath id={`${id}Clip`}>
          <Circle cx="32" cy="26" r="19" />
          <Polygon points="17.5,37 46.5,37 32,58" />
        </ClipPath>
      </Defs>
      <Circle cx="32" cy="26" r="19" fill={`url(#${id}Fill)`} />
      <Polygon points="17.5,37 46.5,37 32,58" fill="#178a49" />
      <G clipPath={`url(#${id}Clip)`} fill="#ffffff" opacity={0.08}>
        <Rect x="13" y="0" width="6" height="64" />
        <Rect x="25" y="0" width="6" height="64" />
        <Rect x="37" y="0" width="6" height="64" />
      </G>
      <Rect x="19" y="16.5" width="26" height="19" rx="4.5" fill="none" stroke="#ffffff" strokeWidth={3.4} />
      <Line x1="32" y1="16.5" x2="32" y2="35.5" stroke="#ffffff" strokeWidth={3.4} />
      <Circle cx="32" cy="26" r="4.6" fill="#ffffff" />
      <Circle cx="32" cy="26" r="1.8" fill="#06121c" />
    </Svg>
  );
}

/** The logo and name at the top left of a screen. `onPhoto` sets the name in white; `markOnly` drops it. */
export function BrandBar({ onPhoto, markOnly, right }: { onPhoto?: boolean; markOnly?: boolean; right?: ReactNode }) {
  const c = useColors();
  const insets = useSafeAreaInsets();
  // During the cold start intro the flying lockup stands in for this one, and it switches on the frame it lands.
  const shown = useSharedValue(1);
  useEffect(
    () =>
      whenIntroStarts(() => {
        const wait = untilLanding();
        if (!wait) return;
        shown.set(0);
        shown.set(withDelay(wait, withTiming(1, { duration: 0 })));
      }),
    [shown],
  );
  const fade = useAnimatedStyle(() => ({ opacity: shown.get() }));
  return (
    <View style={[styles.bar, { paddingTop: insets.top + BRAND.top }]} pointerEvents="box-none">
      <Animated.View style={[styles.lockup, fade]} accessible accessibilityRole="header" accessibilityLabel="Kuas Meda">
        <BrandMark size={BRAND.mark} />
        {!markOnly && (
          <Text style={[styles.word, { color: onPhoto ? photo.ink : c.ink }]}>
            Kuas<Text style={{ color: onPhoto ? photo.glow : c.accentInk }}>Meda</Text>
          </Text>
        )}
      </Animated.View>
      {right}
    </View>
  );
}

const styles = StyleSheet.create({
  bar: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", paddingHorizontal: BRAND.left },
  lockup: { flexDirection: "row", alignItems: "center", gap: BRAND.gap, height: BRAND.mark },
  word: { fontFamily: fonts.brand, fontSize: BRAND.word, lineHeight: BRAND.wordLine, letterSpacing: -0.38 },
});
