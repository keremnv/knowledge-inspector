/**
 * The two wedges of light on a disc (`SHINE` in `design/light.ts`), as a
 * picture of one, drawn once for each ink and laid into every disc that is lit.
 * How strongly is left to whoever lays it there.
 */
import { SHINE, shineAt } from "../design/light";

/** Across, in the picture's own pixels: enough for a disc at three times its size, and light has no edge to see. */
export const SHINE_ACROSS = 270;

const drawn = new Map<string, HTMLCanvasElement>();

export function shineOf(ink: string): HTMLCanvasElement {
  const kept = drawn.get(ink);
  if (kept) return kept;
  const picture = document.createElement("canvas"), middle = SHINE_ACROSS / 2;
  picture.width = picture.height = SHINE_ACROSS;
  const paint = picture.getContext("2d")!;
  /** The ink, as strong as said. */
  const at = (strength: number) => ink + Math.round(255 * strength).toString(16).padStart(2, "0");
  const round = paint.createConicGradient(0, middle, middle);
  // A canvas goes round clockwise.
  for (let degrees = 0; degrees <= 360; degrees += 4) round.addColorStop(degrees / 360, at(shineAt(-degrees)));
  paint.fillStyle = round;
  paint.fillRect(0, 0, SHINE_ACROSS, SHINE_ACROSS);
  // Kept only where there are grooves, coming up as softly as it leaves off.
  const out = paint.createRadialGradient(middle, middle, middle * SHINE.from, middle, middle, middle * SHINE.full);
  for (let step = 0; step <= 1; step += 0.125) out.addColorStop(step, at(step * step * (3 - 2 * step)));
  paint.globalCompositeOperation = "destination-in";
  paint.fillStyle = out;
  paint.fillRect(0, 0, SHINE_ACROSS, SHINE_ACROSS);
  drawn.set(ink, picture);
  return picture;
}
