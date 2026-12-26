/**
 * Words measured before they are drawn: how wide a name is, where its capitals
 * stand, and whether a mark cuts it short. The one module outside the renderer
 * that asks the browser for font metrics.
 */
import { LINE_NAME, MARK } from "../design/sizes";
import { FONT_MONO_FAMILY, FONT_SANS_FAMILY } from "../design/type";

let measurer: CanvasRenderingContext2D | null = null;

function metricsOf(
  text: string,
  size: number,
  weight: number,
  family: string = FONT_SANS_FAMILY,
  baseline: CanvasTextBaseline = "alphabetic",
): TextMetrics | null {
  if (!measurer) {
    measurer = document.createElement("canvas").getContext("2d");
  }
  if (!measurer) return null;
  // The weight has to be the one that will be drawn. Measuring at one weight
  // and painting at another gives every plate a few pixels of padding it did
  // not ask for, on one side, which reads as a centring bug rather than a width.
  measurer.font = `${weight} ${size}px ${family}`;
  measurer.textBaseline = baseline;
  return measurer.measureText(text);
}

export function textWidth(
  text: string,
  size: number,
  weight: number,
  family: string = FONT_SANS_FAMILY,
): number {
  return metricsOf(text, size, weight, family)?.width ?? text.length * size * 0.6;
}

/*
 * There was an `opticalNudge` here, and it was the miscentring rather than the
 * cure for it.
 *
 * The theory was that a label is placed on the font's baseline box, whose
 * middle sits above the ink's middle, so a name with a descender rides high in
 * a 10px plate and wants pushing down by `(ascent - descent) / 2`. Measured on
 * four plates at once, the ink's centre came out below the rect's centre by
 * *exactly* the offset applied — 1.5 for `requires_temperature`, 2.0 for
 * `candidate_replacement`, `eligible_part` and `viable_replacement`. Residual
 * equal to the correction means the correction is the whole error: the
 * renderer already centres the label's ink box on the node, and every plate in the product was
 * being shoved 1.5–2px down a 10px plate, a sixth of its height.
 *
 * Distinguishing "centres the ink" from "centres the em box" matters, because
 * the second would still need a correction: for Jost at 7px the two differ by
 * 0.5px. A residual of exactly the offset, with no 0.5 left over, says it is
 * the ink.
 *
 * `LINE_NAME.nudge` stays. It is the human residue, and it is 0.
 */

const centrings = new Map<string, number>();

/**
 * How far below a plate's middle a centred name is drawn, so that its
 * capitals stand in the middle rather than its em box.
 *
 * A plate is centred on its text box, and a middle-baseline text box puts the
 * middle of the font's em box there. The em box keeps room under the baseline
 * for descenders, so capitals ride high. Measured in pixels on 7px Jost
 * plates, `HIGH` stood 0.72px high and `AlbumId` 0.94px; this returns 0.81.
 * One shift per face and size, from a capital rather than each word's own ink,
 * so neighbouring plates share a baseline and descenders hang below it, as
 * they do on a button.
 */
export function capitalCentring(
  size: number,
  weight: number,
  family: string = FONT_SANS_FAMILY,
): number {
  const key = `${weight} ${size}px ${family}`;
  let shift = centrings.get(key);
  if (shift === undefined) {
    const metrics = metricsOf("H", size, weight, family, "middle");
    shift = metrics
      ? Math.round((metrics.actualBoundingBoxAscent - metrics.actualBoundingBoxDescent) * 50) / 100
      : 0;
    centrings.set(key, shift);
  }
  return shift;
}

/** Forget measurements taken while a face was still loading. */
export function clearTextMeasures() {
  centrings.clear();
}

/** What a line's name is set in: columns are data, and what links two concepts is not (`ui/Data.tsx`). */
export const lineNameFace = (isData: boolean) => isData
  ? { size: LINE_NAME.dataSize, weight: LINE_NAME.weight, family: FONT_MONO_FAMILY }
  : { size: LINE_NAME.size, weight: LINE_NAME.weight, family: FONT_SANS_FAMILY };

/**
 * How wide a line's name is, with its air.
 *
 * Measured rather than estimated: relation names run from `used_in` to
 * `acceptable_replacement`, and a fixed plate wide enough for the second is a
 * lie about the first.
 */
export function lineNameWidth(text: string, isData = false): number {
  const { size, weight, family } = lineNameFace(isData);
  return Math.round(textWidth(text, size, weight, family) + LINE_NAME.padding * 2);
}

/**
 * A mark's name in lines that fit it, broken where its words meet: at a space,
 * an underscore or a hyphen, or before a capital, so `ProductionLicence` is
 * `Production` over `Licence` and not cut inside a word. Nothing is added or
 * left out. What still does not fit is the renderer's to cut, and `cut` says so.
 */
export function nameLines(name: string): { text: string; cut: boolean } {
  const { size, weight, lines } = MARK.name, room = MARK.diameter * MARK.name.width;
  const fits = (text: string) => textWidth(text, size, weight) <= room;
  if (fits(name)) return { text: name, cut: false };
  const words = name.match(/[\s_-]*(?:[A-Z\d]+(?![a-z])|[^\s_-](?:[^\s_A-Z-])*)[\s_-]*/g) ?? [name];
  if (words.join("") !== name) return { text: name, cut: markNameCut(name) };
  const out: string[] = [""];
  for (const word of words) {
    const line = out.at(-1)!;
    if (!line || out.length === lines || fits((line + word).trimEnd())) out[out.length - 1] = line + word;
    else out.push(word);
  }
  return { text: out.map((line) => line.trim()).join("\n"), cut: out.some((line) => !fits(line.trim())) };
}

/** How far under a mark's middle the words about its data stand: as near to a name of two lines as to one of one. */
export const noteDrop = (name: string) => MARK.note.under + (name.split("\n").length - 1) / 2 * MARK.name.size * MARK.name.leading;

/** Whether they fit there, where a disc has already begun to narrow. `name` as it is drawn, in its lines. */
export const noteFits = (text: string, name: string) =>
  textWidth(text, MARK.note.size, MARK.name.weight, FONT_MONO_FAMILY) <= 2 * Math.sqrt((MARK.diameter / 2) ** 2 - (noteDrop(name) + MARK.note.size / 2) ** 2) - 6;

/** The words, or as many of their letters as fit with an ellipsis after them. */
export function fitted(text: string, size: number, weight: number, width: number, family?: string): string {
  if (textWidth(text, size, weight, family) <= width) return text;
  let kept = text.length - 1;
  while (kept > 1 && textWidth(`${text.slice(0, kept)}…`, size, weight, family) > width) kept -= 1;
  return `${text.slice(0, kept).trimEnd()}…`;
}

/**
 * Whether a mark's name is longer than the mark will show.
 *
 * A mark's name wraps to `MARK.name.lines` and ellipsises what is left, so
 * `Philips Respironics BiPAP A30 family` reads as `Philips Respironics …` and
 * the rest is only recoverable by selecting the mark. Knowing *that* it was cut
 * is what lets a surface offer the whole of it without offering a tooltip over
 * every name on the field, most of which say all they have to say.
 *
 * An estimate, and deliberately a slightly generous one: the wrap is the
 * renderer's and breaks on words, so the usable width of the last line is
 * always less than the box. Erring toward "not truncated" means the rare
 * borderline name goes without the offer, which is quieter than the reverse.
 */
export function markNameCut(name: string): boolean {
  const { size, weight, width, lines } = MARK.name;
  return Boolean(name) && textWidth(name, size, weight) > MARK.diameter * width * lines;
}
