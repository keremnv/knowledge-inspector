/**
 * Names against the faces they are drawn in.
 *
 * A canvas measures and paints text with whatever face has loaded at that
 * moment. A name drawn while Jost is still on its way is drawn in the fallback
 * and stays drawn in it: a face arriving repaints nothing on a canvas. G also
 * keeps the first vertical metrics it measured for a font string, and names are
 * sized and centred from measurements (`canvas/text.ts`). So when the document
 * finishes loading faces, every measurement is dropped and every name redrawn.
 */
import { runtime } from "@antv/g";
import type { Graph } from "@antv/g6";
import { clearTextMeasures } from "../canvas/text";
import { settleNames } from "./mark";

/** `changed` is told once names measure differently, so the scene is built again. Returns how to stop. */
export function watchFonts(graph: Graph, changed: () => void): () => void {
  const loaded = () => {
    clearTextMeasures();
    runtime.textService?.clearCache();
    if (graph.destroyed) return;
    // Forced, because nothing about the text itself changed.
    for (const text of graph.getCanvas()?.document?.getElementsByTagName("text") ?? []) {
      text.setAttribute("fontFamily", text.getAttribute("fontFamily"), true);
    }
    settleNames(graph);
    changed();
  };
  document.fonts?.addEventListener("loadingdone", loaded);
  return () => document.fonts?.removeEventListener("loadingdone", loaded);
}
