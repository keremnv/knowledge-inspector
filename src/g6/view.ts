/** What KI's overlays may read back from G6: `CanvasView`, answered from the drawn elements. */
import type { Graph } from "@antv/g6";
import type { Point } from "../canvas/fieldPlacement";
import type { CanvasBox, CanvasView } from "../canvas/view";

type Bounds = { min: ArrayLike<number>; max: ArrayLike<number> };
type Shape = {
  attributes?: Record<string, unknown>;
  getShape?: (name: string) => Shape | undefined;
  getBounds?: () => Bounds | undefined;
  getRenderBounds?: () => Bounds | undefined;
};

/** The element G6 drew for an id. Not in its public API, and nothing public answers what is painted. */
export function drawnElement<T = Shape>(graph: Graph, id: string): T | undefined {
  return (graph as unknown as { context?: { element?: { getElement: (id: string) => T | undefined } } })
    .context?.element?.getElement(id);
}

const point = (at: ArrayLike<number>): Point => ({ x: at[0], y: at[1] });
const finite = (at: Point) => Number.isFinite(at.x) && Number.isFinite(at.y);

function boxOf(bounds: Bounds | undefined): CanvasBox | null {
  if (!bounds) return null;
  const box = { min: point(bounds.min), max: point(bounds.max) };
  return finite(box.min) && finite(box.max) ? box : null;
}

/** A shape's painted extent, or null while G6 cannot say. */
function paintedBox(shape: Shape | undefined): CanvasBox | null {
  try { return boxOf(shape?.getRenderBounds?.()); } catch { return null; }
}

/** A stroke's drawn path, as straight legs: `M x y L x y …`, as a string or a path array. */
function legsOf(path: unknown): [Point, Point][] {
  const points: Point[] = [];
  if (typeof path === "string") {
    for (const match of path.matchAll(/[ML]\s*(-?[\d.eE+-]+)[\s,]+(-?[\d.eE+-]+)/g)) points.push({ x: Number(match[1]), y: Number(match[2]) });
  } else if (Array.isArray(path)) {
    for (const step of path) if (Array.isArray(step) && (step[0] === "M" || step[0] === "L")) points.push({ x: Number(step[1]), y: Number(step[2]) });
  }
  return points.slice(1).flatMap((to, i) => finite(points[i]) && finite(to) ? [[points[i], to] as [Point, Point]] : []);
}

/** The middle of a tapered line's body, whose legs go out along one side and back along the other. */
function spineOf(legs: [Point, Point][]): [Point, Point][] {
  const outline = [...legs.map(([from]) => from), ...legs.slice(-1).map(([, to]) => to)];
  const middle = outline.slice(0, outline.length / 2).map((left, i) => {
    const right = outline[outline.length - 1 - i];
    return { x: (left.x + right.x) / 2, y: (left.y + right.y) / 2 };
  });
  return middle.slice(1).map((to, i) => [middle[i], to]);
}

export type FieldView = CanvasView & {
  /** Something moved that G6 does not announce: a fan writes straight into the drawn lines. */
  announce: () => void;
};

export function createView(graph: Graph): FieldView {
  const watchers = new Set<() => void>();
  const announce = () => { for (const changed of [...watchers]) changed(); };
  return {
    get closed() { return graph.destroyed; },
    zoom: () => Math.max(0.05, graph.getZoom() || 1),
    toScreen: (at) => point(graph.getViewportByCanvas([at.x, at.y])),
    markAt: (id) => {
      // `[null, null, 0]` is what G6 answers for a mark still arriving, and it
      // is an array, so a truthiness check lets it through.
      const at = graph.getElementPosition(id);
      return at && Number.isFinite(at[0]) && Number.isFinite(at[1]) ? point(at) : null;
    },
    line: (id) => {
      const edge = graph.getEdgeData(id);
      const text = edge?.style?.labelText;
      return edge ? { from: String(edge.source), to: String(edge.target), text: typeof text === "string" ? text : "" } : null;
    },
    nameBox: (id) => {
      // The ground G6 painted, in canvas space. `getRenderBounds` is already
      // camera-projected here; converting that again was the ring that drifted
      // under pan and zoom.
      const label = drawnElement(graph, id)?.getShape?.("label");
      return boxOf(label?.getShape?.("background")?.getBounds?.() ?? label?.getBounds?.());
    },
    paintedMarks: () => graph.getNodeData().flatMap((node) => {
      const id = String(node.id), drawn = drawnElement(graph, id);
      const body = paintedBox(drawn?.getShape?.("key"));
      if (!body || Number(drawn?.attributes?.opacity ?? 1) < 0.5) return [];
      return [{ id, body, name: paintedBox(drawn?.getShape?.("label")) }];
    }),
    paintedStrokes: () => graph.getEdgeData().flatMap((edge) => {
      if (!(Number(edge.style?.lineWidth ?? 0) > 0)) return [];
      const id = String(edge.id), key = drawnElement(graph, id)?.getShape?.("key");
      // Its stage sets a leaving line's opacity to 0 at once; the stroke the
      // eye sees fades on the key shape.
      const opacity = Math.min(Number(edge.style?.opacity ?? 1), Number(key?.attributes?.opacity ?? 1));
      const drawn = opacity >= 0.5 ? legsOf(key?.attributes?.d) : [];
      const legs = edge.style?.taper ? spineOf(drawn) : drawn;
      return legs.length ? [{ id, from: String(edge.source), to: String(edge.target), legs }] : [];
    }),
    onPainted: (changed) => {
      const observer = new ResizeObserver(changed);
      const container = graph.getCanvas().getContainer();
      if (container) observer.observe(container);
      watchers.add(changed);
      for (const event of ["node:drag", "aftertransform", "afterdraw"]) graph.on(event, changed);
      return () => {
        observer.disconnect();
        watchers.delete(changed);
        for (const event of ["node:drag", "aftertransform", "afterdraw"]) graph.off(event, changed);
      };
    },
    announce,
  };
}
