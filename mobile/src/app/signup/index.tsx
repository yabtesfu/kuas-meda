import * as Haptics from "expo-haptics";
import { router } from "expo-router";
import { StatusBar } from "expo-status-bar";
import { ChevronLeft } from "lucide-react-native";
import { useState } from "react";
import { Platform, Pressable, StyleSheet, Text, View } from "react-native";
import Animated, {
  interpolate,
  useAnimatedRef,
  useAnimatedReaction,
  useAnimatedScrollHandler,
  useAnimatedStyle,
  useSharedValue,
  type SharedValue,
} from "react-native-reanimated";
import { scheduleOnRN } from "react-native-worklets";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { PHOTOS, PhotoButton, PhotoStage, Steps } from "@/components/photo-stage";
import { MIN_AGE } from "@/lib/signup";
import { displayCase, fonts } from "@/theme";

const ROW = 64;
const VISIBLE = 5;
const FIRST = 10;
const AGES = Array.from({ length: 71 }, (_, i) => FIRST + i);
const START = 18;

export default function AgeStep() {
  const insets = useSafeAreaInsets();
  const wheel = useAnimatedRef<Animated.ScrollView>();
  const y = useSharedValue((START - FIRST) * ROW);
  const [age, setAge] = useState(START);
  const young = age < MIN_AGE;

  const onScroll = useAnimatedScrollHandler((e) => {
    y.set(e.contentOffset.y);
  });

  const tick = (index: number) => {
    setAge(FIRST + index);
    if (Platform.OS !== "web") Haptics.selectionAsync();
  };

  useAnimatedReaction(
    () => Math.round(y.get() / ROW),
    (index, previous) => {
      if (previous !== null && index !== previous && index >= 0 && index < AGES.length) scheduleOnRN(tick, index);
    },
  );

  return (
    <View style={styles.screen}>
      <StatusBar style="light" />
      <PhotoStage source={PHOTOS.warmup} />

      <View style={[styles.top, { paddingTop: insets.top + 4 }]}>
        <Pressable onPress={() => router.back()} accessibilityRole="button" accessibilityLabel="Back" hitSlop={12}>
          <ChevronLeft size={26} color="#ffffff" strokeWidth={2.2} />
        </Pressable>
        <Steps at={1} />
        <View style={styles.topSpacer} />
      </View>

      <View style={styles.body}>
        <Text style={styles.title}>{displayCase("What's your age?")}</Text>
        <Text style={styles.lead}>
          {young
            ? `Kuas Meda is for players ${MIN_AGE} and over. Below ${MIN_AGE}, the law asks for a parent's consent, which the app can't take yet.`
            : "Scroll to your age. Groups use it to keep games fair."}
        </Text>

        <View style={styles.wheel}>
          <View style={styles.band} pointerEvents="none" />
          <Animated.ScrollView
            ref={wheel}
            onLayout={() => wheel.current?.scrollTo({ y: (START - FIRST) * ROW, animated: false })}
            style={{ height: ROW * VISIBLE }}
            contentContainerStyle={{ paddingVertical: ROW * 2 }}
            contentOffset={{ x: 0, y: (START - FIRST) * ROW }}
            snapToInterval={ROW}
            decelerationRate="fast"
            showsVerticalScrollIndicator={false}
            onScroll={onScroll}
            scrollEventThrottle={16}
            accessibilityLabel={`Age, ${age}`}>
            {AGES.map((n, i) => (
              <Age key={n} value={n} index={i} y={y} />
            ))}
          </Animated.ScrollView>
          <Text style={styles.unit} pointerEvents="none">
            years
          </Text>
        </View>
      </View>

      <View style={[styles.foot, { paddingBottom: insets.bottom + 16 }]}>
        <PhotoButton
          label="Next"
          disabled={young}
          onPress={() => router.push({ pathname: "/signup/details", params: { age: String(age) } })}
        />
      </View>
    </View>
  );
}

function Age({ value, index, y }: { value: number; index: number; y: SharedValue<number> }) {
  const style = useAnimatedStyle(() => {
    const d = Math.abs(y.get() / ROW - index);
    return {
      opacity: interpolate(d, [0, 1, 2.5], [1, 0.42, 0.12], "clamp"),
      transform: [{ scale: interpolate(d, [0, 1, 2], [1, 0.62, 0.5], "clamp") }],
    };
  });
  return (
    <View style={styles.row}>
      <Animated.Text style={[styles.age, style]}>{value}</Animated.Text>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: "#04080f" },
  top: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", paddingHorizontal: 16 },
  topSpacer: { width: 26 },
  body: { flex: 1, justifyContent: "center", paddingHorizontal: 24, gap: 14 },
  title: { fontFamily: fonts.display, fontSize: 52, lineHeight: 60, paddingTop: 4, color: "#ffffff" },
  lead: { fontFamily: fonts.regular, fontSize: 15.5, lineHeight: 22, color: "rgba(255, 255, 255, 0.86)", maxWidth: 330 },
  wheel: { marginTop: 8, flexDirection: "row", alignItems: "center" },
  band: {
    position: "absolute",
    left: 0,
    right: 0,
    top: ROW * 2,
    height: ROW,
    borderTopWidth: 1,
    borderBottomWidth: 1,
    borderColor: "rgba(255, 255, 255, 0.22)",
  },
  row: { height: ROW, justifyContent: "center" },
  age: { fontFamily: fonts.display, fontSize: 48, lineHeight: 60, color: "#ffffff", width: 110, transformOrigin: "left center" },
  unit: { position: "absolute", left: 118, fontFamily: fonts.semibold, fontSize: 16, color: "rgba(255, 255, 255, 0.8)" },
  foot: { paddingHorizontal: 24 },
});
