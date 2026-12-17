import { Easing } from "react-native-reanimated";

// The house ease, cubic-bezier(0.16, 1, 0.3, 1), and a stronger curve for movement on screen.
export const EASE = Easing.bezier(0.16, 1, 0.3, 1);
export const EASE_IN_OUT = Easing.bezier(0.77, 0, 0.175, 1);

// The cold start intro, in milliseconds from its start: the website's touch timing
// (app/globals.css .km-intro--touch, 3.8s), holding the full logo before it flies.
export const INTRO = { fly: 2880, flyMs: 900, reveal: 3040, revealMs: 760, end: 3800 };

// The native splash fades out for this long, and the intro starts as it clears.
export const SPLASH_FADE = 220;

let startedAt = 0;
const waiting = new Set<() => void>();

/**
 * Sets the intro's clock to start `lead` ms from now. Called once the overlay is laid out on
 * screen, which on a phone can be well after it mounts, then releases whatever waits on it.
 */
export function startIntro(lead = 0) {
  startedAt = Date.now() + lead;
  waiting.forEach((run) => run());
  waiting.clear();
}

/** Runs `run` once the intro's clock is set, at once if it already is. Returns a cancel. */
export function whenIntroStarts(run: () => void) {
  if (startedAt) {
    run();
    return () => {};
  }
  waiting.add(run);
  return () => {
    waiting.delete(run);
  };
}

/** Milliseconds from now until `ms` into the intro; 0 once that moment has passed. */
export function introAt(ms: number) {
  return Math.max(0, startedAt + ms - Date.now());
}

/** Time until the intro starts uncovering the screen, plus `offset`; just `offset` once it has. */
export function afterIntro(offset = 0) {
  return introAt(INTRO.reveal) + offset;
}

/** Time until the flying lockup reaches the BrandBar; 0 once it has. */
export function untilLanding() {
  return introAt(INTRO.fly + INTRO.flyMs);
}
