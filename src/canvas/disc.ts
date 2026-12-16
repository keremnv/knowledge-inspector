/**
 * A disc is opaque matter.
 *
 * A disc rests below full strength (`nodeAlbedo`) so the light law has
 * somewhere to take it, and that strength is its fill's opacity. Drawn
 * alone, that made every disc tinted glass: strokes beneath it showed
 * through as darker lines, while `SourcePassThrough` drew the same crossing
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
 */
import { Circle, ExtensionCategory, register, type CircleStyleProps } from "@antv/g6";
import { Circle as GCircle, type Group } from "@antv/g";

export const DISC_NODE = "ki-disc";

type DiscStyle = Required<CircleStyleProps> & { groundFill?: unknown };

class Disc extends Circle {
  render(attributes = this.parsedAttributes as DiscStyle, container: Group = this) {
    const fill = (attributes as DiscStyle).groundFill;
    if (typeof fill === "string") {
      const { cx, cy, r } = this.getKeyStyle(attributes) as { cx?: number; cy?: number; r?: number };
      // Upserted before the key, so the key paints over it.
      this.upsert("ground", GCircle, { cx: cx ?? 0, cy: cy ?? 0, r: Number(r ?? 0), fill, fillOpacity: 1, lineWidth: 0,
        pointerEvents: "none" as const }, container);
    } else {
      this.upsert("ground", GCircle, false, container);
    }
    super.render(attributes, container);
  }
}

let registered = false;

export function ensureDiscRegistered() {
  if (registered) return;
  register(ExtensionCategory.NODE, DISC_NODE, Disc);
  registered = true;
}
