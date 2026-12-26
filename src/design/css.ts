/**
 * The design as CSS custom properties: the panels' adapter. A stylesheet reads
 * these names and states no value of its own (`scripts/check_architecture.py`).
 *
 * `main.tsx` writes the light room on the document, and a page writes its own
 * room on its root.
 */
import { DEFAULT_MOTION_PLANS } from "./motion";
import { FADES, ROOMS, TINTS, type Room } from "./roles";
import { CONTROL_HEIGHT, FIND_WIDTH, LAYERS, SPACES } from "./sizes";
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
  return { "--font-sans": FONT_SANS_FAMILY, "--font-mono": FONT_MONO_FAMILY,
    ...named("type", TYPE_SCALE, rem), ...named("lead", TYPE_LEADING), ...named("weight", WEIGHT_SCALE) };
}

const rem = (px: number) => `${px / 16}rem`;

const named = <T extends string | number>(prefix: string, values: Record<string, T>, say: (value: T) => string = String): CssVariables =>
  Object.fromEntries(Object.entries(values).map(([name, value]) => [`--${prefix}-${name}`, say(value)]));

/**
 * Everything a page root needs to paint in one room. The canvas takes the same
 * room's roles directly, so a page states its room once for both.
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
    // Mixed where they are declared, so from this room's ink.
    ...named("tint", TINTS, (percent) => `color-mix(in srgb, var(--ink) ${percent}%, transparent)`),
    ...named("fade", FADES),
    ...named("layer", LAYERS),
    ...Object.fromEntries(SPACES.map((px, index) => [`--space-${index + 1}`, rem(px)])),
    "--control-height": `${CONTROL_HEIGHT}px`,
    "--find-width": `${FIND_WIDTH}px`,
  };
}
