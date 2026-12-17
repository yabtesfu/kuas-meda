import { useEffect, type ReactNode } from "react";
import type { StyleProp, ViewStyle } from "react-native";
import Animated, { useAnimatedStyle, useReducedMotion, useSharedValue, withDelay, withTiming } from "react-native-reanimated";

import { afterIntro, EASE, whenIntroStarts } from "@/lib/motion";

/** Fades its children up into place once the intro has uncovered the screen. */
export function Rise({
  delay = 0,
  distance = 22,
  style,
  children,
}: {
  delay?: number;
  distance?: number;
  style?: StyleProp<ViewStyle>;
  children: ReactNode;
}) {
  const reduced = useReducedMotion();
  const progress = useSharedValue(0);

  useEffect(
    () => whenIntroStarts(() => progress.set(withDelay(afterIntro(delay), withTiming(1, { duration: 700, easing: EASE })))),
    [progress, delay],
  );

  const animated = useAnimatedStyle(() => ({
    opacity: progress.get(),
    transform: [{ translateY: reduced ? 0 : (1 - progress.get()) * distance }],
  }));

  return <Animated.View style={[style, animated]}>{children}</Animated.View>;
}
