import type { MotionPlan } from "./motion";

/** Options for custom G/G6 shapes that animate through `shape.animate()`. */
export function g6KeyframeMotion(plan: MotionPlan) {
  return {
    duration: plan.durationMs,
    easing: plan.easing.g6,
    fill: "both" as const,
  };
}
