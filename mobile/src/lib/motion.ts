import { Easing } from "react-native-reanimated";

// The house ease, cubic-bezier(0.16, 1, 0.3, 1), and a stronger curve for movement on screen.
export const EASE = Easing.bezier(0.16, 1, 0.3, 1);
export const EASE_IN_OUT = Easing.bezier(0.77, 0, 0.175, 1);

// The cold start intro, in milliseconds from when it mounts.
export const INTRO = { fly: 1700, flyMs: 680, reveal: 1820, revealMs: 520, end: 2480 };

let startedAt = 0;

export function startIntro() {
  startedAt = Date.now();
}

/** Time until the intro starts uncovering the screen, plus `offset`; just `offset` once it has. */
export function afterIntro(offset = 0) {
  return Math.max(0, startedAt + INTRO.reveal - Date.now()) + offset;
}

/** Time until the flying lockup reaches the BrandBar; 0 once it has. */
export function untilLanding() {
  return Math.max(0, startedAt + INTRO.fly + INTRO.flyMs - Date.now());
}
