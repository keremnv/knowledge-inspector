/**
 * The design as CSS custom properties: the panels' adapter (layer 4). A
 * stylesheet reads these names and states no value of its own.
 *
 * `base.css` repeats the light room's values for the moment before this runs;
 * `scripts/check_design.py` fails if the two disagree.
 */
import { DEFAULT_MOTION_PLANS } from "./motion";
import { ROOMS, type Room } from "./roles";
import { FONT_MONO_FAMILY, FONT_SANS_FAMILY, TYPE_LEADING, TYPE_SCALE, WEIGHT_SCALE } from "./type";

export type CssVariables = Record<`--${string}`, string>;

function motionVariables(): CssVariables {
  const variables: CssVariables = {};
  for (const [intent, plan] of Object.entries(DEFAULT_MOTION_PLANS)) {
    variables[`--motion-${intent}-duration`] = `${plan.durationMs}ms`;
    variables[`--motion-${intent}-curve`] = plan.easing.css;
  }
  variables["--motion-travel"] = `${DEFAULT_MOTION_PLANS.emit.field.travel}px`;
  return variables;
}

/** `--type-<step>`, `--lead-<step>`, `--weight-<step>` and the two faces. */
function typeVariables(): CssVariables {
  const variables: CssVariables = { "--font-sans": FONT_SANS_FAMILY, "--font-mono": FONT_MONO_FAMILY };
  for (const [step, size] of Object.entries(TYPE_SCALE)) variables[`--type-${step}`] = `${size}rem`;
  for (const [step, lead] of Object.entries(TYPE_LEADING)) variables[`--lead-${step}`] = String(lead);
  for (const [step, weight] of Object.entries(WEIGHT_SCALE)) variables[`--weight-${step}`] = String(weight);
  return variables;
}

/**
 * Everything a page root needs to paint in one room.
 *
 * Written on the element rather than chosen by a class, because the canvas
 * reads the computed values off it: a class it cannot see would leave the
 * field in one room's palette and the panels around it in another's.
 */
export function designVariables(room: Room): CssVariables {
  const roles = ROOMS[room];
  return {
    ...motionVariables(),
    ...typeVariables(),
    "--canvas": roles.field,
    "--panel": roles.panel,
    "--ink": roles.ink,
    "--ink-muted": roles.muted,
    "--rule": roles.rule,
  };
}
