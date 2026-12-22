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
import { Circle as GCircle, Path as GPath, Rect as GRect, Text as GText, type Group } from "@antv/g";
import type { SceneFace } from "../canvas/squareFace";
import { dotsPath } from "../canvas/dots";
import { capitalCentring } from "../canvas/text";
import { FACE, LINE, MARK } from "../design/sizes";
import { FONT_MONO_FAMILY, FONT_SANS_FAMILY } from "../design/type";

export const DISC_NODE = "ki-disc";
export const SQUARE_NODE = "ki-square";

/** `noteText` rather than `note`: G6 hands each part of a mark the keys that begin with its name. */
type OwnStyle = {
  groundFill?: unknown; noteText?: unknown; noteFill?: unknown;
  insideRules?: SceneFace["rules"]; insideWords?: SceneFace["words"];
  dotCount?: number; dotSize?: number; stroke?: unknown;
};

/** An edge of dots, over the body and in the shade of the edge it is. */
function dotsStyle({ dotCount, dotSize, stroke }: OwnStyle, shape: "round" | "square", reach: number) {
  return dotCount && reach > 0 ? { d: dotsPath(shape, { x: 0, y: 0 }, reach, dotCount), stroke: String(stroke), lineWidth: dotSize,
    lineCap: "round" as const, pointerEvents: "none" as const } : false;
}

function noteStyle({ noteText, noteFill }: OwnStyle) {
  return typeof noteText === "string" && noteText ? { x: 0, y: MARK.note.drop + capitalCentring(MARK.note.size, MARK.name.weight), text: noteText, fill: String(noteFill),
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
    this.upsert("dots", GPath, dotsStyle(attributes, "round", Number(r ?? 0)), container);
    this.upsert("words", GText, noteStyle(attributes), container);
  }
}

class Square extends Rect {
  render(attributes = this.parsedAttributes as Required<RectStyleProps> & OwnStyle, container: Group = this) {
    const ground = opaque(attributes.groundFill);
    const { x, y, width, height } = this.getKeyStyle(attributes) as { x?: number; y?: number; width?: number; height?: number };
    this.upsert("ground", GRect, ground && { x: x ?? 0, y: y ?? 0, width: Number(width ?? 0), height: Number(height ?? 0), ...ground }, container);
    super.render(attributes, container);
    this.upsert("dots", GPath, dotsStyle(attributes, "square", Number(width ?? 0) / 2), container);
    this.upsert("words", GText, noteStyle(attributes), container);
    this.drawInside(attributes, Number(width ?? 0) / MARK.side, container);
  }

  /** The lines and words of its face, at the size the square is drawn at while it arrives or leaves. */
  private drawInside({ noteFill, insideRules = [], insideWords = [] }: OwnStyle, scale: number, container: Group) {
    const ink = String(noteFill), rules = insideRules.map(([a, b]) => ["M", a.x * scale, a.y * scale, "L", b.x * scale, b.y * scale].join(" ")).join(" ");
    this.upsert("rules", GPath, rules ? { d: rules, stroke: ink, strokeOpacity: LINE.strength, lineWidth: LINE.width,
      pointerEvents: "none" as const } : false, container);
    for (let i = 0; i < FACE.words; i++) {
      const word = insideWords[i], family = word?.ours ? FONT_SANS_FAMILY : FONT_MONO_FAMILY;
      this.upsert(`word-${i}`, GText, word ? { x: word.at.x * scale, y: (word.at.y + capitalCentring(FACE.size, MARK.name.weight, family)) * scale, text: word.text, fill: ink,
        fillOpacity: MARK.name.strength, fontFamily: family, fontSize: FACE.size * scale, fontWeight: MARK.name.weight,
        textAlign: "left" as const, textBaseline: "middle" as const, pointerEvents: "none" as const } : false, container);
    }
  }
}

let registered = false;

export function ensureMarksRegistered() {
  if (registered) return;
  register(ExtensionCategory.NODE, DISC_NODE, Disc);
  register(ExtensionCategory.NODE, SQUARE_NODE, Square);
  registered = true;
}
