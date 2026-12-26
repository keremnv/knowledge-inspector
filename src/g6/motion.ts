/** KI's motion plans in AntV G's words. */
import { ABSORB_CURVE, DEFAULT_MOTION_PLANS, EMIT_CURVE, type MotionPlan } from "../design/motion";

/** G runs these three itself, exactly, without a script on every frame. It reads any other curve as CSS does. */
const NATIVE = new Map([[ABSORB_CURVE.css, "in-quad"], [EMIT_CURVE.css, "out-quad"], [DEFAULT_MOTION_PLANS.settle.easing.css, "spring"]]);

export const easingOf = (plan: MotionPlan): string => NATIVE.get(plan.easing.css) ?? plan.easing.css;

/** Options for shapes animated through `shape.animate()`. */
export const g6KeyframeMotion = (plan: MotionPlan) =>
  ({ duration: plan.durationMs, easing: easingOf(plan), fill: "both" as const });
