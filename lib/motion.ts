import { flushSync } from "react-dom";

/** True when the person has asked their system for less motion. */
export function prefersReducedMotion() {
  return typeof window !== "undefined" && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
}

/**
 * Runs a state change that swaps what's on screen inside a view transition, so
 * the old view fades out and the new one settles in (styles in globals.css).
 * Where view transitions aren't supported, or motion is reduced, it just runs.
 */
export function withTransition(update: () => void) {
  if (typeof document === "undefined" || !document.startViewTransition || prefersReducedMotion()) {
    update();
    return;
  }
  document.startViewTransition(() => {
    flushSync(update);
  });
}
