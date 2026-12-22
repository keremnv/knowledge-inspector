/**
 * An edge made of dots: where they stand, and how they travel.
 *
 * Two hands draw them. The canvas draws a mark that has nothing recorded
 * behind it, at rest; the overlay draws whatever is selected, moving
 * (`SelectionRing.tsx`). Selecting the first must not show the change of
 * hands, so both ask here: the same number of dots, from the same corner or
 * the same side, and travel that begins and ends with every dot where the
 * canvas draws one.
 *
 * Each dot is placed, rather than left to a dash pattern: a renderer measures a
 * curve for its dashes in its own way, and the two were up to 0.4 px apart.
 */
import type { Point } from "./fieldPlacement";
import { DOTS, SELECTION } from "../design/sizes";

/**
 * How many dots go round an edge of this length on the canvas, spaced evenly.
 * A square has one on each corner: a corner is where it is told from a disc.
 */
export function dotsRound(length: number, shape: "round" | "square"): number {
  const step = shape === "square" ? 4 : 1;
  return step * Math.max(1, Math.round(length / DOTS.gap / step));
}

/**
 * A path that draws dots as wide as its stroke, given round ends: for an edge
 * `reach` from its middle to its side, `gone` gaps along. A disc's begin at its
 * right and go anticlockwise, a square's at its first corner and clockwise.
 */
export function dotsPath(shape: "round" | "square", middle: Point, reach: number, count: number, gone = 0): string {
  let path = "";
  for (let i = 0; i < count; i++) {
    const share = (((i + gone) / count) % 1 + 1) % 1;
    let x: number, y: number;
    if (shape === "round") {
      x = Math.cos(share * 2 * Math.PI); y = -Math.sin(share * 2 * Math.PI);
    } else {
      const side = Math.floor(share * 4), along = share * 8 - 2 * side - 1;
      [x, y] = [[along, -1], [1, along], [-along, 1], [-1, -along]][side];
    }
    // Not of no length: a canvas leaves those out.
    path += `M${(middle.x + x * reach).toFixed(3)} ${(middle.y + y * reach).toFixed(3)}h.01`;
  }
  return path;
}

/**
 * How far the dots have gone, counted in gaps, and how fast, in gaps a second.
 * Even spacing means that at any whole number they look as they did at none.
 */
export type Travel = { at: number; speed: number };

/** Slow enough to be a body picking up speed or losing it, in small steps so a late frame changes nothing. */
const STEP = 1 / 240;
/** Close enough to a resting place to be on it: about a fiftieth of a pixel. */
const THERE = 0.005;

const steps = (seconds: number) => Math.max(1, Math.ceil(Math.min(seconds, 0.1) / STEP));

/** Selected: pick up speed from wherever it is, to `cruise`, and keep it. */
export function travel(now: Travel, seconds: number, cruise: number): Travel {
  let { at, speed } = now;
  const n = steps(seconds), dt = Math.min(seconds, 0.1) / n, pull = cruise / SELECTION.start;
  for (let i = 0; i < n; i++) {
    speed = Math.min(cruise, speed + pull * dt);
    at += speed * dt;
  }
  return { at, speed };
}

/** The first resting place it can stop at without braking harder than it started. */
export function restingPlace({ at, speed }: Travel, cruise: number): number {
  return Math.ceil(at + speed ** 2 / (2 * cruise / SELECTION.start) - THERE);
}

/** No longer selected: go on to `rest`, slow down, and stop on it. */
export function settle(now: Travel, seconds: number, cruise: number, rest: number): Travel {
  let { at, speed } = now;
  const n = steps(seconds), dt = Math.min(seconds, 0.1) / n, pull = cruise / SELECTION.start;
  for (let i = 0; i < n; i++) {
    const left = rest - at;
    if (left <= THERE) return { at: rest, speed: 0 };
    speed = Math.min(cruise, speed + pull * dt, Math.sqrt(2 * pull * left));
    at = Math.min(rest, at + speed * dt);
  }
  return { at, speed };
}
