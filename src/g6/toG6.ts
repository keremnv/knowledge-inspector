/**
 * A scene in G6's words. The only place that knows both vocabularies: nothing
 * outside this folder writes a G6 style, and nothing in it decides what
 * anything means.
 *
 * Every key is always stated, even where its value is a default. The lifecycle
 * compares one frame with the next key by key, and a key that one frame wrote
 * and the next omits forces a full draw (`lifecycle.ts`).
 */
import type { Scene, SceneEdge, SceneLineName, SceneMark, SceneStroke } from "../canvas/scene";
import { dotsOf } from "../canvas/dots";
import { capitalCentring, lineNameFace } from "../canvas/text";
import { premixedInk } from "../design/ink";
import { DOTS, LINE_NAME, MARK } from "../design/sizes";
import { FONT_SANS_FAMILY } from "../design/type";
import type { CanvasData, CanvasDatum } from "./lifecycle";
import { FILAMENT_EDGE } from "./line";
import { DISC_NODE, SQUARE_NODE } from "./mark";

export const toG6 = (scene: Scene): CanvasData => ({
  nodes: scene.marks.map(markNode),
  edges: scene.lines.map((line) => line.kind === "stroke" ? strokeEdge(line) : nameEdge(line)),
});

/**
 * An outline as one opaque shade, as strokes are: laid half over the body and
 * half over the field, a translucent one would show both. Dots are a dash of
 * no length with round ends, spaced so the last gap is as long as the others.
 */
function outline(edge: SceneEdge, ground: string, shape: SceneMark["shape"], size: number) {
  const round = shape === "square" ? 4 * size : Math.PI * size;
  return { stroke: premixedInk(edge.ink, ground, edge.strength), strokeOpacity: 1, lineWidth: edge.width, lineCap: "round",
    lineDash: edge.pattern ? [0, round / dotsOf({ shape, width: size, height: size }).count] : [] };
}

/** Stated in full, so that taking an edge away and giving it back are restyles, done at once, and never a draw. */
function markEdge({ edge, ground }: SceneMark) {
  const dotted = edge?.pattern === "dotted";
  return {
    stroke: edge ? premixedInk(edge.ink, ground, edge.strength) : "transparent", strokeOpacity: 1,
    lineWidth: edge && !dotted ? edge.width : 0,
    // Placed one by one (`mark.ts`), because the overlay takes these over.
    dotted, dotSize: edge?.width ?? 0,
  };
}

function markNode(mark: SceneMark): CanvasDatum {
  const { name } = MARK, { place } = mark.name, family = place.family ?? FONT_SANS_FAMILY;
  return {
    id: mark.id,
    type: mark.shape === "square" ? SQUARE_NODE : DISC_NODE,
    style: {
      zIndex: mark.depth,
      x: mark.at.x,
      y: mark.at.y,
      size: mark.shape === "round" ? mark.width : [mark.width, mark.height],
      // What `size` is once it has arrived. While it does, `size` is on its way here, and every part of the mark goes by the two.
      bodyWidth: mark.width,
      bodyHeight: mark.height,
      // Presence, not brightness: a mark's material is its fill. Sending
      // `opacity` down instead would take the name with it.
      opacity: 1,
      fill: mark.fill,
      fillOpacity: mark.strength,
      groundFill: mark.ground,
      light: mark.light,
      shine: mark.shine,
      shineInk: mark.shineInk,
      // A mass has no edge: a stroke straddling the fill composites twice over
      // its inner half, so any dimming would grow a darker rim on every mark.
      ...markEdge(mark),
      inner: mark.inner && { stroke: premixedInk(mark.inner.ink, mark.ground, mark.inner.strength), width: mark.inner.width, inset: mark.inner.inset },
      noteText: mark.note,
      noteDrop: mark.noteDrop,
      noteOpacity: mark.noteShown ? 1 : 0,
      noteFill: mark.name.ink,
      insideRules: mark.face.rules,
      insideWords: mark.face.words,
      labelText: mark.name.text,
      labelPlacement: "center",
      labelTextAlign: place.align,
      labelTextBaseline: "middle",
      // Contact scales the already-laid-out name with its body. Keeping a
      // canonical identity transform prevents G6 from inventing a transform
      // origin on the first pressed frame and changing line breaks mid-load.
      labelTransform: [["scale", 1, 1]],
      labelTransformOrigin: "0px 0px",
      labelFill: mark.name.ink,
      // The visibility pass multiplies this rather than guessing it.
      labelFillOpacity: name.strength,
      labelFontFamily: family,
      labelFontSize: place.size,
      labelFontWeight: name.weight,
      labelLineHeight: place.size * name.leading,
      // Its place outright, not an offset: G6 applies an offset by a transform,
      // and the one stated above replaces it. Lowered so its capitals are centred.
      labelX: place.x,
      labelY: place.y + capitalCentring(place.size, name.weight, family),
      labelWordWrap: true,
      labelMaxWidth: place.width,
      labelMaxLines: place.lines,
      labelTextOverflow: "ellipsis",
    },
    // The dots that were its edge go when it does; it leaves with an edge of its own.
    ...(mark.left ? { leaving: markEdge({ ...mark, edge: mark.left }) } : {}),
  };
}

function strokeEdge(line: SceneStroke): CanvasDatum {
  const { bead } = line;
  return {
    id: line.id,
    type: FILAMENT_EDGE,
    source: line.from,
    target: line.to,
    ...(line.carries ? { carries: line.carries } : {}),
    style: {
      zIndex: line.depth,
      aside: line.aside ?? 0,
      stroke: line.ink,
      lineWidth: line.width,
      ...(line.head ? { head: line.head } : {}),
      ...(bead ? { bead: { shape: bead.shape, size: bead.size, reach: bead.reach, fill: bead.fill, fillOpacity: 1,
        ...(bead.edge ? outline(bead.edge, line.ground, bead.shape, bead.size) : { lineWidth: 0 }) } } : {}),
      opacity: 1,
      strokeOpacity: line.strength,
      // Drawn as the shade this ink makes over the field, opaque: see `strokeShade`.
      strokeGround: line.ground,
      increasedLineWidthForHitTesting: 2,
      lineCap: "round",
      ...(line.pattern ? { lineDash: [0, DOTS.gap] } : {}),
      // G6 draws edges after nodes, so a line through a mark sits on top of
      // it. The line is not a grab target; its name is, and a bead on it.
      pointerEvents: bead ? "auto" : "none",
      labelText: "",
      labelOpacity: 0,
    },
  };
}

function nameEdge(line: SceneLineName): CanvasDatum {
  const takesPress = line.pressable && line.shown, face = lineNameFace(line.isData);
  return {
    id: line.id,
    type: FILAMENT_EDGE,
    source: line.from,
    target: line.to,
    ...(line.carries ? { carries: line.carries } : {}),
    style: {
      zIndex: line.depth,
      aside: line.aside ?? 0,
      // Lineless: the stroke is an edge of its own, a layer below. A name that
      // drew its line painted it over the names drawn before it.
      stroke: line.ink,
      lineWidth: 0,
      opacity: 1,
      strokeOpacity: 0,
      // G6's theme adds 2px of hit padding. A ghost line that still catches
      // the pointer steals clicks from the name sitting beside it.
      increasedLineWidthForHitTesting: 0,
      lineCap: "round",
      pointerEvents: "none",
      // An invisible name never intercepts the pointer: a hit region with
      // nothing drawn in it is a claim that something is there.
      labelPointerEvents: takesPress ? "auto" : "none",
      // G6 renders the ground as a child shape, with its own hit policy: a
      // count must be reachable by it, or hidden with it, to open its names.
      ...(line.kind === "count" ? { labelBackgroundPointerEvents: takesPress ? "auto" : "none" } : {}),
      labelCursor: line.pressable ? "pointer" : undefined,
      labelText: line.text,
      labelFontFamily: face.family,
      labelFontSize: face.size,
      labelFontWeight: face.weight,
      labelFill: line.ink,
      labelOffsetX: line.station.offset.x,
      labelOffsetY: line.station.offset.y,
      labelOpacity: line.shown ? 1 : 0,
      // The visibility pass's channel: a losing name dims its ink while the
      // ground stays opaque, so the whisper keeps its gap.
      labelFillOpacity: 1,
      labelBackground: true,
      labelBackgroundOpacity: line.shown ? 1 : 0,
      labelBackgroundFill: line.ground,
      labelBackgroundLineWidth: 0,
      labelBackgroundRadius: 0,
      // Stated, not grown from the glyph box: G6 otherwise paints an 8px rule
      // around a small word, and the selection ring traces the ground.
      labelBackgroundWidth: line.width,
      labelBackgroundHeight: LINE_NAME.height,
      labelPadding: [0, LINE_NAME.padding],
      // One line, whatever the length of the edge: G6 otherwise wraps an edge
      // label at 80% of it, inside a ground sized for the whole word.
      labelWordWrap: false,
      // Capitals centred in the ground; the ground is held at its station.
      labelDy: capitalCentring(face.size, face.weight, face.family),
      labelAutoRotate: false,
      labelTextAlign: "center",
      labelTextBaseline: "middle",
      labelPlacement: line.station.share,
      // The station in pixels, for the fan and a drag to state again.
      bondAlong: line.station.along,
      ...(line.beside ? { beside: true } : {}),
    },
  };
}
