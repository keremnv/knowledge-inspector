/**
 * The graph's design DNA — one source for how graph matter looks.
 *
 * These values are the Graph DNA workbench's defaults. They live here rather
 * than inside that page so a second surface cannot quietly ship a *stale* copy
 * of the look, which is exactly how the ambient canvas and the workbench
 * drifted apart. Anything drawing graph matter should read from here.
 *
 * The language, briefly: a gray field, nodes as solid discs of the
 * darkest ink with their label set *inside* them in the field colour, and edges
 * as thin filaments of the same ink. Weight comes from fill, not from stroke.
 *
 * The workbench is where this language is *authored*, and it reads these
 * exports rather than keeping its own copy — the two were byte-identical and
 * staying in sync only by luck, which is the drift this module exists to stop.
 * The workbench still owns the knobs that are its own: focus tokens, motion,
 * gravity, drag and selection.
 */

import * as radixColors from "@radix-ui/colors";

export type RadixScaleId = keyof typeof radixColors | "black";
export type RadixToken = { scale: RadixScaleId; step: number };
export type ThemeMode = "light" | "dark";

/** Shorthand for a scale+step pair. Exported so no surface re-declares it. */
export const token = (scale: RadixScaleId, step: number): RadixToken => ({
  scale,
  step,
});

export type GraphDnaTheme = {
  /** Page chrome behind the canvas. */
  surface: RadixToken;
  /** The field the graph sits on. */
  canvas: RadixToken;
  /** Edge filaments. */
  filament: RadixToken;
  /** Node fill. */
  node: RadixToken;
  /** Node label, set inside the node. */
  nodeLabel: RadixToken;
  /** Chip / label backing. */
  chip: RadixToken;
  /** Secondary label ink. */
  lensLabel: RadixToken;
  /** Emphasised label ink. */
  bondLabel: RadixToken;
};

export type GraphDnaFocusTheme = {
  field: RadixToken;
  lit: RadixToken;
  dimNode: RadixToken;
  dimEdge: RadixToken;
  litLabel: RadixToken;
  dimLabel: RadixToken;
  chip: RadixToken;
  lensLabel: RadixToken;
  bondLabel: RadixToken;
};

export const GRAPH_DNA_THEME: Record<ThemeMode, GraphDnaTheme> = {
  light: {
    // Step 2, not step 3. A mark that reflects light has to rest below full
    // strength, and what it rests *against* sets how much of that reading
    // survives: on a step 3 ground a disc at 0.78 and the same disc at 0.84
    // were four levels apart, which is nothing. A lighter field is not a
    // lighter look — it is the room the third law needs to be seen at all.
    surface: token("gray", 2),
    canvas: token("gray", 2),
    filament: token("gray", 12),
    node: token("gray", 12),
    nodeLabel: token("gray", 2),
    chip: token("gray", 2),
    lensLabel: token("gray", 9),
    bondLabel: token("gray", 12),
  },
  dark: {
    surface: token("slateDark", 1),
    canvas: token("slateDark", 1),
    filament: token("slateDark", 11),
    node: token("slateDark", 11),
    nodeLabel: token("slateDark", 1),
    // The chip is a *knockout*, not a card: it exists so a label reads over the
    // filaments crossing under it, which means it has to be the field exactly.
    // Shipping step 3 against a step 1 canvas drew a visible plate behind every
    // edge label — chips stay the field colour in both rooms.
    chip: token("slateDark", 1),
    lensLabel: token("slateDark", 9),
    bondLabel: token("slateDark", 12),
  },
};

/**
 * Ledger focus is a separate reading state, not the ambient dark theme. The
 * field inverts so a subject set can be read as one bounded object while the
 * rest of the committed graph remains present as quiet context.
 *
 * Greyscale on purpose, even though ambient dark is slate: if both rooms used
 * the same family, asking a question would look like dimming the lights. The
 * field is off-scale black rather than grayDark 1, so it cannot share a colour
 * with slateDark 1. Lit matter and dim context stay on grayDark; only the
 * paper leaves the scale.
 */
export const GRAPH_DNA_FOCUS: GraphDnaFocusTheme = {
  field: token("black", 1),
  lit: token("grayDark", 12),
  dimNode: token("grayDark", 3),
  dimEdge: token("grayDark", 4),
  litLabel: token("grayDark", 1),
  dimLabel: token("grayDark", 10),
  chip: token("black", 1),
  lensLabel: token("grayDark", 8),
  bondLabel: token("grayDark", 9),
};

/** The focus palette in the shape of a matter theme: what the schema view draws with. */
export const FOCUS_THEME: GraphDnaTheme = {
  surface: GRAPH_DNA_FOCUS.field,
  canvas: GRAPH_DNA_FOCUS.field,
  filament: GRAPH_DNA_FOCUS.lit,
  node: GRAPH_DNA_FOCUS.lit,
  nodeLabel: GRAPH_DNA_FOCUS.litLabel,
  chip: GRAPH_DNA_FOCUS.chip,
  lensLabel: GRAPH_DNA_FOCUS.lensLabel,
  bondLabel: GRAPH_DNA_FOCUS.bondLabel,
};

/**
 * Product chrome — shell, panels, rules, type.
 *
 * Here rather than beside individual components because the World canvas is
 * the visual source:
 * chrome is the same ink and the same paper as node matter, one step apart on
 * the same Radix scale, and that relationship is the thing worth keeping. The
 * shell reads these on every render, so one palette controls what actually
 * ships.
 *
 * This used to be stated twice — as hex in shell styles and as separate tokens
 * — and the two had already drifted. Keeping the palette here gives the
 * inspector one source for chrome contrast and status colour.
 */
export type GraphDnaChrome = {
  canvas: RadixToken;
  panel: RadixToken;
  ink: RadixToken;
  inkMuted: RadixToken;
  rule: RadixToken;
};

/** Shell chrome tokens — kept in step with graph matter on the same Radix scales. */
export const GRAPH_DNA_CHROME: Record<ThemeMode, GraphDnaChrome> = {
  light: {
    // Moved with the field above, and for the same reason. Chrome that stayed
    // at step 3/4 would have been darker than the canvas it frames.
    canvas: token("gray", 2),
    panel: token("gray", 3),
    ink: token("gray", 12),
    inkMuted: token("gray", 9),
    rule: token("gray", 6),
  },
  dark: {
    canvas: token("slateDark", 1),
    panel: token("slateDark", 2),
    ink: token("slateDark", 12),
    inkMuted: token("slateDark", 9),
    rule: token("slateDark", 6),
  },
};

/** The chrome tokens as CSS custom properties, ready to spread onto a root. */
export function chromeCssVariables(
  chrome: GraphDnaChrome,
): Record<string, string> {
  return {
    "--canvas": radixValue(chrome.canvas),
    "--panel": radixValue(chrome.panel),
    "--ink": radixValue(chrome.ink),
    "--ink-muted": radixValue(chrome.inkMuted),
    "--rule": radixValue(chrome.rule),
  };
}

/**
 * The focus palette as CSS, for the canvas's inverted reading state.
 *
 * Named `--focus-*` and never spelled as hex in a stylesheet, for the reason
 * `GRAPH_DNA_CHROME` exists. The inspector does not read these directly: it
 * uses the shell's `--canvas` / `--ink`, which the World shell remaps onto this
 * palette when the map inverts. Wiring the inspector at `--focus-*` while the map was still
 * light put dark-room ink on a light field.
 */
export function focusCssVariables(
  focus: GraphDnaFocusTheme,
): Record<string, string> {
  return {
    "--focus-field": radixValue(focus.field),
    "--focus-ink": radixValue(focus.lit),
    "--focus-ink-muted": radixValue(focus.dimLabel),
    "--focus-rule": radixValue(focus.dimEdge),
    "--focus-on-ink": radixValue(focus.litLabel),
  };
}

/**
 * Geometry and weight. Defaults match the Graph DNA workbench shipping look:
 * ~90px discs, 11px node type at 80% width, quieter filaments and spokes.
 */
export const GRAPH_DNA_GEOMETRY = {
  nodeDiameter: 90,
  labelSize: 11,
  /** Percentage of the node diameter the label may occupy. */
  labelMaxWidth: 80,
  /** Optical centring correction for a label inside a node, in pixels. */
  labelBaselineNudge: 2,
  /** Multiple of the label size between wrapped lines. */
  labelLineHeight: 1.15,
  /** Lines a node label may wrap to before it is elided. */
  labelMaxLines: 2,
  /**
   * What a mark rests at, so that light has somewhere to take it.
   *
   * A disc used to be drawn at full strength, which meant the light law could
   * not touch it: `reflected` adds a share of what is *left*, and nothing was
   * left. Every visible lift was happening on the filaments, which are one
   * pixel wide.
   *
   * Lower than it sounds, because a mark is an area and a filament is a line.
   * A disc moving four levels of grey reads louder than a hairline moving
   * twelve, so equal numbers here would not be equal to a person.
   */
  nodeAlbedo: 0.78,
  edgeWidth: 1,
  edgeOpacity: 0.5,
  dottedGap: 6.5,
};

/**
 * The plate: a relation's name, sitting on its filament.
 *
 * A **disc** is a referent: a thing that can be named. A **plate** is the name
 * of a relation. Those are different kinds of claim and must not share a shape.
 */
export const GRAPH_DNA_CHIP = {
  /** Chip plate height. Sized from the label, not the disc. */
  chipHeight: 10,
  /** Horizontal breathing room inside the plate, per side. */
  chipPaddingX: 4,
  /**
   * Vertical padding — none.
   *
   * The plate's height is stated outright rather than grown from the label, so
   * padding here would be counted twice. At this size the chip is a rule with a
   * word in it, which is the register the map wants: quieter than the disc it
   * names a bond between.
   */
  chipPaddingY: 0,
  /**
   * Corner radius — zero, and the zero is the point.
   *
   * Nothing on this map is rounded. The disc is a circle because a referent is
   * a mass; every straight edge in the product, from the panel rules to the
   * shell, is square. A chip with a radius reads as a *tag* — a decoration
   * applied to something — where a square plate reads as a piece of the same
   * drawing. The knob stays because a lab that cannot try the other answer is
   * not a lab, but the answer is 0.
   */
  chipRadius: 0,
  /**
   * Relation name inside the chip.
   *
   * Below the edge label's 9, not above it. Relation names in this world are
   * long — `acceptable_replacement` is 22 characters — and a plate wide enough
   * to hold one at 10px starts competing with the discs for the field.
   */
  chipLabelSize: 7,
  /**
   * Label weight, matching the map's.
   *
   * The product canvas draws node labels at 400 — regular, not semibold — and
   * Jost at 400 is already a sharp geometric face. A chip set heavier than the
   * discs around it would claim the assertion is louder than the things it
   * relates, which is exactly backwards: the referents are the matter.
   */
  chipLabelWeight: 400,
  /**
   * Optical centring for the word inside the plate, in pixels, added to the
   * measured correction.
   *
   * The plate is centred on the glyphs' own ink box rather than on the font's
   * em square — an underscore descends and a cap does not, so a relation name
   * centred by the box sits high. `chipLabelNudge` is the residue a human can
   * still see after that, and it should stay near zero; a large value here
   * means the measurement is wrong, not the type.
   */
  chipLabelNudge: 0,
  /**
   * The role name on a focused spoke.
   *
   * The same size as the relation name: no hierarchy by size. The kind
   * distinction is the face — roles are set in the mono while relations
   * stay in the sans — and nothing else. See `roleWidth`.
   */
  roleLabelSize: 7,
  /**
   * The loaded mono face. Only 400 ships for the monos, so this is not the
   * place to order roles below relations by thinning them.
   */
  roleLabelWeight: 400,
};

/** Approved physical/interaction defaults shared by lab and product canvas. */
export const GRAPH_DNA_INTERACTION = {
  selectionSpeed: 8,
  /**
   * The air between a disc and the beads that ring it.
   *
   * A disc only. There is no plate equivalent, and the absence is the point:
   * a plate has a border of its own, so its ants take it over rather than
   * standing off it. Any number here would be a second rectangle around the
   * first, which is what the pair of them used to look like.
   */
  selectionClearance: 11,
  selectionDotGap: 4.5,
  selectionLine: 1.5,
  /**
   * Whether the selection ring arrives and leaves, rather than appearing.
   *
   * The product ran with motion off wholesale, and one flag covered two things
   * that are not alike. Animating *canvas elements* means G6 interpolating
   * every element that differs — measured at 2000 nodes as a **2.09 second
   * block with no frame painted**, and that stays off.
   *
   * The ring is not a canvas element. It is a single screen-space SVG driven
   * by the Web Animations API, so its cost is one element's opacity and scale
   * and does not move when the graph grows. It is also the one piece of motion
   * that carries meaning: a selection that fades in is a thing that *became*
   * selected, where one that blinks into place is indistinguishable from a
   * redraw.
   *
   * Timings come from the same `MotionPlans` as everything else — emit on the
   * way in, absorb on the way out — so it is tunable on the DNA motion lab
   * beside the parameters it shares.
   */
  selectionMotion: true,
} as const;

export function radixValue(value: RadixToken): string {
  // Not a Radix step. Focus's paper sits off the scale so it cannot share a
  // colour with slateDark 1, which is the ambient dark field.
  if (value.scale === "black") return "#000000";
  const palette = radixColors[value.scale] as unknown as Record<string, string>;
  const stem = String(value.scale).replace("Dark", "");
  return (
    palette[`${stem}${value.step}`] ??
    (radixColors.gray as Record<string, string>).gray12
  );
}

