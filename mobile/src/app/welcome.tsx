import AsyncStorage from "@react-native-async-storage/async-storage";
import { router } from "expo-router";
import { StatusBar } from "expo-status-bar";
import { useEffect, useState } from "react";
import { Pressable, StyleSheet, Text, View, useWindowDimensions } from "react-native";
import Animated, {
  interpolate,
  useAnimatedRef,
  useAnimatedScrollHandler,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withDelay,
  withTiming,
  type SharedValue,
} from "react-native-reanimated";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { BrandBar } from "@/components/brand";
import { PHOTOS, PhotoButton, PhotoStage } from "@/components/photo-stage";
import { Rise } from "@/components/rise";
import { useArea } from "@/lib/area";
import { afterIntro, EASE } from "@/lib/motion";
import { displayCase, fonts } from "@/theme";

const SEEN_KEY = "km-intro-seen";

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
  const [seen, setSeen] = useState<boolean | null>(null);
  useEffect(() => {
    AsyncStorage.getItem(SEEN_KEY)
      .then((v) => setSeen(v === "1"))
      .catch(() => setSeen(false));
  }, []);
  if (seen === null) return <View style={styles.screen} />;
  return <Slides startAt={seen ? SLIDES.length - 1 : 0} />;
}

function Slides({ startAt }: { startAt: number }) {
  const { width } = useWindowDimensions();
  const insets = useSafeAreaInsets();
  const reduced = useReducedMotion();
  const [area] = useArea();
  const pager = useAnimatedRef<Animated.ScrollView>();
  const x = useSharedValue(startAt * width);
  // The photos settle from a slight zoom as the intro uncovers them.
  const settle = useSharedValue(reduced ? 1 : 0);
  const [page, setPage] = useState(startAt);
  const last = page === SLIDES.length - 1;

  useEffect(() => {
    settle.set(withDelay(afterIntro(-200), withTiming(1, { duration: 1600, easing: EASE })));
  }, [settle]);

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
    <View style={styles.screen}>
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
          <Slide key={slide.title} index={i} x={x} settle={settle} width={width} slide={slide} bottom={insets.bottom} />
        ))}
      </Animated.ScrollView>

      <View style={styles.top} pointerEvents="box-none">
        <BrandBar
          onPhoto
          right={
            <Rise delay={120}>
              <Pressable
                onPress={() => (last ? router.push("/support") : goTo(SLIDES.length - 1))}
                accessibilityRole="button"
                hitSlop={12}>
                <Text style={styles.topLink}>{last ? "Help" : "Skip"}</Text>
              </Pressable>
            </Rise>
          }
        />
      </View>

      <View style={[styles.controls, { paddingBottom: insets.bottom + 10 }]}>
        <Rise delay={260} style={styles.dashes}>
          {SLIDES.map((slide, i) => (
            <Dash key={slide.title} index={i} x={x} width={width} />
          ))}
        </Rise>
        <Rise delay={320} style={styles.buttons}>
          {last ? (
            <>
              <PhotoButton label="Create an account" kind="primary" onPress={() => router.push("/signup")} />
              <PhotoButton label="Log in" kind="dark" onPress={() => router.push("/login")} />
              <Pressable
                onPress={() => router.push(area ? "/fields" : "/area")}
                accessibilityRole="button"
                style={styles.browse}
                hitSlop={8}>
                <Text style={styles.browseText}>Look around first</Text>
              </Pressable>
            </>
          ) : (
            <PhotoButton label="Continue" kind="light" onPress={() => goTo(page + 1)} />
          )}
        </Rise>
      </View>
    </View>
  );
}

function Slide({
  slide,
  index,
  x,
  settle,
  width,
  bottom,
}: {
  slide: (typeof SLIDES)[number];
  index: number;
  x: SharedValue<number>;
  settle: SharedValue<number>;
  width: number;
  bottom: number;
}) {
  // The photo drifts a tenth of a page behind the swipe; it is drawn a fifth wider so no edge shows.
  const photoStyle = useAnimatedStyle(() => ({
    transform: [{ translateX: (x.get() - index * width) * 0.1 }, { scale: 1.08 - settle.get() * 0.08 }],
  }));
  const copyStyle = useAnimatedStyle(() => {
    const d = interpolate(x.get(), [(index - 1) * width, index * width, (index + 1) * width], [1, 0, -1], "clamp");
    return { opacity: 1 - Math.abs(d) * 0.9, transform: [{ translateX: d * 40 }] };
  });
  return (
    <View style={[styles.page, { width }]}>
      <Animated.View style={[styles.photo, { width: width * 1.2, left: -width * 0.1 }, photoStyle]}>
        <PhotoStage source={slide.photo} />
      </Animated.View>
      <Animated.View style={[styles.copy, { paddingBottom: bottom + 236 }, copyStyle]}>
        <Rise delay={80}>
          <Text style={styles.title}>{displayCase(slide.title)}</Text>
        </Rise>
        <Rise delay={190}>
          <Text style={styles.lead}>{slide.lead}</Text>
        </Rise>
      </Animated.View>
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
  page: { flex: 1, overflow: "hidden", justifyContent: "flex-end" },
  photo: { position: "absolute", top: 0, bottom: 0 },
  copy: { paddingHorizontal: 24, gap: 14 },
  // Anton's line height stays above its size, or iOS clips the capitals and the dot on İ.
  title: { fontFamily: fonts.display, fontSize: 58, lineHeight: 66, paddingTop: 4, color: "#ffffff", letterSpacing: 0.3 },
  lead: { fontFamily: fonts.regular, fontSize: 16, lineHeight: 23, color: "rgba(255, 255, 255, 0.86)", maxWidth: 340 },
  top: { position: "absolute", top: 0, left: 0, right: 0 },
  topLink: { fontFamily: fonts.semibold, fontSize: 15, color: "#ffffff" },
  controls: { position: "absolute", left: 0, right: 0, bottom: 0, paddingHorizontal: 20 },
  dashes: { flexDirection: "row", gap: 6, marginBottom: 18, paddingHorizontal: 4 },
  dash: { width: 26, height: 4, borderRadius: 2, backgroundColor: "#ffffff", transformOrigin: "left center" },
  buttons: { gap: 12 },
  browse: { alignSelf: "center", paddingVertical: 10 },
  browseText: { fontFamily: fonts.semibold, fontSize: 16, color: "#ffffff" },
});
