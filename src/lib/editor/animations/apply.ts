export interface ApplyAnimationOptions {
  duration?: number;
  delay?: number;
  easing?: string;
  distance?: number;
  iterations?: string;
}

/**
 * Restarts any uploaded Buildora `bld-*` CSS animation on a live DOM node.
 * Mirrors the uploaded buildora-animations.js applyAnimation() helper safely in TS/React.
 */
export function restartBuildoraClassAnimation(
  element: HTMLElement | null,
  className: string,
  options: ApplyAnimationOptions = {}
): () => void {
  if (!element || !className) return () => {};
  element.classList.remove(className);
  // Trigger reflow so keyframe animation restarts cleanly from 0%
  void element.offsetWidth;
  if (options.duration !== undefined) {
    element.style.setProperty("--bld-duration", `${options.duration}ms`);
  }
  if (options.delay !== undefined) {
    element.style.setProperty("--bld-delay", `${options.delay}ms`);
  }
  if (options.easing !== undefined) {
    element.style.setProperty("--bld-ease", options.easing);
  }
  if (options.distance !== undefined) {
    element.style.setProperty("--bld-distance", `${options.distance}px`);
  }
  if (options.iterations !== undefined) {
    element.style.animationIterationCount = options.iterations;
  }
  element.classList.add(className);
  return () => element.classList.remove(className);
}
