import { useEffect } from "react";
import { StyleSheet, Text, View } from "react-native";
import Animated, {
  Easing,
  useAnimatedProps,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withDelay,
  withSequence,
  withTiming,
} from "react-native-reanimated";
import Svg, { Circle, ClipPath, Defs, G, Line, LinearGradient, Polygon, Rect, Stop } from "react-native-svg";

import { fonts, useColors } from "@/theme";

const SIZE = 150;
const EASE_OUT = Easing.bezier(0.23, 1, 0.32, 1);
// Perimeter of the 26 by 19 pitch with 4.5 corners, and the halfway line.
const PITCH = 2 * (26 + 19) - 8 * 4.5 + 2 * Math.PI * 4.5;
const HALFWAY = 19;

const AnimatedRect = Animated.createAnimatedComponent(Rect);
const AnimatedLine = Animated.createAnimatedComponent(Line);

/** The website's logo intro: the pin pops, the pitch draws, the ball lands, the name rises. */
export function LogoReveal() {
  const c = useColors();
  const reduced = useReducedMotion();
  const pin = useSharedValue(0);
  const draw = useSharedValue(0);
  const ball = useSharedValue(0);
  const word = useSharedValue(0);

  useEffect(() => {
    if (reduced) {
      pin.set(withTiming(1, { duration: 500 }));
      draw.set(withDelay(250, withTiming(1, { duration: 600 })));
      ball.set(withDelay(800, withTiming(1, { duration: 400 })));
      word.set(withDelay(900, withTiming(1, { duration: 500 })));
      return;
    }
    pin.set(withSequence(withTiming(1.12, { duration: 490, easing: EASE_OUT }), withTiming(1, { duration: 210 })));
    draw.set(withDelay(350, withTiming(1, { duration: 650, easing: EASE_OUT })));
    ball.set(
      withDelay(850, withSequence(withTiming(1.3, { duration: 300, easing: EASE_OUT }), withTiming(1, { duration: 200 }))),
    );
    word.set(withDelay(1000, withTiming(1, { duration: 600, easing: EASE_OUT })));
  }, [reduced, pin, draw, ball, word]);

  const pinStyle = useAnimatedStyle(() => ({
    opacity: Math.min(1, pin.get() * 3),
    transform: [{ scale: reduced ? 1 : 0.5 + pin.get() * 0.5 }],
  }));
  const ballStyle = useAnimatedStyle(() => ({
    opacity: Math.min(1, ball.get() * 3),
    transform: [{ scale: reduced ? 1 : 0.4 + ball.get() * 0.6 }],
  }));
  const wordStyle = useAnimatedStyle(() => ({
    opacity: word.get(),
    transform: [{ translateY: reduced ? 0 : (1 - word.get()) * 16 }],
  }));
  const pitchProps = useAnimatedProps(() => ({ strokeDashoffset: PITCH * (1 - draw.get()) }));
  const halfwayProps = useAnimatedProps(() => ({ strokeDashoffset: HALFWAY * (1 - draw.get()) }));

  return (
    <View style={styles.lockup} accessible accessibilityRole="image" accessibilityLabel="Kuas Meda">
      <View style={styles.mark}>
        <Animated.View style={[StyleSheet.absoluteFill, styles.pinOrigin, pinStyle]}>
          <Svg width={SIZE} height={SIZE} viewBox="0 0 64 64">
            <Defs>
              <LinearGradient id="pin" x1="0" y1="0" x2="0" y2="1">
                <Stop offset="0" stopColor="#3cc177" />
                <Stop offset="1" stopColor="#178a49" />
              </LinearGradient>
              <ClipPath id="pinClip">
                <Circle cx="32" cy="26" r="19" />
                <Polygon points="17.5,37 46.5,37 32,58" />
              </ClipPath>
            </Defs>
            <Circle cx="32" cy="26" r="19" fill="url(#pin)" />
            <Polygon points="17.5,37 46.5,37 32,58" fill="#178a49" />
            <G clipPath="url(#pinClip)" fill="#ffffff" opacity={0.08}>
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
      </View>
      <Animated.View style={wordStyle}>
        <Text style={[styles.word, { color: c.ink }]}>
          Kuas<Text style={{ color: c.accentInk }}>Meda</Text>
        </Text>
      </Animated.View>
    </View>
  );
}

const styles = StyleSheet.create({
  lockup: { alignItems: "center", gap: 20 },
  mark: { width: SIZE, height: SIZE },
  // The pin and the ball grow from their own centres, not the square's.
  pinOrigin: { transformOrigin: "50% 50.8%" },
  ballOrigin: { transformOrigin: "50% 40.6%" },
  word: { fontFamily: fonts.bold, fontSize: 40, lineHeight: 48, letterSpacing: -0.8 },
});
