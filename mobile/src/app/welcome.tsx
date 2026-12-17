import { router, useFocusEffect } from "expo-router";
import { setStatusBarStyle } from "expo-status-bar";
import { Compass, LogIn, UserPlus, type LucideIcon } from "lucide-react-native";
import { useCallback, useMemo, useState } from "react";
import { Pressable, StyleSheet, Text, View, useColorScheme, useWindowDimensions } from "react-native";
import Animated, {
  interpolate,
  interpolateColor,
  useAnimatedReaction,
  useAnimatedRef,
  useAnimatedScrollHandler,
  useAnimatedStyle,
  useSharedValue,
  type SharedValue,
} from "react-native-reanimated";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { scheduleOnRN } from "react-native-worklets";

import { BRAND, BrandBar } from "@/components/brand";
import { Rise } from "@/components/rise";
import { FieldsPage, ManagePage, PlayPage } from "@/components/welcome-cards";
import { useArea } from "@/lib/area";
import { hasPrice, useFields } from "@/lib/fields";
import { fonts, photo } from "@/theme";

const LAST = 2;
const BUTTON = 52;
const BUTTON_GAP = 10;
const BUTTONS = 3 * BUTTON + 2 * BUTTON_GAP;

// Each button wears one of the landing cards' pills: Book this field, List your field (whose card
// leads to log in on the website) and Find a game.
const LOOKS = {
  create: {
    light: { bg: "#b4ecc4", edge: "#b4ecc4", ink: "#0d2a14" },
    dark: { bg: "#74dd8a", edge: "#74dd8a", ink: "#0d2a14" },
  },
  login: {
    light: { bg: "#2c0e25", edge: "#ff9fb8", ink: "#ff9fb8" },
    dark: { bg: "#24141f", edge: "#ff9fb8", ink: "#ff9fb8" },
  },
  guest: {
    light: { bg: "#1b2d3e", edge: "#325468", ink: "#7dd4f5" },
    dark: { bg: "#303641", edge: "#545a66", ink: "#c9d3e3" },
  },
};

export default function Welcome() {
  const { width, height } = useWindowDimensions();
  const insets = useSafeAreaInsets();
  const dark = useColorScheme() === "dark";
  const tone = dark ? "dark" : "light";
  const [area] = useArea();
  const { fields } = useFields();
  const pager = useAnimatedRef<Animated.ScrollView>();
  const x = useSharedValue(0);
  const [page, setPage] = useState(0);

  // Every page is dark under the status bar, so its text is light while the welcome is on screen.
  useFocusEffect(
    useCallback(() => {
      setStatusBarStyle("light");
      return () => setStatusBarStyle(dark ? "light" : "dark");
    }, [dark]),
  );

  // The fields page shows real prices, so it only offers fields with a price and a photo.
  const priced = useMemo(() => (fields ?? []).filter((f) => hasPrice(f.price_per_hour) && f.image_url), [fields]);

  const top = insets.top + BRAND.top + BRAND.mark + 22;
  const dashes = insets.bottom + 40;
  const frame = { width, height, top, bottom: dashes };

  const onScroll = useAnimatedScrollHandler((e) => {
    x.set(e.contentOffset.x);
  });

  useAnimatedReaction(
    () => Math.round(x.get() / width),
    (index, previous) => {
      if (index !== previous) scheduleOnRN(setPage, index);
    },
  );

  // The buttons rise in over the second half of the swipe onto the last page.
  const reveal = useAnimatedStyle(() => {
    const t = interpolate(x.get(), [(LAST - 0.5) * width, LAST * width], [0, 1], "clamp");
    return { opacity: t, transform: [{ translateY: (1 - t) * 24 }] };
  });

  return (
    <View style={styles.screen}>
      <Animated.ScrollView
        ref={pager}
        horizontal
        pagingEnabled
        bounces={false}
        showsHorizontalScrollIndicator={false}
        onScroll={onScroll}
        scrollEventThrottle={16}>
        <PlayPage {...frame} />
        <FieldsPage {...frame} fields={priced} />
        <ManagePage {...frame} bottom={dashes + BUTTONS + 14} active={page === LAST} />
      </Animated.ScrollView>

      <View style={styles.top} pointerEvents="box-none">
        <BrandBar
          markOnly
          right={
            <Rise delay={120}>
              <Pressable
                onPress={() => (page === LAST ? router.push("/support") : pager.current?.scrollTo({ x: LAST * width, animated: true }))}
                accessibilityRole="button"
                hitSlop={12}>
                <Text style={styles.topLink}>{page === LAST ? "Help" : "Skip"}</Text>
              </Pressable>
            </Rise>
          }
        />
      </View>

      <View style={[styles.controls, { paddingBottom: insets.bottom + 14 }]} pointerEvents="box-none">
        <Animated.View style={[styles.buttons, reveal]} pointerEvents={page === LAST ? "auto" : "none"}>
          <EntryButton label="Create account" icon={UserPlus} look={LOOKS.create[tone]} onPress={() => router.push("/signup")} />
          <EntryButton label="Log in" icon={LogIn} look={LOOKS.login[tone]} glow onPress={() => router.push("/login")} />
          <EntryButton label="Explore as guest" icon={Compass} look={LOOKS.guest[tone]} onPress={() => router.push(area ? "/fields" : "/area")} />
        </Animated.View>
        <Rise delay={260} style={styles.dashes}>
          {[0, 1, 2].map((i) => (
            <Dash key={i} index={i} x={x} width={width} onPanel={dark ? photo.ink : "#0b1220"} />
          ))}
        </Rise>
      </View>
    </View>
  );
}

function EntryButton({
  label,
  icon: Icon,
  look,
  glow,
  onPress,
}: {
  label: string;
  icon: LucideIcon;
  look: { bg: string; edge: string; ink: string };
  glow?: boolean;
  onPress: () => void;
}) {
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={label}
      style={({ pressed }) => [
        styles.button,
        { backgroundColor: look.bg, borderColor: look.edge },
        glow && styles.glow,
        pressed && styles.pressed,
      ]}>
      <Text style={[styles.buttonText, { color: look.ink }]}>{label}</Text>
      <Icon size={17} color={look.ink} strokeWidth={2.2} />
    </Pressable>
  );
}

/** White over the side pages, `onPanel` over the fields page's panel. */
function Dash({ index, x, width, onPanel }: { index: number; x: SharedValue<number>; width: number; onPanel: string }) {
  const style = useAnimatedStyle(() => {
    const on = interpolate(x.get(), [(index - 1) * width, index * width, (index + 1) * width], [0, 1, 0], "clamp");
    return {
      opacity: 0.3 + on * 0.7,
      transform: [{ scaleX: 0.4 + on * 0.6 }],
      backgroundColor: interpolateColor(x.get(), [0, width, 2 * width], [photo.ink, onPanel, photo.ink]),
    };
  });
  return <Animated.View style={[styles.dash, style]} />;
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: photo.night },
  top: { position: "absolute", top: 0, left: 0, right: 0 },
  topLink: { fontFamily: fonts.semibold, fontSize: 15, color: photo.ink },
  controls: { position: "absolute", left: 0, right: 0, bottom: 0, paddingHorizontal: 20, gap: 18 },
  dashes: { flexDirection: "row", justifyContent: "center", gap: 6 },
  dash: { width: 26, height: 4, borderRadius: 2, transformOrigin: "center" },
  buttons: { gap: BUTTON_GAP },
  button: {
    minHeight: BUTTON,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 9,
    paddingHorizontal: 22,
    borderRadius: 999,
    borderWidth: 1,
  },
  glow: { boxShadow: "0 0 22px -6px rgba(255, 159, 184, 0.55)" },
  pressed: { transform: [{ scale: 0.98 }] },
  // The landing's .cardBtn: Archivo 800 at 15 in tracked capitals.
  buttonText: { fontFamily: fonts.archivo, fontSize: 15, letterSpacing: 1.5, textTransform: "uppercase" },
});
