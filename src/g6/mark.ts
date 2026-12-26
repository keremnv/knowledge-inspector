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
import type { Graph } from "@antv/g6";
import { Circle, ExtensionCategory, Rect, register, type CircleStyleProps, type RectStyleProps } from "@antv/g6";
import { Circle as GCircle, Path as GPath, Rect as GRect, Text as GText, type Group } from "@antv/g";
import type { SceneFace } from "../canvas/squareFace";
import { dotsPath } from "../canvas/dots";
import { SHINE_ACROSS, shineOf } from "../canvas/shine";
import { capitalCentring } from "../canvas/text";
import { FACE, LINE, MARK } from "../design/sizes";
import { FONT_MONO_FAMILY } from "../design/type";

export const DISC_NODE = "ki-disc";
export const SQUARE_NODE = "ki-square";

/** `noteText` rather than `note`: G6 hands each part of a mark the keys that begin with its name. */
type OwnStyle = {
  groundFill?: unknown; shine?: number; shineInk?: string; noteText?: unknown; noteFill?: unknown; noteOpacity?: unknown; noteDrop?: number;
  insideRules?: SceneFace["rules"]; insideWords?: SceneFace["words"];
  dotted?: unknown; dotSize?: number; stroke?: unknown; opacity?: unknown;
  bodyWidth?: number; bodyHeight?: number;
  inner?: { stroke: string; width: number; inset: number } | null;
};

/**
 * How much of its size and strength a mark is drawn at now: all of it at rest,
 * less while it arrives or leaves. G6 animates a mark's body and its name and
 * knows nothing of what KI adds to them, so each added part is drawn from this,
 * in a render and again in every frame of an animation (`onframe`). A part
 * drawn from anything else stands alone on the canvas until its body comes.
 */
type Presence = { scale: number; opacity: number };

const opaque = (fill: unknown) => typeof fill === "string"
  ? { fill, fillOpacity: 1, lineWidth: 0, pointerEvents: "none" as const } : false;

/** An edge of dots, over the body and in the shade of the edge it is. */
function dotsStyle({ dotted, dotSize, stroke, bodyWidth = 0, bodyHeight = 0 }: OwnStyle, shape: "round" | "square", { scale, opacity }: Presence) {
  return dotted && scale > 0 ? { d: dotsPath({ shape, width: bodyWidth, height: bodyHeight }, { x: 0, y: 0 }, scale), stroke: String(stroke), opacity, lineWidth: Number(dotSize) * scale,
    lineCap: "round" as const, pointerEvents: "none" as const } : false;
}

function noteStyle({ noteText, noteFill, noteOpacity, noteDrop = 0 }: OwnStyle, { opacity }: Presence) {
  return typeof noteText === "string" && noteText ? { x: 0, y: noteDrop + capitalCentring(MARK.note.size, MARK.name.weight, FONT_MONO_FAMILY), text: noteText, fill: String(noteFill),
    opacity: Number(noteOpacity ?? 1) * opacity, fillOpacity: MARK.name.strength, fontFamily: FONT_MONO_FAMILY, fontSize: MARK.note.size, fontWeight: MARK.name.weight,
    textAlign: "center" as const, textBaseline: "middle" as const, pointerEvents: "none" as const } : false;
}

type Drawn = { getShape: (name: string) => { attributes: Record<string, unknown>; style: Record<string, unknown> } | undefined };

/** As G6 is animating the body now. */
function bodyNow(element: Drawn, { bodyWidth = 0 }: OwnStyle): Presence {
  const { attributes = {}, style = {} } = element.getShape("key") ?? {};
  const width = attributes.r === undefined ? Number(attributes.width) : Number(attributes.r) * 2;
  return { scale: bodyWidth && Number.isFinite(width) ? width / bodyWidth : 1, opacity: Number(style.opacity ?? 1) };
}

class Disc extends Circle {
  render(attributes = this.parsedAttributes as Required<CircleStyleProps> & OwnStyle, container: Group = this) {
    // Upserted before the key, so the key paints over it.
    const { r } = this.getKeyStyle(attributes) as { r?: number };
    const now = { scale: attributes.bodyWidth ? Number(r ?? 0) * 2 / attributes.bodyWidth : 1, opacity: Number(attributes.opacity ?? 1) };
    this.drawGround(attributes, now, container);
    super.render(attributes, container);
    this.drawOwn(attributes, now, container);
  }

  /** G6 sets the body to its first frame at once, and calls `onframe` from the second. */
  public animate(keyframes: Parameters<Circle["animate"]>[0], options?: Parameters<Circle["animate"]>[1]) {
    const running = super.animate(keyframes, options);
    if (running) queueMicrotask(() => { if (!this.destroyed) this.drawPresent(); });
    return running;
  }

  protected onframe() {
    super.onframe();
    this.drawPresent();
  }

  private drawPresent() {
    const attributes = this.parsedAttributes as Required<CircleStyleProps> & OwnStyle, now = bodyNow(this as unknown as Drawn, attributes);
    this.drawGround(attributes, now, this);
    this.drawOwn(attributes, now, this);
  }

  protected drawLabelShape(attributes: Required<CircleStyleProps>, container: Group) {
    super.drawLabelShape(attributes, container);
    settleName(this.getShape("label"));
  }

  private drawGround(attributes: OwnStyle, { scale, opacity }: Presence, container: Group) {
    const ground = opaque(attributes.groundFill);
    this.upsert("ground", GCircle, ground && { cx: 0, cy: 0, r: Number(attributes.bodyWidth ?? 0) / 2 * scale, opacity, ...ground }, container);
  }

  /**
   * The light on it, inside its edge. Made when it is first lit and kept, dark, after that, so that it can go out as it came.
   * Moved to just over the body when it is made: a mark's name is there already, and is not lit.
   */
  private drawShine({ shine = 0, shineInk, bodyWidth = 0 }: OwnStyle, { scale, opacity }: Presence, container: Group) {
    const made = this.getShape("shine"), r = (bodyWidth - MARK.edge) / 2 * scale;
    if (!shineInk || !made && !shine) return;
    const drawn = this.upsert("shine", GCircle, r > 0 && { cx: 0, cy: 0, r, opacity: shine * opacity, lineWidth: 0, pointerEvents: "none" as const,
      fill: { image: shineOf(shineInk), repetition: "no-repeat", transform: `scale(${2 * r / SHINE_ACROSS})` } as never }, container);
    const body = this.getShape("key");
    if (!made && drawn && body?.nextSibling && body.nextSibling !== drawn) container.insertBefore(drawn, body.nextSibling as never);
  }

  private drawOwn(attributes: OwnStyle, now: Presence, container: Group) {
    const { inner, bodyWidth = 0 } = attributes, { scale, opacity } = now;
    this.drawShine(attributes, now, container);
    this.upsert("inner", GCircle, inner && scale > 0 ? { cx: 0, cy: 0, r: (bodyWidth / 2 - inner.inset) * scale, stroke: inner.stroke, lineWidth: inner.width * scale, opacity,
      pointerEvents: "none" as const } : false, container);
    this.upsert("dots", GPath, dotsStyle(attributes, "round", now), container);
    this.upsert("words", GText, noteStyle(attributes, now), container);
  }
}

/**
 * Put a name where it was asked for. G counts a text at least as high as it
 * measures the font on this machine, and lines closer than that go up by half
 * the difference: under 1px for a 9px name on Linux and about 3px on a Mac, so
 * a table's name stood farther from its first field than the fields from each
 * other. Lowered by exactly that, it is the same everywhere.
 */
function settleName(name: unknown) {
  const text = (name as { getShape?: (part: string) => GText | undefined } | undefined)?.getShape?.("text");
  if (!text) return;
  text.getBounds(); // It measures when it is asked.
  const { height, lineHeight, lines } = (text.parsedStyle as { metrics?: { height: number; lineHeight: number; lines: string[] } }).metrics ?? { height: 0, lineHeight: 0, lines: [] };
  const risen = (height - lines.length * lineHeight) / 2;
  if (Number.isFinite(risen) && Math.abs(Number(text.attributes.dy ?? 0) - risen) > 0.001) text.attr("dy", risen);
}

/** All of them again, for a font that measures differently now it has loaded. */
export function settleNames(graph: Graph) {
  const elements = (graph as unknown as { context?: { element?: { getElement: (id: string) => { getShape: (part: string) => unknown } | undefined } } }).context?.element;
  for (const { id } of graph.getNodeData()) settleName(elements?.getElement(id)?.getShape("label"));
}

class Square extends Rect {
  protected drawLabelShape(attributes: Required<RectStyleProps>, container: Group) {
    super.drawLabelShape(attributes, container);
    settleName(this.getShape("label"));
  }

  /** Its name stands at a place in it, and so has to come and go with that place. A disc's is in the middle. */
  protected getLabelStyle(attributes: Required<RectStyleProps>) {
    const style = super.getLabelStyle(attributes), { scale } = bodyNow(this as unknown as Drawn, attributes as OwnStyle);
    return style && scale < 1 ? { ...style, x: Number(style.x) * scale, y: Number(style.y) * scale, transform: [["scale", scale, scale]] as never } : style;
  }

  render(attributes = this.parsedAttributes as Required<RectStyleProps> & OwnStyle, container: Group = this) {
    const { width } = this.getKeyStyle(attributes) as { width?: number };
    const now = { scale: attributes.bodyWidth ? Number(width ?? 0) / attributes.bodyWidth : 1, opacity: Number(attributes.opacity ?? 1) };
    this.drawGround(attributes, now, container);
    super.render(attributes, container);
    this.drawOwn(attributes, now, container);
  }

  /** G6 sets the body to its first frame at once, and calls `onframe` from the second. */
  public animate(keyframes: Parameters<Circle["animate"]>[0], options?: Parameters<Circle["animate"]>[1]) {
    const running = super.animate(keyframes, options);
    if (running) queueMicrotask(() => { if (!this.destroyed) this.drawPresent(); });
    return running;
  }

  protected onframe() {
    super.onframe();
    this.drawPresent();
  }

  private drawPresent() {
    const attributes = this.parsedAttributes as Required<RectStyleProps> & OwnStyle, now = bodyNow(this as unknown as Drawn, attributes);
    this.drawGround(attributes, now, this);
    this.drawOwn(attributes, now, this);
  }

  private drawGround(attributes: OwnStyle, { scale, opacity }: Presence, container: Group) {
    const ground = opaque(attributes.groundFill), width = Number(attributes.bodyWidth ?? 0) * scale, height = Number(attributes.bodyHeight ?? 0) * scale;
    this.upsert("ground", GRect, ground && { x: -width / 2, y: -height / 2, width, height, opacity, ...ground }, container);
  }

  /** The lines and words of its face, at the size the square is drawn at while it arrives or leaves. */
  private drawOwn(attributes: OwnStyle, now: Presence, container: Group) {
    const { noteFill, insideRules = [], insideWords = [] } = attributes, { scale, opacity } = now;
    this.upsert("dots", GPath, dotsStyle(attributes, "square", now), container);
    this.upsert("words", GText, noteStyle(attributes, now), container);
    const ink = String(noteFill), rules = insideRules.map(([a, b]) => ["M", a.x * scale, a.y * scale, "L", b.x * scale, b.y * scale].join(" ")).join(" ");
    this.upsert("rules", GPath, rules ? { d: rules, stroke: ink, opacity, strokeOpacity: LINE.strength, lineWidth: LINE.width,
      pointerEvents: "none" as const } : false, container);
    for (let i = 0; i < FACE.words; i++) {
      const word = insideWords[i], family = FONT_MONO_FAMILY;
      this.upsert(`word-${i}`, GText, word ? { x: word.at.x * scale, y: (word.at.y + capitalCentring(FACE.size, MARK.name.weight, family)) * scale, text: word.text, fill: ink,
        opacity, fillOpacity: MARK.name.strength, fontFamily: family, fontSize: FACE.size * scale, fontWeight: MARK.name.weight,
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
