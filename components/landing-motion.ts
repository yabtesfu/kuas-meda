/**
 * Where an element's middle sits against the screen's: 1 at the bottom edge,
 * 0 centred, -1 at the top edge, clamped. Measured from layout rather than the
 * element's own box, so a transform written from it never feeds back.
 */
export function screenSpot(el: HTMLElement) {
  const top = (el.offsetParent?.getBoundingClientRect().top ?? 0) + el.offsetTop;
  const half = window.innerHeight / 2;
  return Math.max(-1, Math.min(1, (top + el.offsetHeight / 2 - half) / half));
}

/**
 * Scroll linked entrance: below the middle of the screen the element sits
 * lower, smaller and fainter, and it reaches its place a little before the
 * middle. Scrolling back down plays it in reverse. `lag` holds an element back
 * so a row of them arrives one after another; `travel` is how far below its
 * place it starts, in pixels.
 */
export function riseWithScroll(el: HTMLElement, spot: number, lag = 0, tilt = 0, travel = 110) {
  const t = Math.max(0, Math.min(1, (spot - 0.1) / 0.8 + lag));
  el.style.translate = `0 ${(t * travel).toFixed(1)}px`;
  el.style.scale = (1 - t * 0.07).toFixed(4);
  el.style.opacity = (1 - t * 0.65).toFixed(3);
  el.style.rotate = tilt ? `${(t * tilt).toFixed(2)}deg` : "";
}
