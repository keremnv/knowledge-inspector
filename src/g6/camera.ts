/**
 * Moving G6's camera: bringing a mark or line into view, and fitting a field.
 *
 * It pans and never zooms, except to fit: a field is already at the scale
 * someone grew it to. Panels lie over the canvas rather than shrinking it, so
 * everything is framed in what they leave (`canvas/framing.ts`), not in the
 * host. The first framing of an empty field composes it in the middle. After
 * that the camera is the person's, and a reveal moves it only as far as the
 * thing asked for needs.
 */
import type { Graph } from "@antv/g6";
import { revealDelta, unionBox, visibleRoom, type Box, type CameraInsets } from "../canvas/framing";
import { DEFAULT_MOTION_PLANS, type MotionPlan } from "../design/motion";
import { MARK } from "../design/sizes";
import { reducedMotion } from "./lifecycle";

const flights = new WeakMap<Graph, () => void>();

export function cancelPan(graph: Graph) {
  flights.get(graph)?.();
}

/** Whether G6 holds an id. Its getters throw for one it does not. */
export const holdsElement = (graph: Graph, id: string): boolean => graph.hasNode(id) || graph.hasEdge(id);

function canvasPoint(graph: Graph, id: string): [number, number] | null {
  /**
   * An edge first. G6 answers `getElementPosition` for an edge with the
   * edge's own `[0, 0, 0]` — truthy — so asking it first sent every bond and
   * filament focus to the canvas origin, which is wherever the field's first
   * seed stands, and the midpoint below was never reached.
   */
  if (!graph.hasEdge(id)) {
    const position = graph.getElementPosition(id);
    return position ? [position[0], position[1]] : null;
  }
  const edge = graph.getEdgeData(id);
  if (!edge) return null;
  const from = graph.getElementPosition(String(edge.source));
  const to = graph.getElementPosition(String(edge.target));
  if (!from || !to) return null;
  return [(from[0] + to[0]) / 2, (from[1] + to[1]) / 2];
}

/** A box in canvas coordinates, in screen pixels; null while G6 cannot say. */
function screenBox(graph: Graph, min: ArrayLike<number>, max: ArrayLike<number>): Box | null {
  const a = graph.getViewportByCanvas(min as [number, number]);
  const b = graph.getViewportByCanvas(max as [number, number]);
  const box = { left: Math.min(a[0], b[0]), top: Math.min(a[1], b[1]), right: Math.max(a[0], b[0]), bottom: Math.max(a[1], b[1]) };
  return Object.values(box).every(Number.isFinite) ? box : null;
}

/**
 * Where an element is framed, in screen pixels: a mark at its resting size
 * with its name, or a line with its name. A mark mid-arrival is drawn smaller
 * than it will stand, so its resting body is always counted.
 */
function restingBox(graph: Graph, id: string): Box | null {
  try {
    if (graph.hasEdge(id)) {
      const bounds = graph.getElementRenderBounds(id);
      return screenBox(graph, bounds.min, bounds.max);
    }
    const at = graph.getElementPosition(id), rim = MARK.diameter / 2;
    if (!at || !Number.isFinite(at[0]) || !Number.isFinite(at[1])) return null;
    let min = [at[0] - rim, at[1] - rim], max = [at[0] + rim, at[1] + rim];
    try {
      const drawn = graph.getElementRenderBounds(id);
      min = [Math.min(min[0], drawn.min[0]), Math.min(min[1], drawn.min[1])];
      max = [Math.max(max[0], drawn.max[0]), Math.max(max[1], drawn.max[1])];
    } catch {
      // Not laid out yet: the resting body alone.
    }
    return screenBox(graph, min, max);
  } catch {
    return null;
  }
}

/**
 * `translateBy`, safe from G's zero.
 *
 * G's landmark setters read a zero in a typed vector as an omitted
 * coordinate, so a move whose camera lands exactly on 0 on one axis is
 * silently dropped on that axis. Composing a lone seed hits it every time —
 * the disc starts at the host's corner and is centred by exactly half the
 * host — and the seed stayed on the top edge. Same remedy as the
 * vocabulary's fit: a hundredth of a viewport pixel.
 */
function translateCamera(graph: Graph, delta: [number, number]) {
  const zoom = graph.getZoom() || 1;
  const camera = graph.getCanvas().getCamera();
  const position = camera.getPosition();
  const focalPoint = camera.getFocalPoint();
  const safe: [number, number] = [delta[0], delta[1]];
  for (const axis of [0, 1] as const) {
    if (
      Math.fround(position[axis] - safe[axis] / zoom) === 0 ||
      Math.fround(focalPoint[axis] - safe[axis] / zoom) === 0
    ) safe[axis] -= 0.01;
  }
  return graph.translateBy(safe, false);
}

/**
 * Carry the camera by `delta`, tracking `anchor` (a canvas point) so the
 * flight lands where it was aimed even if a draw nudges the camera under it.
 *
 * The one camera animation this module runs. A newer flight, a person's
 * wheel or press (`cancelPan`), or the graph going away ends it where it is.
 * Reduced motion cuts to the same destination.
 */
async function flyBy(
  graph: Graph,
  anchor: [number, number],
  delta: [number, number],
  plan: MotionPlan,
): Promise<void> {
  const start = graph.getViewportByCanvas(anchor);
  const destX = start[0] + delta[0];
  const destY = start[1] + delta[1];
  if (Math.hypot(delta[0], delta[1]) < 2) return;

  cancelPan(graph);

  const cut = reducedMotion() || plan.durationMs <= 1;
  if (cut) {
    const now = graph.getViewportByCanvas(anchor);
    await translateCamera(graph, [destX - now[0], destY - now[1]]);
    return;
  }

  await new Promise<void>((resolve) => {
    let frame = 0;
    let cancelled = false;
    const started = performance.now();
    const cancel = () => {
      cancelled = true;
      if (frame) cancelAnimationFrame(frame);
      if (flights.get(graph) === cancel) flights.delete(graph);
      resolve();
    };
    flights.set(graph, cancel);

    const step = () => {
      frame = 0;
      if (cancelled || graph.destroyed) {
        resolve();
        return;
      }
      const elapsed = performance.now() - started;
      const progress = Math.min(1, elapsed / plan.durationMs);
      const eased = plan.easing.sample(progress);
      const wantX = start[0] + (destX - start[0]) * eased;
      const wantY = start[1] + (destY - start[1]) * eased;
      const now = graph.getViewportByCanvas(anchor);
      const dx = wantX - now[0];
      const dy = wantY - now[1];
      if (dx || dy) {
        void translateCamera(graph, [dx, dy]);
      }
      if (progress >= 1) {
        if (flights.get(graph) === cancel) flights.delete(graph);
        resolve();
        return;
      }
      frame = requestAnimationFrame(step);
    };

    frame = requestAnimationFrame(step);
  });
}

/**
 * Frame an element with what it is drawn with — see `revealDelta`. `extra`
 * widens the target; the element itself is what must stay in view when the
 * target cannot.
 */
async function frameElements(graph: Graph, focus: string, extra: readonly string[], insets: CameraInsets, centre: boolean): Promise<boolean> {
  const [width, height] = graph.getSize();
  if (!width || !height) return false;
  const room = visibleRoom(width, height, insets);
  const keep = restingBox(graph, focus);
  if (!room || !keep) return false;
  const boxes = [keep, ...extra.flatMap((id) => restingBox(graph, id) ?? [])];
  const delta = revealDelta(unionBox(boxes)!, room, { keep, centre });
  const point = canvasPoint(graph, focus);
  if (!point) return false;
  await flyBy(graph, point, delta, DEFAULT_MOTION_PLANS.settle);
  return true;
}

export type Reveal = {
  insets: () => CameraInsets;
  /** The marks a line is drawn with, or null for a mark. */
  ends: (id: string) => readonly string[] | null;
  /**
   * False until this field has a viewpoint — a restored camera, a centred
   * standing field, a person's wheel or press, or the first framing. While
   * false the framing composes; after, it only reveals.
   */
  established: { current: boolean };
  /**
   * Bumped by every wheel and press on the field. A request that sees it
   * move while waiting for the drawing gives the camera up: whatever the
   * person did is newer than the request.
   */
  intent: { current: number };
  /** Whether a mark is still on its way to where it will stand: that place is what is framed. */
  underWay: (id: string) => boolean;
  /** A held pointer owns the field; a request arriving under it yields. */
  holding: () => boolean;
  /**
   * Hold the camera recorder across the flight. It ends at a mark the next
   * visit will not have selected, so its endpoint must not spend the framing
   * the person left.
   */
  hold: () => () => void;
};

/** Frames the renderer is given to draw what a request names. */
const DRAW_WAIT_FRAMES = 120;

/**
 * Fly to an element after the renderer has it. Placement often selects in the
 * same tick the mark is added, so the first look can miss.
 *
 * It waits for the element and, for a line, the marks it joins, so it measures
 * the completed frame and not an intermediate one. Calling the returned
 * function, a newer request, a person's wheel or press, or the graph going
 * away ends it at any point, including a flight already under way.
 */
export function revealElement(graph: Graph, id: string, field: Reveal): () => void {
  let cancelled = false;
  // Only the newest request flies. One already under way toward an older
  // mark stops where it is, even if this one turns out to need no move.
  cancelPan(graph);
  const intent = field.intent.current;
  const stale = () => cancelled || graph.destroyed || field.intent.current !== intent;
  /** What it is drawn with, once all of it is drawn. */
  const drawn = (): string[] | null => {
    if (graph.destroyed || !holdsElement(graph, id) || field.underWay(id)) return null;
    const extra = [...(field.ends(id) ?? [])];
    return extra.every((item) => holdsElement(graph, item)) ? extra : null;
  };

  const waitForDrawing = () => new Promise<string[] | null>((resolve) => {
    let frames = 0;
    const finish = (result: string[] | null) => {
      graph.off("afterdraw", onDraw);
      resolve(result);
    };
    const onDraw = () => {
      const result = drawn();
      if (result) finish(result);
    };
    graph.on("afterdraw", onDraw);
    const tick = () => {
      if (stale()) { finish(null); return; }
      const result = drawn();
      if (result) { finish(result); return; }
      frames += 1;
      if (frames > DRAW_WAIT_FRAMES) {
        // Something it is drawn with never drew: a mark a filter keeps off,
        // say. Frame what did, as long as the element itself did.
        finish(holdsElement(graph, id) ? (field.ends(id) ?? []).filter((item) => holdsElement(graph, item)) : null);
        return;
      }
      requestAnimationFrame(tick);
    };
    requestAnimationFrame(tick);
  });

  void (async () => {
    const extra = drawn() ?? await waitForDrawing();
    if (!extra || stale() || field.holding()) return;
    const release = field.hold();
    try {
      if (await frameElements(graph, id, extra, field.insets(), !field.established.current)) field.established.current = true;
    } finally {
      release();
    }
  })();
  return () => { cancelled = true; };
}

/** How far a fit may zoom, and the air it leaves round the field. */
const FIT = { least: 0.25, most: 2, margin: 48 } as const;

/**
 * Frame everything drawn: the zoom bounded first, then the painted bounds
 * centred in what the panels leave. False when there was nothing to frame.
 */
export async function fitField(graph: Graph, insets: CameraInsets, wanted: () => boolean): Promise<boolean> {
  if (graph.destroyed) return false;
  const [width, height] = graph.getSize();
  if (!(width > 1 && height > 1)) return false;
  const boxes = [...graph.getNodeData(), ...graph.getEdgeData()].flatMap((datum) => {
    try {
      const box = graph.getElementRenderBounds(String(datum.id));
      return [...box.min, ...box.max].every(Number.isFinite) ? [box] : [];
    } catch { return []; }
  });
  if (!boxes.length) return false;
  const fit = fitOf(boxes.map((b) => ({ left: b.min[0], top: b.min[1], right: b.max[0], bottom: b.max[1] })), [width, height], insets);
  if (!fit) return false;
  await graph.zoomTo(fit.zoom, false);
  if (graph.destroyed || !wanted()) return false;
  aim(graph, insets, fit.centre);
  return true;
}

/** Where the camera has to be for everything in these boxes, on the canvas, to be seen in what the panels leave. */
export function fitOf(boxes: readonly Box[], [width, height]: readonly [number, number], insets: CameraInsets): { zoom: number; centre: [number, number] } | null {
  const all = unionBox([...boxes]);
  const room = [width - insets.left - insets.right - FIT.margin * 2, height - insets.top - insets.bottom - FIT.margin * 2];
  if (!all || room[0] <= 0 || room[1] <= 0) return null;
  return { zoom: Math.max(FIT.least, Math.min(FIT.most, room[0] / Math.max(1, all.right - all.left), room[1] / Math.max(1, all.bottom - all.top))),
    centre: [(all.left + all.right) / 2, (all.top + all.bottom) / 2] };
}

const middleOf = (graph: Graph, insets: CameraInsets): [number, number] => {
  const [width, height] = graph.getSize();
  return [(insets.left + width - insets.right) / 2, (insets.top + height - insets.bottom) / 2];
};

/** Put a point of the canvas in the middle of what the panels leave. */
function aim(graph: Graph, insets: CameraInsets, at: [number, number]) {
  const now = graph.getViewportByCanvas(at), [x, y] = middleOf(graph, insets);
  void translateCamera(graph, [x - now[0], y - now[1]]);
}

/** The camera's way from where it is to a fit, by how much of it is behind: closer or farther at an even rate to the eye. */
export function cameraWay(graph: Graph, insets: CameraInsets, to: { zoom: number; centre: [number, number] }): (share: number) => void {
  const zoom = graph.getZoom(), from = graph.getCanvasByViewport(middleOf(graph, insets));
  return (share) => {
    void graph.zoomTo(zoom * (to.zoom / zoom) ** share, false);
    aim(graph, insets, [from[0] + (to.centre[0] - from[0]) * share, from[1] + (to.centre[1] - from[1]) * share]);
  };
}
