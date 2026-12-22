/**
 * The renderer: AntV G6, and nothing outside this folder knows it.
 *
 * `openCanvas` takes a host element and hands back a canvas that is told what
 * to show (`canvas/scene.ts`), reports what a person did to it, and answers
 * overlays about what is painted (`canvas/view.ts`). Everything G6 needs
 * working round is in here with its reasons.
 */
import type { Graph } from "@antv/g6";
import { fanYieldsToPress } from "../canvas/fan";
import type { Point } from "../canvas/fieldPlacement";
import type { CameraInsets } from "../canvas/framing";
import { contactHoldsLane, IDLE_CONTACT, type ContactState } from "../canvas/canvasInteraction";
import type { LineNameStation } from "../canvas/lineNames";
import { emptyScene, type Scene } from "../canvas/scene";
import type { CanvasView } from "../canvas/view";
import type { VisibilityRank } from "../canvas/visibility";
import { DEFAULT_MOTION_PLANS, NODE_BIRTH_PLAN, NODE_COLLAPSE_PLAN } from "../design/motion";
import { cancelPan, fitField, holdsElement, revealElement } from "./camera";
import { createCameraRecorder } from "./cameraRecorder";
import { createFan } from "./fan";
import { watchFonts } from "./fonts";
import { reducedMotion, type CanvasData } from "./lifecycle";
import { ensureFilamentRegistered, restationFilament } from "./line";
import { ensureMarksRegistered } from "./mark";
import { bindNamePicking } from "./namePick";
import { stampNameStrength } from "./nameStrength";
import {
  bindFieldPointer, createFieldContact, createFieldGraph, createFieldLane,
  elementIdOf, harvestFieldPositions, MATERIAL_DEFAULTS, settleFieldLabels, swallowMenu, type FieldFrame,
} from "./renderer";
import { toG6 } from "./toG6";
import { createView } from "./view";

const LIFECYCLE = { birth: NODE_BIRTH_PLAN, collapse: NODE_COLLAPSE_PLAN };

export type CanvasOptions = {
  /** A field remembered from before: drawn from the start, and still. Without one, what arrives is a birth. */
  standing: Scene | null;
  /** Frame every mark when first drawn, unless a remembered camera was put back, and again on a double-click of empty canvas. */
  fit: boolean;
  /** Where this tab keeps the camera a person left, if it does. */
  cameraRoom?: string;
  /** The name this canvas goes by on `window` in development, for browser tests. */
  handleName: string;

  /** What the panels cover of the canvas. */
  insets: () => CameraInsets;
  /** Whether an id is a mark on the field now: only those can be taken hold of. */
  isMark: (id: string) => boolean;
  /** The two marks a line joins, or null when the id is not a line on the field now. */
  lineEnds: (id: string) => [string, string] | null;
  /** What a name under the pointer is, or null when it is nothing to press. */
  nameKind: (id: string) => "name" | "count" | null;
  /** Hover text: a mark's whole name where it was cut, a line's in full. */
  markTitle: (id: string) => string;
  lineTitle: (id: string) => string;
  /** Marks a person put down, in the order they were put down. */
  dropped: () => ReadonlyMap<string, number>;
  rank: (id: string) => VisibilityRank;
  /** Where a mark is, a drag in flight included. */
  at: (id: string) => Point | undefined;
  /** Whether a drag has moved a mark from where the field holds it. */
  hasMoved: (id: string) => boolean;

  /** A held mark is now at `at`. Answers where the names of its lines stand. */
  follow: (id: string, at: Point) => { id: string; station: LineNameStation }[];
  /** Where marks stand after a drag, and which one was put down. */
  placed: (positions: Map<string, Point>, droppedId?: string) => void;
  /** The canvas can be told what to show. */
  ready: () => void;
  /** Faces finished loading: names measure differently, so the scene must be built again. */
  measuresChanged: () => void;
  contact: (state: ContactState) => void;
  hover: (id: string | null) => void;
  selectMark: (id: string) => void;
  selectNothing: () => void;
  /** A line, pressed on the stroke or on its name. */
  selectLine: (id: string) => void;
  openCount: (id: string) => void;
  remove: (id: string) => void;
};

export type FieldCanvas = {
  view: CanvasView;
  /**
   * Show a scene. `members` are marks still on the field though not drawn: one
   * hidden fades where it stands, and returns rather than arrives. `arranged`
   * says a person asked for marks to move, the one time they may.
   */
  show: (scene: Scene, options: { members: Set<string>; arranged: boolean }) => void;
  resize: (width: number, height: number) => void;
  /** Spread the lines of this mark so their names can be read; null closes the fan. */
  fan: (owner: string | null) => void;
  /** Bring a mark or line into view once it is drawn. Returns how to call it off. */
  reveal: (id: string) => () => void;
  /** Whether an id is drawn, or about to be in the frame now being drawn. */
  holds: (id: string) => boolean;
  dragging: () => boolean;
  close: () => void;
};

export function openCanvas(host: HTMLElement, options: CanvasOptions): FieldCanvas {
  ensureFilamentRegistered(); ensureMarksRegistered();
  /** Strengths as last settled, so a name returning is stamped with its own. */
  const strengths = new Map<string, { strength: number; base: number }>();
  const translate = (scene: Scene): CanvasData => {
    const data = toG6(scene);
    for (const datum of [...data.nodes, ...data.edges]) stampNameStrength(datum, strengths);
    return data;
  };

  const initial = translate(options.standing ?? emptyScene());
  const { graph, dispose: disposeGraph } = createFieldGraph(host, initial);
  let open = true;
  const graphRef: { current: Graph | null } = { current: graph };
  const authored: { current: CanvasData | null } = { current: initial };
  const pending: { current: FieldFrame | null } = { current: null };
  const pendingResize: { current: { width: number; height: number } | null } = { current: null };
  const dragging = { current: false };
  const contactState: { current: ContactState } = { current: IDLE_CONTACT };
  const established = { current: false };
  const intent = { current: 0 };
  const motion = () => DEFAULT_MOTION_PLANS;
  const recorder = options.cameraRoom ? createCameraRecorder(options.cameraRoom) : null;
  const view = createView(graph);
  const mark = (id: string | null) => id && options.isMark(id) ? id : null;
  const line = (event: unknown) => { const id = elementIdOf(event); return id && options.lineEnds(id) ? id : null; };

  const settleNames = () => settleFieldLabels(graph, authored.current, strengths, options.rank, motion(), dragging.current);

  /** The fit, once per canvas unless asked for. */
  let fitted = false, restored = false;
  /** A fitted canvas laid out again is looked at again: nothing asked for may end up out of sight. */
  let laidOut = false;
  const frameAll = async (force = false) => {
    if (!open || (!force && (fitted || restored))) return;
    const release = recorder?.hold();
    try { if (await fitField(graph, options.insets(), () => open)) fitted = true; } finally { release?.(); }
  };

  let fanOwner: string | null = null, fanSuspended = false;
  const queue = createFieldLane({
    graph: graphRef,
    holds: () => dragging.current || contactHoldsLane(contactState.current.phase),
    pending,
    pendingResize,
    authored,
    drawnIds: { current: new Set<string>() },
    drawnCount: { current: 0 },
    established,
    // A fitted canvas learns whether the remembered camera was put back.
    recorder: () => recorder && options.fit
      ? { ...recorder, restore: async (graph: Graph) => (restored = await recorder.restore(graph)) } : recorder,
    insets: options.insets,
    motion,
    lifecycle: () => LIFECYCLE,
    nodeMember: (id) => id,
    edgeMember: (id) => id,
    afterDraw: (_graph, drew) => {
      if (drew) settleNames();
      if (!fanSuspended) fan.commit(fanOwner);
      if (drew && options.fit) { void frameAll(laidOut); laidOut = false; }
    },
  });

  // Marks and lines have their own double-click: this is empty canvas only.
  if (options.fit) graph.on("canvas:dblclick", () => void frameAll(true));
  const contactBody = createFieldContact(graph, { state: contactState, publish: options.contact,
    material: () => MATERIAL_DEFAULTS, motion, settled: queue });
  const fan = createFan({ graph, motion, reduced: reducedMotion, moved: () => { view.announce(); pointer.scheduleLabels(); } });
  const picking = bindNamePicking(graph, host, {
    dragging: () => dragging.current,
    reachable: (id) => options.nameKind(id) !== null,
    pick: (id, button) => {
      const count = options.nameKind(id) === "count";
      if (button === 2 && !count) { pointer.removeAtPress(id, () => options.remove(id)); return; }
      pointer.holdHover();
      if (count) options.openCount(id); else options.selectLine(id);
    },
  });
  const neighbours = (owner: string) => {
    // Selection can name a mark whose entrance is still queued. Only the lines
    // drawn now can yield.
    if (!graph.hasNode(owner)) return [];
    return graph.getRelatedEdgesData(owner).map((edge) => String(edge.source === owner ? edge.target : edge.source));
  };
  const pointer = bindFieldPointer(graph, host, {
    dragging,
    contact: contactBody,
    intent,
    established,
    recorder: () => recorder,
    motion,
    subject: mark,
    hover: options.hover,
    title: (id) => id ? options.markTitle(id) : "",
    depth: options.dropped,
    select: options.selectMark,
    selectNothing: options.selectNothing,
    remove: options.remove,
    follow: (id, at) => {
      for (const name of options.follow(id, { x: at[0], y: at[1] })) restationFilament(graph, name.id, name.station);
    },
    harvest: (dropped) => {
      const positions = harvestFieldPositions(graph);
      if (positions.size) options.placed(positions, dropped);
    },
    moved: (id) => Boolean(id) && options.hasMoved(id!),
    // A frame that waited out a drag carries the mark where the drag began.
    restate: (id) => {
      const frame = pending.current, at = options.at(id);
      if (!frame || !at) return;
      pending.current = { ...frame, nodes: frame.nodes.map((node) =>
        node.id === id ? { ...node, style: { ...node.style, x: at.x, y: at.y } } : node) };
    },
    queue,
    settleLabels: settleNames,
    canvasClaimed: picking.claimed,
    press: (id, right) => {
      if (!right && fanYieldsToPress(fanOwner, id, neighbours)) { fan.suspend(); fanSuspended = true; }
    },
    dropped: (_id, moved) => {
      fanSuspended = false;
      if (!moved) fan.commit(fanOwner);
    },
    cancelled: () => { picking.reset(); fanSuspended = false; },
    released: () => {
      if (fanSuspended) { fanSuspended = false; fan.commit(fanOwner); }
    },
  });
  graph.on("edge:click", (event) => {
    if (pointer.swallowReleaseClick() || dragging.current) return;
    const id = line(event);
    if (id) options.selectLine(id);
  });
  graph.on("edge:contextmenu", (event) => {
    swallowMenu(event);
    const id = line(event);
    if (id) options.remove(id);
  });
  graph.on("edge:pointerenter", (event) => {
    pointer.holdHover();
    const id = line(event);
    host.title = id ? options.lineTitle(id) : "";
  });
  graph.on("edge:pointerleave", () => { host.title = ""; });
  const stopFonts = watchFonts(graph, options.measuresChanged);

  void graph.render().then(() => {
    if (open && !graph.destroyed) options.ready();
  }).catch((problem: unknown) => {
    if (open) console.error(problem);
  });
  // A canvas has no DOM to address; development builds expose the graph for
  // browser-automated geometry checks, under its own name.
  const handle = window as unknown as Record<string, Graph | undefined>;
  if (import.meta.env.DEV) handle[options.handleName] = graph;

  return {
    view,
    show: (scene, { members, arranged }) => {
      if (arranged) laidOut = true;
      const data = translate(scene);
      if (!data.nodes.length) {
        // No flight lands on a mark that left. An emptied field has no viewpoint
        // left to keep, so its next first placement is composed afresh; a field
        // whose marks are only hidden keeps the camera they were drawn under.
        cancelPan(graph);
        if (!members.size) established.current = false;
      }
      pending.current = { ...data, animateInitial: !options.standing, still: false, fieldIds: members,
        // A newer frame replacing an arrangement still waiting keeps its settle.
        arranged: arranged || (pending.current?.arranged ?? false) };
      queue();
    },
    // Queued with the frames, so a resize never races an animated draw.
    resize: (width, height) => { pendingResize.current = { width, height }; queue(); },
    fan: (owner) => { fanOwner = owner; fan.commit(owner); },
    reveal: (id) => revealElement(graph, id, { insets: options.insets, ends: options.lineEnds,
      established, intent, holding: () => dragging.current, hold: () => recorder?.hold() ?? (() => {}) }),
    holds: (id) => holdsElement(graph, id),
    dragging: () => dragging.current,
    close: () => {
      open = false;
      disposeGraph();
      pointer.dispose();
      picking.dispose();
      stopFonts();
      fan.dispose();
      contactBody.dispose();
      recorder?.dispose();
      pending.current = null; pendingResize.current = null; authored.current = null; graphRef.current = null;
      if (handle[options.handleName] === graph) delete handle[options.handleName];
      graph.destroy();
    },
  };
}
