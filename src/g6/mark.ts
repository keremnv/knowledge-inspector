/**
 * The two bodies, round and square, and what every mark has under and on it.
 *
 * A mark is opaque matter.
 *
 * A disc rests below full strength (`MARK.strength`) so the light law has
 * somewhere to take it, and that strength is its fill's opacity. Drawn
 * alone, that made every disc tinted glass: strokes beneath it showed
 * through as darker lines, while `PassThrough` drew the same crossing
 * again in the label colour, broken round the name — two accounts of one
 * line, and the dark one stood in the gap left for the name (2026-12-15,
 * the 66-mark walk).
 *
 * So each disc stands on a ground: a circle of the field's own colour,
 * opaque, under the fill and the same size. Over open field nothing changes
 * — ink at the albedo over the field is what the eye already saw — but
 * nothing beneath the disc shows through it any more, and a crossing is
 * told once, by the pass-through. Light, motion and naming still act on the
 * fill alone; only the ground is new.
 *
 * Under the name there is room for a few quiet words (`MARK.note`). They are a
 * shape of their own, so they keep one height however the name wraps.
 */
import { Circle, ExtensionCategory, Rect, register, type CircleStyleProps, type RectStyleProps } from "@antv/g6";
import { Circle as GCircle, Rect as GRect, Text as GText, type Group } from "@antv/g";
import { MARK } from "../design/sizes";
import { FONT_SANS_FAMILY } from "../design/type";

export const DISC_NODE = "ki-disc";
export const SQUARE_NODE = "ki-square";

/** `noteText` rather than `note`: G6 hands each part of a mark the keys that begin with its name. */
type OwnStyle = { groundFill?: unknown; noteText?: unknown; noteFill?: unknown };

function noteStyle({ noteText, noteFill }: OwnStyle) {
  return typeof noteText === "string" && noteText ? { x: 0, y: MARK.note.drop, text: noteText, fill: String(noteFill),
    fillOpacity: MARK.name.strength, fontFamily: FONT_SANS_FAMILY, fontSize: MARK.note.size, fontWeight: MARK.name.weight,
    textAlign: "center" as const, textBaseline: "middle" as const, pointerEvents: "none" as const } : false;
}

const opaque = (fill: unknown) => typeof fill === "string"
  ? { fill, fillOpacity: 1, lineWidth: 0, pointerEvents: "none" as const } : false;

class Disc extends Circle {
  render(attributes = this.parsedAttributes as Required<CircleStyleProps> & OwnStyle, container: Group = this) {
    const ground = opaque(attributes.groundFill);
    const { cx, cy, r } = this.getKeyStyle(attributes) as { cx?: number; cy?: number; r?: number };
    // Upserted before the key, so the key paints over it.
    this.upsert("ground", GCircle, ground && { cx: cx ?? 0, cy: cy ?? 0, r: Number(r ?? 0), ...ground }, container);
    super.render(attributes, container);
    this.upsert("words", GText, noteStyle(attributes), container);
  }
}

class Square extends Rect {
  render(attributes = this.parsedAttributes as Required<RectStyleProps> & OwnStyle, container: Group = this) {
    const ground = opaque(attributes.groundFill);
    const { x, y, width, height } = this.getKeyStyle(attributes) as { x?: number; y?: number; width?: number; height?: number };
    this.upsert("ground", GRect, ground && { x: x ?? 0, y: y ?? 0, width: Number(width ?? 0), height: Number(height ?? 0), ...ground }, container);
    super.render(attributes, container);
    this.upsert("words", GText, noteStyle(attributes), container);
  }
}

let registered = false;

export function ensureMarksRegistered() {
  if (registered) return;
  register(ExtensionCategory.NODE, DISC_NODE, Disc);
  register(ExtensionCategory.NODE, SQUARE_NODE, Square);
  registered = true;
}
