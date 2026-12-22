/**
 * Where names and marks are painted, and how strongly a name is: the two
 * things `canvas/visibility.ts` needs from the renderer and gives back to it.
 */
import type { Graph } from "@antv/g6";
import type { VisibilityBox } from "../canvas/visibility";
import type { CanvasDatum } from "./lifecycle";
import { drawnElement } from "./view";

type Shaped = {
  getShape?: (name: string) => Shaped | undefined;
  getBounds?: () => { min: ArrayLike<number>; max: ArrayLike<number> } | undefined;
};
type Area = Omit<VisibilityBox, "id">;

/** One shape's bounds, or null. A shape G6 has not built yet has none, and the caller keeps its last answer. */
function areaOf(graph: Graph, id: string, pick: (element: Shaped) => Shaped | undefined): Area | null {
  try {
    const element = drawnElement<Shaped>(graph, id);
    const bounds = element && pick(element)?.getBounds?.();
    if (!bounds) return null;
    const area = { minX: bounds.min[0], minY: bounds.min[1], maxX: bounds.max[0], maxY: bounds.max[1] };
    return Object.values(area).every(Number.isFinite) && area.maxX > area.minX && area.maxY > area.minY ? area : null;
  } catch {
    return null;
  }
}

/**
 * The box a name occupies. Read, not re-derived: only the drawn line knows
 * where its fan took the name, and only laid-out text knows how wide the word
 * is. The ground under a name is its box when there is one, because the ground
 * is what hides things.
 */
export const paintedNameBox = (graph: Graph, id: string): Area | null => areaOf(graph, id, (element) => {
  const label = element.getShape?.("label");
  return label?.getShape?.("background") ?? label;
});

/** The box a mark's body occupies. Never the whole element's: its name sits on it, not under it. */
export const paintedMarkBox = (graph: Graph, id: string): Area | null =>
  areaOf(graph, id, (element) => element.getShape?.("key"));

/**
 * State a label's settled strength onto built data.
 *
 * Without this a transition repaints every label at full strength and the
 * pass yields the losers after — a flash on every arrival. The base comes
 * from the record once seen: a style may already carry a stamped strength
 * (a lane re-mapping memo-stable data, or the pass stamping the baseline),
 * so re-reading the style as a base would compound the whisper every frame.
 * First sight records the builder's fresh value, which is the only sight
 * that can still be unstamped.
 */
export function stampNameStrength(
  datum: CanvasDatum,
  remembered: Map<string, { strength: number; base: number }>,
): void {
  const style = datum.style;
  if (!style) return;
  if (typeof style.labelText !== "string" || !style.labelText) return;
  const record = remembered.get(datum.id);
  const base =
    record?.base ??
    (typeof style.labelFillOpacity === "number" ? style.labelFillOpacity : 1);
  const strength = record?.strength ?? 1;
  if (!record) remembered.set(datum.id, { strength, base });
  const stated = base * strength;
  if (!Object.is(style.labelFillOpacity, stated)) {
    style.labelFillOpacity = stated;
  }
}
