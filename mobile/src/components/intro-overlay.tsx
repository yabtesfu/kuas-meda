import { useEffect, useState } from "react";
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
import Svg, { Circle, ClipPath, Defs, G, Line, LinearGradient, Polygon, Rect, Stop } from "react-native-svg";

import { BRAND } from "@/components/brand";
import { EASE, EASE_IN_OUT, INTRO, startIntro } from "@/lib/motion";
import { fonts, useColors } from "@/theme";

const SIZE = 150;
const WORD = 40;
const WORD_LINE = 48;
const GAP = 20;
// Perimeter of the 26 by 19 pitch with 4.5 corners, and the halfway line.
const PITCH = 2 * (26 + 19) - 8 * 4.5 + 2 * Math.PI * 4.5;
const HALFWAY = 19;

const AnimatedRect = Animated.createAnimatedComponent(Rect);
const AnimatedLine = Animated.createAnimatedComponent(Line);

/**
 * The website's logo intro, played over the app on every cold start: the pin pops, the pitch
 * draws, the ball lands and the name rises, then the lockup flies into the BrandBar at the top
 * left while the screen underneath is uncovered.
 */
export function IntroOverlay({ onDone, onPhoto }: { onDone: () => void; onPhoto?: boolean }) {
  const c = useColors();
  const insets = useSafeAreaInsets();
  const reduced = useReducedMotion();
  useState(startIntro);
  const [box, setBox] = useState<{ w: number; h: number } | null>(null);
  const [wordWidth, setWordWidth] = useState(0);

  const pin = useSharedValue(0);
  const draw = useSharedValue(0);
  const ball = useSharedValue(0);
  const word = useSharedValue(0);
  const fly = useSharedValue(0);
  const cover = useSharedValue(1);

  useEffect(() => {
    if (reduced) {
      pin.set(withTiming(1, { duration: 450 }));
      draw.set(withDelay(200, withTiming(1, { duration: 550 })));
      ball.set(withDelay(650, withTiming(1, { duration: 350 })));
      word.set(withDelay(750, withTiming(1, { duration: 450 })));
    } else {
      pin.set(withSequence(withTiming(1.12, { duration: 480, easing: EASE }), withTiming(1, { duration: 220, easing: EASE })));
      draw.set(withDelay(340, withTiming(1, { duration: 640, easing: EASE })));
      ball.set(withDelay(840, withSequence(withTiming(1.3, { duration: 280, easing: EASE }), withTiming(1, { duration: 220 }))));
      word.set(withDelay(980, withTiming(1, { duration: 620, easing: EASE })));
      fly.set(withDelay(INTRO.fly, withTiming(1, { duration: INTRO.flyMs, easing: EASE_IN_OUT })));
    }
    cover.set(withDelay(INTRO.reveal, withTiming(0, { duration: INTRO.revealMs, easing: EASE })));
    const timer = setTimeout(onDone, INTRO.end);
    return () => clearTimeout(timer);
  }, [reduced, pin, draw, ball, word, fly, cover, onDone]);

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
  const wordFly = useAnimatedStyle(() => {
    const f = fly.get();
    return {
      opacity: reduced ? cover.get() : 1,
      transform: [
        { translateX: (wordTo.x - wordFrom.x) * f },
        { translateY: (wordTo.y - wordFrom.y) * f },
        { scale: 1 + (wordScale - 1) * f },
      ],
    };
  });
  const pinStyle = useAnimatedStyle(() => ({
    opacity: Math.min(1, pin.get() * 3),
    transform: [{ scale: reduced ? 1 : 0.5 + pin.get() * 0.5 }],
  }));
  const ballStyle = useAnimatedStyle(() => ({
    opacity: Math.min(1, ball.get() * 3),
    transform: [{ scale: reduced ? 1 : 0.4 + ball.get() * 0.6 }],
  }));
  const wordRise = useAnimatedStyle(() => ({
    opacity: word.get(),
    transform: [{ translateY: reduced ? 0 : (1 - word.get()) * 16 }],
  }));
  // On the welcome slides the BrandBar's name is white, so the flying name turns white on the way.
  const kuasColor = useAnimatedStyle(() => ({
    color: onPhoto ? interpolateColor(fly.get(), [0, 1], [c.ink, "#ffffff"]) : c.ink,
  }));
  const medaColor = useAnimatedStyle(() => ({
    color: onPhoto ? interpolateColor(fly.get(), [0, 1], [c.accentInk, "#4ade80"]) : c.accentInk,
  }));
  const pitchProps = useAnimatedProps(() => ({ strokeDashoffset: PITCH * (1 - draw.get()) }));
  const halfwayProps = useAnimatedProps(() => ({ strokeDashoffset: HALFWAY * (1 - draw.get()) }));

  const onLayout = (e: LayoutChangeEvent) => setBox({ w: e.nativeEvent.layout.width, h: e.nativeEvent.layout.height });

  return (
    <View style={StyleSheet.absoluteFill} pointerEvents="none" onLayout={onLayout} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
      <Animated.View style={[StyleSheet.absoluteFill, { backgroundColor: c.canvas }, backdrop]} />
      {box && (
        <View style={[styles.column, { top }]}>
          <Animated.View style={[styles.mark, markStyle]}>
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
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  column: { position: "absolute", left: 0, right: 0, alignItems: "center", gap: GAP },
  mark: { width: SIZE, height: SIZE },
  // The pin and the ball grow from their own centres, not the square's.
  pinOrigin: { transformOrigin: "50% 50.8%" },
  ballOrigin: { transformOrigin: "50% 40.6%" },
  wordBox: { height: WORD_LINE, justifyContent: "center" },
  wordRow: { flexDirection: "row" },
  word: { fontFamily: fonts.bold, fontSize: WORD, lineHeight: WORD_LINE, letterSpacing: -0.8 },
});
