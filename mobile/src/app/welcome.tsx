import AsyncStorage from "@react-native-async-storage/async-storage";
import { router } from "expo-router";
import { StatusBar } from "expo-status-bar";
import { useEffect, useState } from "react";
import { Pressable, StyleSheet, Text, View, useWindowDimensions } from "react-native";
import Animated, {
  FadeIn,
  FadeOut,
  interpolate,
  useAnimatedRef,
  useAnimatedScrollHandler,
  useAnimatedStyle,
  useSharedValue,
  type SharedValue,
} from "react-native-reanimated";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { LogoReveal } from "@/components/logo-reveal";
import { PHOTOS, PhotoButton, PhotoStage } from "@/components/photo-stage";
import { useArea } from "@/lib/area";
import { displayCase, fonts, space, useColors } from "@/theme";

const SEEN_KEY = "km-intro-seen";
const LOGO_MS = 2300;

const SLIDES = [
  {
    photo: PHOTOS.bibs,
    title: "Skip the queue",
    lead: "See which pitches in Addis Ababa are open and book an hour in a few taps.",
  },
  {
    photo: PHOTOS.circle,
    title: "Play with people who show up",
    lead: "Join a group that needs players. Every player's reliability is on their profile, so games start on time.",
  },
];

export default function Welcome() {
  const c = useColors();
  const [phase, setPhase] = useState<"logo" | "slides">("logo");
  const [seen, setSeen] = useState<boolean | null>(null);

  useEffect(() => {
    AsyncStorage.getItem(SEEN_KEY)
      .then((v) => setSeen(v === "1"))
      .catch(() => setSeen(false));
    const timer = setTimeout(() => setPhase("slides"), LOGO_MS);
    return () => clearTimeout(timer);
  }, []);

  if (phase === "logo" || seen === null) {
    return (
      <Animated.View exiting={FadeOut.duration(250)} style={[styles.logoStage, { backgroundColor: c.canvas }]}>
        <LogoReveal />
      </Animated.View>
    );
  }
  return <Slides startAt={seen ? SLIDES.length - 1 : 0} />;
}

function Slides({ startAt }: { startAt: number }) {
  const { width } = useWindowDimensions();
  const insets = useSafeAreaInsets();
  const [area] = useArea();
  const pager = useAnimatedRef<Animated.ScrollView>();
  const x = useSharedValue(startAt * width);
  const [page, setPage] = useState(startAt);
  const last = page === SLIDES.length - 1;

  useEffect(() => {
    if (last) AsyncStorage.setItem(SEEN_KEY, "1").catch(() => {});
  }, [last]);

  const onScroll = useAnimatedScrollHandler((e) => {
    x.set(e.contentOffset.x);
  });

  const goTo = (i: number) => {
    pager.current?.scrollTo({ x: i * width, animated: true });
    setPage(i);
  };

  return (
    <Animated.View entering={FadeIn.duration(450)} style={styles.screen}>
      <StatusBar style="light" />
      <Animated.ScrollView
        ref={pager}
        horizontal
        pagingEnabled
        bounces={false}
        showsHorizontalScrollIndicator={false}
        contentOffset={{ x: startAt * width, y: 0 }}
        onLayout={() => startAt && pager.current?.scrollTo({ x: startAt * width, animated: false })}
        onScroll={onScroll}
        scrollEventThrottle={16}
        onMomentumScrollEnd={(e) => setPage(Math.round(e.nativeEvent.contentOffset.x / width))}>
        {SLIDES.map((slide, i) => (
          <Slide key={slide.title} index={i} x={x} width={width} slide={slide} bottom={insets.bottom} />
        ))}
      </Animated.ScrollView>

      <View style={[styles.top, { paddingTop: insets.top + 6 }]} pointerEvents="box-none">
        <Text style={styles.wordmark}>
          Kuas<Text style={{ color: "#4ade80" }}>Meda</Text>
        </Text>
        <Pressable
          onPress={() => (last ? router.push("/support") : goTo(SLIDES.length - 1))}
          accessibilityRole="button"
          hitSlop={12}>
          <Text style={styles.topLink}>{last ? "Help" : "Skip"}</Text>
        </Pressable>
      </View>

      <View style={[styles.controls, { paddingBottom: insets.bottom + space.md }]}>
        <View style={styles.dashes}>
          {SLIDES.map((slide, i) => (
            <Dash key={slide.title} index={i} x={x} width={width} />
          ))}
        </View>
        {last ? (
          <>
            <PhotoButton label="Create account" kind="green" onPress={() => router.push("/signup")} />
            <PhotoButton label="Log in" kind="ghost" onPress={() => router.push("/login")} />
            <Pressable
              onPress={() => router.push(area ? "/fields" : "/area")}
              accessibilityRole="button"
              style={styles.browse}
              hitSlop={8}>
              <Text style={styles.browseText}>Look around first</Text>
            </Pressable>
          </>
        ) : (
          <PhotoButton label="Continue" onPress={() => goTo(page + 1)} />
        )}
      </View>
    </Animated.View>
  );
}

function Slide({
  slide,
  index,
  x,
  width,
  bottom,
}: {
  slide: (typeof SLIDES)[number];
  index: number;
  x: SharedValue<number>;
  width: number;
  bottom: number;
}) {
  // The photo drifts a tenth of a page behind the swipe; it is drawn a fifth wider so no edge shows.
  const photoStyle = useAnimatedStyle(() => ({
    transform: [{ translateX: (x.get() - index * width) * 0.1 }],
  }));
  return (
    <View style={[styles.page, { width }]}>
      <Animated.View style={[styles.photo, { width: width * 1.2, left: -width * 0.1 }, photoStyle]}>
        <PhotoStage source={slide.photo} />
      </Animated.View>
      <View style={[styles.copy, { paddingBottom: bottom + 222 }]}>
        <Text style={styles.title}>{displayCase(slide.title)}</Text>
        <Text style={styles.lead}>{slide.lead}</Text>
      </View>
    </View>
  );
}

function Dash({ index, x, width }: { index: number; x: SharedValue<number>; width: number }) {
  const style = useAnimatedStyle(() => {
    const on = interpolate(x.get(), [(index - 1) * width, index * width, (index + 1) * width], [0, 1, 0], "clamp");
    return { opacity: 0.35 + on * 0.65, transform: [{ scaleX: 0.4 + on * 0.6 }] };
  });
  return <Animated.View style={[styles.dash, style]} />;
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: "#04080f" },
  logoStage: { flex: 1, alignItems: "center", justifyContent: "center" },
  page: { flex: 1, overflow: "hidden", justifyContent: "flex-end" },
  photo: { position: "absolute", top: 0, bottom: 0 },
  copy: { paddingHorizontal: 24, gap: 14 },
  // Anton's line height stays above its size, or iOS clips the capitals and the dot on İ.
  title: { fontFamily: fonts.display, fontSize: 58, lineHeight: 66, paddingTop: 4, color: "#ffffff", letterSpacing: 0.3 },
  lead: { fontFamily: fonts.regular, fontSize: 16, lineHeight: 23, color: "rgba(255, 255, 255, 0.86)", maxWidth: 340 },
  top: {
    position: "absolute",
    top: 0,
    left: 0,
    right: 0,
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    paddingHorizontal: 24,
  },
  wordmark: { fontFamily: fonts.bold, fontSize: 19, letterSpacing: -0.3, color: "#ffffff" },
  topLink: { fontFamily: fonts.semibold, fontSize: 15, color: "#ffffff" },
  controls: { position: "absolute", left: 0, right: 0, bottom: 0, paddingHorizontal: 24, gap: 12 },
  dashes: { flexDirection: "row", gap: 6, marginBottom: 10 },
  dash: { width: 26, height: 4, borderRadius: 2, backgroundColor: "#ffffff", transformOrigin: "left center" },
  browse: { alignSelf: "center", paddingVertical: 8 },
  browseText: { fontFamily: fonts.semibold, fontSize: 14.5, color: "rgba(255, 255, 255, 0.86)" },
});
