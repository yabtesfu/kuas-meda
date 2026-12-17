import * as SplashScreen from "expo-splash-screen";
import { useEffect, useRef, useState } from "react";
import { StyleSheet, View, type LayoutChangeEvent } from "react-native";
import Animated, {
  interpolateColor,
  useAnimatedProps,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withDelay,
  withSequence,
  withTiming,
} from "react-native-reanimated";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import Svg, { Circle, ClipPath, Defs, G, Line, LinearGradient, Polygon, RadialGradient, Rect, Stop } from "react-native-svg";

import { BRAND } from "@/components/brand";
import { EASE, EASE_IN_OUT, INTRO, introAt, SPLASH_FADE, startIntro } from "@/lib/motion";
import { fonts, photo, useColors } from "@/theme";

const SIZE = 150;
// The website sets the name at clamp(34px, 8vw, 46px), which is 34 on a phone.
const WORD = 34;
const WORD_LINE = 40;
const GAP = 20;
// Perimeter of the 26 by 19 pitch with 4.5 corners, and the halfway line.
const PITCH = 2 * (26 + 19) - 8 * 4.5 + 2 * Math.PI * 4.5;
const HALFWAY = 19;
// The website's drop-shadow(0 18px 28px rgba(22, 163, 74, 0.2)) under the pin, drawn as a halo.
const GLOW = 260;
const GLOW_DROP = 18;

const AnimatedRect = Animated.createAnimatedComponent(Rect);
const AnimatedLine = Animated.createAnimatedComponent(Line);

/**
 * The website's logo intro, played over the app on every cold start: the pin pops, the pitch
 * draws, the ball lands and the name rises, then the lockup flies into the BrandBar at the top
 * left while the screen underneath is uncovered.
 */
export function IntroOverlay({ onDone, onPhoto, markOnly }: { onDone: () => void; onPhoto?: boolean; markOnly?: boolean }) {
  const c = useColors();
  const insets = useSafeAreaInsets();
  const reduced = useReducedMotion();
  const [playing, setPlaying] = useState(false);
  const begun = useRef(false);
  const [box, setBox] = useState<{ w: number; h: number } | null>(null);
  const [wordWidth, setWordWidth] = useState(0);

  const pin = useSharedValue(0);
  const draw = useSharedValue(0);
  const ball = useSharedValue(0);
  const word = useSharedValue(0);
  const fly = useSharedValue(0);
  const cover = useSharedValue(1);

  // Delays count from the intro's start as startIntro set it, not from this effect.
  useEffect(() => {
    if (!playing) return;
    if (reduced) {
      pin.set(withDelay(introAt(0), withTiming(1, { duration: 450 })));
      draw.set(withDelay(introAt(200), withTiming(1, { duration: 550 })));
      ball.set(withDelay(introAt(650), withTiming(1, { duration: 350 })));
      word.set(withDelay(introAt(750), withTiming(1, { duration: 450 })));
    } else {
      pin.set(withDelay(introAt(0), withSequence(withTiming(1.12, { duration: 490, easing: EASE }), withTiming(1, { duration: 210, easing: EASE }))));
      draw.set(withDelay(introAt(340), withTiming(1, { duration: 640, easing: EASE })));
      ball.set(withDelay(introAt(850), withSequence(withTiming(1.35, { duration: 300, easing: EASE }), withTiming(1, { duration: 200 }))));
      word.set(withDelay(introAt(1000), withTiming(1, { duration: 600, easing: EASE })));
      fly.set(withDelay(introAt(INTRO.fly), withTiming(1, { duration: INTRO.flyMs, easing: EASE_IN_OUT })));
    }
    cover.set(withDelay(introAt(INTRO.reveal), withTiming(0, { duration: INTRO.revealMs, easing: EASE })));
    const timer = setTimeout(onDone, introAt(INTRO.end));
    return () => clearTimeout(timer);
  }, [playing, reduced, pin, draw, ball, word, fly, cover, onDone]);

  // Centres of the mark and the name in the column, and where the BrandBar draws them.
  const w = box?.w ?? 0;
  const h = box?.h ?? 0;
  const top = h / 2 - (SIZE + GAP + WORD_LINE) / 2;
  const markFrom = { x: w / 2, y: top + SIZE / 2 };
  const wordFrom = { x: w / 2, y: top + SIZE + GAP + WORD_LINE / 2 };
  const barY = insets.top + BRAND.top + BRAND.mark / 2;
  const markTo = { x: BRAND.left + BRAND.mark / 2, y: barY };
  const wordScale = BRAND.word / WORD;
  const wordTo = { x: BRAND.left + BRAND.mark + BRAND.gap + (wordWidth * wordScale) / 2, y: barY };

  const backdrop = useAnimatedStyle(() => ({ opacity: cover.get() }));
  const markStyle = useAnimatedStyle(() => {
    const f = fly.get();
    return {
      opacity: reduced ? cover.get() : 1,
      transform: [
        { translateX: (markTo.x - markFrom.x) * f },
        { translateY: (markTo.y - markFrom.y) * f },
        { scale: 1 + (BRAND.mark / SIZE - 1) * f },
      ],
    };
  });
  // Where the BrandBar shows only the pin, the name fades out in the first half of the flight.
  const wordFly = useAnimatedStyle(() => {
    const f = fly.get();
    return {
      opacity: (reduced ? cover.get() : 1) * (markOnly ? Math.max(0, 1 - f * 2) : 1),
      transform: [
        { translateX: (wordTo.x - wordFrom.x) * f },
        { translateY: (wordTo.y - wordFrom.y) * f },
        { scale: 1 + (wordScale - 1) * f },
      ],
    };
  });
  const pinStyle = useAnimatedStyle(() => ({
    opacity: Math.min(1, pin.get() * 3),
    transform: [{ scale: reduced ? 0.92 + pin.get() * 0.08 : pin.get() }],
  }));
  // The BrandBar's mark has no halo, so it fades on the way there.
  const glowStyle = useAnimatedStyle(() => ({
    opacity: Math.min(1, pin.get() * 2) * (1 - fly.get()) * (reduced ? cover.get() : 1),
    transform: [{ scale: reduced ? 1 : pin.get() }],
  }));
  const ballStyle = useAnimatedStyle(() => ({
    opacity: Math.min(1, ball.get() * 3),
    transform: [{ scale: reduced ? 0.9 + ball.get() * 0.1 : ball.get() }],
  }));
  const wordRise = useAnimatedStyle(() => ({
    opacity: word.get(),
    transform: [{ translateY: reduced ? 0 : (1 - word.get()) * 16 }],
  }));
  // Over Home's photo the BrandBar's name is white, so the flying name turns white on the way.
  const kuasColor = useAnimatedStyle(() => ({
    color: onPhoto ? interpolateColor(fly.get(), [0, 1], [c.ink, photo.ink]) : c.ink,
  }));
  const medaColor = useAnimatedStyle(() => ({
    color: onPhoto ? interpolateColor(fly.get(), [0, 1], [c.accentInk, photo.glow]) : c.accentInk,
  }));
  const pitchProps = useAnimatedProps(() => ({ strokeDashoffset: PITCH * (1 - draw.get()) }));
  const halfwayProps = useAnimatedProps(() => ({ strokeDashoffset: HALFWAY * (1 - draw.get()) }));

  // The first layout means the overlay is on screen with its logo still at scale 0, so the
  // native splash can go and the clock can start as its fade clears.
  const onLayout = (e: LayoutChangeEvent) => {
    setBox({ w: e.nativeEvent.layout.width, h: e.nativeEvent.layout.height });
    if (begun.current) return;
    begun.current = true;
    SplashScreen.hideAsync().catch(() => {});
    startIntro(SPLASH_FADE);
    setPlaying(true);
  };

  return (
    <View style={StyleSheet.absoluteFill} pointerEvents="none" onLayout={onLayout} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
      <Animated.View style={[StyleSheet.absoluteFill, { backgroundColor: c.canvas }, backdrop]} />
      <View style={styles.center}>
        <View style={styles.column}>
          <Animated.View style={[styles.mark, markStyle]}>
            <Animated.View style={[styles.glow, glowStyle]}>
              <Svg width={GLOW} height={GLOW}>
                <Defs>
                  <RadialGradient id="introGlow" cx="50%" cy="50%" r="50%">
                    <Stop offset="0" stopColor="#16a34a" stopOpacity={0.26} />
                    <Stop offset="0.45" stopColor="#16a34a" stopOpacity={0.1} />
                    <Stop offset="1" stopColor="#16a34a" stopOpacity={0} />
                  </RadialGradient>
                </Defs>
                <Circle cx={GLOW / 2} cy={GLOW / 2} r={GLOW / 2} fill="url(#introGlow)" />
              </Svg>
            </Animated.View>
            <Animated.View style={[StyleSheet.absoluteFill, styles.pinOrigin, pinStyle]}>
              <Svg width={SIZE} height={SIZE} viewBox="0 0 64 64">
                <Defs>
                  <LinearGradient id="introPin" x1="0" y1="0" x2="0" y2="1">
                    <Stop offset="0" stopColor="#3cc177" />
                    <Stop offset="1" stopColor="#178a49" />
                  </LinearGradient>
                  <ClipPath id="introClip">
                    <Circle cx="32" cy="26" r="19" />
                    <Polygon points="17.5,37 46.5,37 32,58" />
                  </ClipPath>
                </Defs>
                <Circle cx="32" cy="26" r="19" fill="url(#introPin)" />
                <Polygon points="17.5,37 46.5,37 32,58" fill="#178a49" />
                <G clipPath="url(#introClip)" fill="#ffffff" opacity={0.08}>
                  <Rect x="13" y="0" width="6" height="64" />
                  <Rect x="25" y="0" width="6" height="64" />
                  <Rect x="37" y="0" width="6" height="64" />
                </G>
              </Svg>
            </Animated.View>
            <Svg width={SIZE} height={SIZE} viewBox="0 0 64 64" style={StyleSheet.absoluteFill}>
              <AnimatedRect
                x="19"
                y="16.5"
                width="26"
                height="19"
                rx="4.5"
                fill="none"
                stroke="#ffffff"
                strokeWidth={3.4}
                strokeDasharray={[PITCH, PITCH]}
                animatedProps={pitchProps}
              />
              <AnimatedLine
                x1="32"
                y1="16.5"
                x2="32"
                y2="35.5"
                stroke="#ffffff"
                strokeWidth={3.4}
                strokeDasharray={[HALFWAY, HALFWAY]}
                animatedProps={halfwayProps}
              />
            </Svg>
            <Animated.View style={[StyleSheet.absoluteFill, styles.ballOrigin, ballStyle]}>
              <Svg width={SIZE} height={SIZE} viewBox="0 0 64 64">
                <Circle cx="32" cy="26" r="4.6" fill="#ffffff" />
                <Circle cx="32" cy="26" r="1.8" fill="#06121c" />
              </Svg>
            </Animated.View>
          </Animated.View>
          <Animated.View style={[styles.wordBox, wordFly]}>
            <Animated.View style={wordRise}>
              <View style={styles.wordRow} onLayout={(e) => setWordWidth(e.nativeEvent.layout.width)}>
                <Animated.Text style={[styles.word, kuasColor]}>Kuas</Animated.Text>
                <Animated.Text style={[styles.word, medaColor]}>Meda</Animated.Text>
              </View>
            </Animated.View>
          </Animated.View>
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  // Centred by flex so the logo is there from the first frame; `top` above gives the same point.
  center: { ...StyleSheet.absoluteFill, alignItems: "center", justifyContent: "center" },
  column: { alignItems: "center", gap: GAP },
  mark: { width: SIZE, height: SIZE },
  glow: {
    position: "absolute",
    left: (SIZE - GLOW) / 2,
    top: (SIZE - GLOW) / 2 + GLOW_DROP,
    width: GLOW,
    height: GLOW,
  },
  // The pin and the ball grow from their own centres, not the square's.
  pinOrigin: { transformOrigin: "50% 50.8%" },
  ballOrigin: { transformOrigin: "50% 40.6%" },
  wordBox: { height: WORD_LINE, justifyContent: "center" },
  wordRow: { flexDirection: "row" },
  word: { fontFamily: fonts.brand, fontSize: WORD, lineHeight: WORD_LINE, letterSpacing: -0.68 },
});
