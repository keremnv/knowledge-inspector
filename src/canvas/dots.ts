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

/** The shape an edge of dots goes round, on the canvas. */
export type Outline = { shape: "round" | "square"; width: number; height: number };

/**
 * How many dots go round an outline on the canvas, spaced evenly. A square has
 * one on each corner: a corner is where it is told from a disc. So its sides
 * are counted one by one, `along` the top and then down.
 */
export function dotsOf({ shape, width, height }: Outline): { count: number; along: number } {
  const fit = (length: number) => Math.max(1, Math.round(length / DOTS.gap));
  if (shape === "round") return { count: fit(Math.PI * width), along: 0 };
  return { count: 2 * (fit(width) + fit(height)), along: fit(width) };
}

/**
 * A path that draws an outline's dots, as wide as its stroke when that has
 * round ends, `gone` places along. A disc's begin at its right and go
 * anticlockwise, a square's at its first corner and clockwise. `scale` is how
 * much of its size it is drawn at: zoomed, or still arriving.
 *
 * `whole` is how much of an unbroken edge is still there. At 1 each dot is
 * drawn out along the edge until it meets the next, and together they are the
 * edge; at 0 they are dots. Between the two every one keeps its middle, so an
 * edge breaks into dots where it stands.
 */
export function dotsPath(outline: Outline, middle: Point, scale = 1, gone = 0, whole = 0): string {
  const { count, along } = dotsOf(outline), halfWidth = outline.width / 2 * scale, halfHeight = outline.height / 2 * scale, down = count / 2 - along;
  /** Where one is that has gone so many places round, on the page. */
  const at = (gone: number) => {
    const place = (gone % count + count) % count;
    let x: number, y: number;
    if (outline.shape === "round") {
      x = Math.cos(place / count * 2 * Math.PI); y = -Math.sin(place / count * 2 * Math.PI);
    } else {
      // The two halves of the way round are each other's mirror.
      const half = place < count / 2 ? 1 : -1, on = place % (count / 2);
      [x, y] = on < along ? [half * (2 * on / along - 1), -half] : [half, half * (2 * (on - along) / down - 1)];
    }
    return `${(middle.x + x * halfWidth).toFixed(3)} ${(middle.y + y * halfHeight).toFixed(3)}`;
  };
  let path = "";
  for (let i = 0; i < count; i++) {
    const place = i + gone, from = place - whole / 2, to = place + whole / 2;
    // Not of no length: a canvas leaves those out.
    if (!whole) path += `M${at(place)}h.01`;
    else if (outline.shape === "round") path += `M${at(from)}A${halfWidth} ${halfHeight} 0 0 0 ${at(to)}`;
    else path += `M${at(from)}${cornersIn(from, to, count, along).map((corner) => `L${at(corner)}`).join("")}L${at(to)}`;
  }
  return path;
}

/** The corners of a square passed on the way from one place to another, less than a side away. */
function cornersIn(from: number, to: number, count: number, along: number): number[] {
  const half = count / 2, turn = Math.floor(from / half) * half;
  return [turn, turn + along, turn + half, turn + half + along].filter((corner) => corner > from && corner < to);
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

/** How much faster they can be after `dt` seconds: as fast as they like where `SELECTION.start` is 0. */
const gain = (cruise: number, dt: number) => SELECTION.start ? cruise / SELECTION.start * dt : Infinity;

const steps = (seconds: number) => Math.max(1, Math.ceil(Math.min(seconds, 0.1) / STEP));

/** Selected: go at `cruise`, picking up speed to it if they are to, and keep it. */
export function travel(now: Travel, seconds: number, cruise: number): Travel {
  let { at, speed } = now;
  const n = steps(seconds), dt = Math.min(seconds, 0.1) / n;
  for (let i = 0; i < n; i++) {
    speed = Math.min(cruise, speed + gain(cruise, dt));
    at += speed * dt;
  }
  return { at, speed };
}

/** The first resting place it can stop at without braking harder than it started. */
export function restingPlace({ at, speed }: Travel, cruise: number): number {
  return Math.ceil(at + speed ** 2 * SELECTION.start / (2 * cruise) - THERE);
}

/** No longer selected: go on to `rest` and stop on it, slowing down before it if they are to. */
export function settle(now: Travel, seconds: number, cruise: number, rest: number): Travel {
  let { at, speed } = now;
  const n = steps(seconds), dt = Math.min(seconds, 0.1) / n, brake = SELECTION.start ? cruise / SELECTION.start : Infinity;
  for (let i = 0; i < n; i++) {
    const left = rest - at;
    if (left <= THERE) return { at: rest, speed: 0 };
    speed = Math.min(cruise, speed + gain(cruise, dt), Math.sqrt(2 * brake * left));
    at = Math.min(rest, at + speed * dt);
  }
  return { at, speed };
}
