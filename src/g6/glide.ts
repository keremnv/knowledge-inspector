/**
 * Marks going from one place to another with their lines attached.
 *
 * G6 can animate an update, and for this it cannot be used: it works out where
 * a line's ends will be before its marks have moved, so the lines arrive first
 * and the marks catch up. Here each frame states where every mark is, as a
 * drag does, and the lines are drawn from that.
 *
 * Two things move by themselves, both because a person asked: everything, when
 * it is laid out again, and one item, when it is opened off the line it is
 * folded onto or folded back. An opened item starts as the bead it was: the
 * two lines from it lie on the one line it stood on, and go with it.
 */
import type { Graph } from "@antv/g6";
import { rimDistance, type Rim } from "../canvas/lineNames";
import { planWays } from "../canvas/ways";
import { FOLD_PLAN, GLIDE_PLAN } from "../design/motion";
import { BEAD } from "../design/sizes";
import type { CanvasData, CanvasDatum } from "./lifecycle";
import { SQUARE_NODE } from "./mark";

type Style = Record<string, unknown>;
type Point = { x: number; y: number };

/**
 * Just after a frame was painted, so that what is changed now and whatever
 * follows it (the overlays, G's own painting) are all in the next one.
 */
const nextFrame = () => new Promise<void>((resolve) => requestAnimationFrame(() => window.setTimeout(resolve, 0)));

/** Say something once a frame from 0 to 1, and always end on 1. */
async function run(plan: { durationMs: number; sample: (elapsedMs: number) => number }, stopped: () => boolean, say: (share: number) => Promise<unknown>) {
  await nextFrame();
  const started = performance.now();
  for (;;) {
    const elapsed = performance.now() - started, done = elapsed >= plan.durationMs || stopped();
    await say(done ? 1 : plan.sample(elapsed));
    if (done) return;
    await nextFrame();
  }
}

const number = (value: unknown, otherwise = 0) => typeof value === "number" && Number.isFinite(value) ? value : otherwise;
const placeOf = ({ style }: CanvasDatum): Point => ({ x: number(style?.x), y: number(style?.y) });
const mix = (from: number, to: number, share: number) => from + (to - from) * share;

/** Write one frame straight to the drawing. Each edge states its depth, or G6 works out another. */
async function state(graph: Graph, nodes: { id: string; style: Style }[], edges: { id: string; style: Style }[]) {
  if (graph.destroyed) return;
  if (nodes.length) graph.updateNodeData(nodes as never);
  if (edges.length) graph.updateEdgeData(edges as never);
  await graph.draw();
}

export type Glide = {
  graph: Graph;
  /** The frame that is standing, and the one it becomes. */
  standing: CanvasData;
  next: CanvasData;
  /** A person took hold of something, or the canvas is going: be done at once. */
  stopped: () => boolean;
};

/** Everything standing goes to where it now belongs. `camera` goes with it. False when nothing has anywhere to go. */
export async function glideTo({ graph, standing, next, stopped }: Glide, camera: ((share: number) => void) | null): Promise<boolean> {
  const before = new Map(standing.nodes.map((node) => [node.id, node]));
  const ways = next.nodes.flatMap((node) => {
    const was = before.get(node.id), at = was && graph.hasNode(node.id) ? graph.getElementPosition(node.id) : null;
    if (!was || !at || !Number.isFinite(at[0])) return [];
    return [{ id: node.id, from: { x: at[0], y: at[1] }, to: placeOf(node) }];
  });
  if (!ways.some(({ from, to }) => Math.hypot(to.x - from.x, to.y - from.y) > 0.5)) return false;
  const lines = new Map(standing.edges.map((edge) => [edge.id, edge]));
  // Names go to where they will stand on their lines while the lines move.
  const names = next.edges.flatMap((edge) => {
    const was = lines.get(edge.id)?.style, style = edge.style;
    const moves = ["labelPlacement", "labelOffsetX", "labelOffsetY"].filter((key) => typeof was?.[key] === "number" && typeof style?.[key] === "number" && was[key] !== style[key]);
    return was && moves.length && graph.hasEdge(edge.id) ? [{ id: edge.id, was, style: style!, moves }] : [];
  });
  const placed = planWays(ways);
  await run(GLIDE_PLAN, stopped, async (share) => {
    const at = placed(share);
    camera?.(share);
    await state(graph, [...at].map(([id, { x, y }]) => ({ id, style: { x, y } })),
      names.map(({ id, was, style, moves }) => ({ id, style: { zIndex: style.zIndex, ...Object.fromEntries(moves.map((key) => [key, mix(number(was[key]), number(style[key]), share)])) } })));
  });
  return true;
}

const rimOf = ({ type, style }: CanvasDatum): Rim => type === SQUARE_NODE
  ? { shape: "box", halfWidth: number(style?.bodyWidth) / 2, halfHeight: number(style?.bodyHeight) / 2 } : { shape: "round", radius: number(style?.bodyWidth) / 2 };

/** Where the bead on a line stands: the middle of what is drawn of it. */
function beadAt(line: CanvasDatum, marks: ReadonlyMap<string, CanvasDatum>): Point | null {
  const [one, other] = [marks.get(line.source ?? ""), marks.get(line.target ?? "")];
  if (!one || !other) return null;
  const a = placeOf(one), b = placeOf(other), dx = b.x - a.x, dy = b.y - a.y, length = Math.hypot(dx, dy) || 1;
  const along = (rimDistance(rimOf(one), dx, dy) + length - rimDistance(rimOf(other), dx, dy)) / 2, aside = number(line.style?.aside);
  return { x: a.x + dx / length * along - dy / length * aside, y: a.y + dy / length * along + dx / length * aside };
}

export type Fold = { item: string; line: CanvasDatum; opens: boolean };

/** The items that leave a line or go back onto one between two frames. */
export function foldsBetween(standing: CanvasData, next: CanvasData): Fold[] {
  const [here, there] = [standing, next].map(({ nodes }) => new Set(nodes.map((node) => node.id)));
  const carriers = (frame: CanvasData, from: ReadonlySet<string>, to: ReadonlySet<string>, opens: boolean) => frame.edges.flatMap((line) =>
    line.carries && line.style?.bead && !from.has(line.carries) && to.has(line.carries) ? [{ item: line.carries, line, opens }] : []);
  return [...carriers(standing, here, there, true), ...carriers(next, there, here, false)];
}

/** An item as large as `share` of the way between its bead and itself, with as much of its name. */
function between(item: CanvasDatum, bead: Point, share: number): { id: string; style: Style } {
  const style = item.style ?? {}, { x, y } = placeOf(item), width = number(style.bodyWidth, 1), scale = mix(BEAD.size / width, 1, share);
  // Its name is read, not looked at: nothing of it until there is room, and then all of it.
  const words = Math.max(0, Math.min(1, (share - 0.5) * 2));
  return { id: item.id, style: { x: mix(bead.x, x, share), y: mix(bead.y, y, share), size: Array.isArray(style.size) ? style.size.map((side) => number(side) * scale) : number(style.size) * scale,
    labelOpacity: words, noteOpacity: number(style.noteOpacity, 1) * words } };
}

const joins = (line: CanvasDatum, one: string, other: string) => line.source === one && line.target === other || line.source === other && line.target === one;
/** What the item is drawn as while it moves: with its own edge, also when the overlay will draw that once it stands. */
const whole = (item: CanvasDatum): CanvasDatum => ({ ...item, style: { ...item.style, ...item.leaving } });

/**
 * Open one item off its line, or fold it back. `release` lets go of what cannot
 * go along first (its other lines, and the names on these two). Returns the
 * frame that then stands, which the ordinary lifecycle brings to the next.
 */
export async function fold({ graph, standing, next, stopped }: Glide, { item: id, line, opens }: Fold, release: (frame: CanvasData) => Promise<void>): Promise<CanvasData> {
  const open = opens ? next : standing, marks = new Map((opens ? standing : next).nodes.map((node) => [node.id, node]));
  const item = open.nodes.find((node) => node.id === id), bead = beadAt(line, marks);
  if (!item || !bead) return standing;
  const own = open.edges.filter((edge) => number(edge.style?.lineWidth) > 0 && (joins(edge, id, line.source!) || joins(edge, id, line.target!)));
  const rest = { nodes: standing.nodes.filter((node) => node.id !== id), edges: standing.edges.filter((edge) => edge.source !== id && edge.target !== id && edge.carries !== id) };
  const heads = own.filter((edge) => edge.style?.head);
  const pose = (share: number) => state(graph, [between(item, bead, share)], heads.map((edge) => ({ id: edge.id, style: { zIndex: edge.style!.zIndex, headPresence: share } })));
  const put = async (frame: CanvasData) => { graph.setOptions({ animation: false }); graph.setData(frame as never); await graph.draw(); };
  if (opens) {
    const start = between(item, bead, 0);
    await put({ nodes: [...rest.nodes, { ...whole(item), style: { ...whole(item).style, ...start.style } }],
      edges: [...rest.edges, ...own.map((edge) => ({ ...edge, style: { ...edge.style, headPresence: 0 } }))] });
    await run(FOLD_PLAN, stopped, pose);
    return { nodes: [...rest.nodes, whole(item)], edges: [...rest.edges, ...own] };
  }
  if (item.leaving) { graph.setOptions({ animation: false }); await state(graph, [{ id, style: item.leaving }], []); }
  const alone = { nodes: [...rest.nodes, whole(item)], edges: [...rest.edges, ...own] };
  await release(alone);
  if (graph.destroyed) return alone;
  graph.setOptions({ animation: false });
  await run(FOLD_PLAN, stopped, (share) => pose(1 - share));
  const folded = { nodes: rest.nodes, edges: [...rest.edges, line] };
  if (!graph.destroyed) await put(folded);
  return folded;
}
