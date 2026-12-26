/**
 * The canvas, as every page has it. It hands a scene to the renderer
 * (`src/g6`) and reports back what was done to a mark or a line, by its id on
 * the canvas. What a scene holds is for whoever draws it to say (`draw`), and
 * what a press means is for whoever is told; everything between the two is
 * here once: what is looked at, what a press freezes, where names stand, the
 * dots round what is selected, the fan, a drag, what arrives and what returns.
 *
 * A page has one job here: to say what it shows. If something should feel
 * different on one page, it is an option of this component or it is a mistake.
 */
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { flushSync } from "react-dom";
import { observeHostSize } from "../canvas/canvasHost";
import { contactOwnsPointer, IDLE_CONTACT, type ContactState } from "../canvas/canvasInteraction";
import { fanOwnerForSelection } from "../canvas/fan";
import type { Point } from "../canvas/fieldPlacement";
import type { CameraInsets } from "../canvas/framing";
import { movedNames, type NamePose } from "../canvas/namedLines";
import { orderScene } from "../canvas/paintOrder";
import { PassThrough } from "../canvas/PassThrough";
import { MATTER, type Matter, type Scene } from "../canvas/scene";
import { SelectionRing, type OwnEdge, type RingTarget } from "../canvas/SelectionRing";
import type { StationMemory, StationSubjects } from "../canvas/stations";
import type { VisibilityRank } from "../canvas/visibility";
import { NODE_BIRTH_PLAN } from "../design/motion";
import type { Room } from "../design/roles";
import { openCanvas, type FieldCanvas } from "../g6";

/** A callback that is always the newest one given, for a renderer that is handed it once. */
function useLatest<T>(value: T): { readonly current: T } {
  const ref = useRef(value);
  ref.current = value;
  return ref;
}

/** What is so on the canvas now, for whoever draws it. */
export type Looking = {
  /** Where marks are: a drag in flight is ahead of what was handed in. */
  positions: ReadonlyMap<string, Point>;
  /** What light and names answer to. Null for the pointer while a press owns it. */
  hovered: string | null;
  selected: string | null;
  /** The same two, as they were before a press: where names stand does not change under one. */
  subjects: StationSubjects;
  memory: StationMemory;
  /** The count a person opened, on a line that carries several names. */
  opened: string | null;
  /** Marks no longer selected whose dots are still becoming the edge they have at rest: the overlay draws it until they have. */
  settling: ReadonlySet<string>;
  matter: Matter;
};

export type Drawn = {
  scene: Scene;
  /** Every name and count on a line, and how it was placed. */
  poses: ReadonlyMap<string, NamePose>;
  /** The names that are showing. */
  named: ReadonlySet<string>;
  /** For a mark that has an edge of its own: what the overlay's dots stand in for. */
  edges?: ReadonlyMap<string, OwnEdge>;
};

const NONE: ReadonlySet<string> = new Set();

export function CanvasStage({ positions, depth, lines, draw, members, arrangeToken = 0, room, passThrough, standing = false, handleName, fit = false, cameraRoom, selected, reveal = null, insets, className = "", markTitle, lineTitle, onSelect, onPositions, onRemove }: {
  /** Where the marks on the canvas are, by id. A new map is the truth again, over any drag. */
  positions: ReadonlyMap<string, Point>;
  /** The marks a person put down, in the order they were put down. */
  depth: ReadonlyMap<string, number>;
  /** What a line that can be pressed joins, by its id on the canvas: its name's, or a stroke's that has something on it to press. */
  lines: ReadonlyMap<string, readonly [from: string, to: string]>;
  /** The scene, given what is so on the canvas now. Keep it the same function until what it shows changes. */
  draw: (looking: Looking) => Drawn;
  /**
   * Every mark the field holds, drawn or not: one hidden for now is still a
   * member, so hiding it fades it out where it stands rather than collapsing
   * it like a removal, and showing it again returns it rather than replaying
   * its birth. Defaults to the drawn marks.
   */
  members?: ReadonlySet<string>;
  /** Bumped when a person arranged the field: the one frame in which marks may move. */
  arrangeToken?: number;
  /** The palette it is drawn in. */
  room: Room;
  /** Draw the hidden part of a line across a mark it does not join: the line a stroke is drawn for. */
  passThrough?: (stroke: string) => string;
  /**
   * The field this canvas mounts with was there before: drawn from the start
   * and still. Without it, what the canvas opens with arrives.
   */
  standing?: boolean;
  /** The name this canvas goes by on `window` in development builds. */
  handleName: string;
  /** Frame every mark when first drawn, unless a remembered camera was put back, and on a double-click of empty canvas (O12). */
  fit?: boolean;
  /** Remember the camera through a refresh of this tab (O8.8), under this name. */
  cameraRoom?: string;
  /** The mark or line selected, by its id on the canvas. */
  selected: string | null;
  /** A mark to bring into view: an explicit Show on canvas or list choice. */
  reveal?: { id: string; token: number } | null;
  insets: CameraInsets;
  className?: string;
  /** What the pointer is told of a mark or a line it rests on. Empty when the canvas already says it. */
  markTitle: (id: string) => string;
  lineTitle: (id: string) => string;
  onSelect: (id: string | null) => void;
  onPositions: (positions: Map<string, Point>, droppedId?: string) => void;
  onRemove?: (id: string) => void;
}) {
  const hostRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<FieldCanvas | null>(null);
  /** The renderer, once it can be told what to show. */
  const [canvas, setCanvas] = useState<FieldCanvas | null>(null);
  const [mountedStanding] = useState(standing);
  const [stageSize, setStageSize] = useState({ width: 0, height: 0 });
  /** Counts the times fonts finished loading: every name is then measured again. */
  const [measures, setMeasures] = useState(0);
  const [contact, setContact] = useState<ContactState>(IDLE_CONTACT);
  const [hovered, setHovered] = useState<string | null>(null);
  const [opened, setOpened] = useState<string | null>(null);

  // Under a press the pointer is on its way somewhere: what is lit and where
  // names stand keep the answer they had before it.
  const pressed = contactOwnsPointer(contact.phase);
  const litHover = pressed ? null : hovered;
  const frozenSubjects = useRef({ hovered, selected });
  const subjects = useMemo(() => {
    if (pressed) return frozenSubjects.current;
    return frozenSubjects.current = { hovered, selected };
  }, [hovered, selected, pressed]);
  const matter = MATTER[room];

  /**
   * Where marks are, a drag in flight included. Adopted only when a new map is
   * handed in: a render in between must not put a mark a person just moved
   * back where it was.
   */
  const liveRef = useRef(new Map(positions));
  const adoptedRef = useRef(positions);
  if (!canvasRef.current?.dragging() && adoptedRef.current !== positions) {
    adoptedRef.current = positions;
    liveRef.current = new Map(positions);
  }

  /**
   * Marks that were selected and have an edge at rest. Each keeps its overlay
   * until its dots are that edge again (`moving`), and then until the canvas
   * has drawn it (`still`), so there is never a frame with none.
   */
  const [settling, setSettling] = useState<ReadonlyMap<string, "moving" | "still">>(new Map());
  const [was, setWas] = useState(selected);
  const edgesRef = useRef<ReadonlyMap<string, OwnEdge>>(new Map());
  if (was !== selected) {
    setWas(selected);
    const next = new Map(settling);
    if (was && positions.has(was) && edgesRef.current.get(was)?.resting != null) next.set(was, "moving");
    if (selected) next.delete(selected);
    if (next.size || settling.size) setSettling(next);
  }
  const stopped = (id: string) => setSettling((now) => now.get(id) === "moving" ? new Map(now).set(id, "still") : now);

  const stationMemory = useRef<StationMemory>(new Map());

  const drawn = useMemo(() => {
    const moving = [...settling].flatMap(([id, how]) => how === "moving" ? [id] : []);
    const now = draw({ positions: liveRef.current, hovered: litHover, selected, subjects, memory: stationMemory.current, opened,
      settling: moving.length ? new Set(moving) : NONE, matter });
    orderScene(now.scene, depth, { selected, hovered: litHover });
    return now;
    // `measures` changes what a name measures without changing any input.
  }, [draw, depth, matter, selected, subjects, opened, litHover, settling, measures]);
  const { scene, poses, named } = drawn;
  const marks = useMemo(() => new Map(scene.marks.map((mark) => [mark.id, mark])), [scene]);
  const resting = useRef(new Map<string, OwnEdge>());
  for (const [id, edge] of drawn.edges ?? []) resting.current.set(id, edge);
  edgesRef.current = resting.current;

  // The renderer is opened once and asks for these as things happen, so it is
  // always answered from the newest render.
  const latest = useLatest({ marks, positions, depth, lines, poses, named, litHover, selected, insets, opened, markTitle, lineTitle, onSelect, onPositions, onRemove });
  /** A line picked on the canvas, as against one reached from a panel. */
  const pickedLine = useRef<string | null>(null);

  useEffect(() => {
    const host = hostRef.current;
    if (!host) return;
    const selectLine = (id: string) => { setOpened(null); pickedLine.current = id; latest.current.onSelect(id); };
    const opening = openCanvas(host, {
      standing: mountedStanding ? scene : null,
      fit,
      cameraRoom,
      handleName,
      insets: () => latest.current.insets,
      isMark: (id) => latest.current.positions.has(id),
      lineEnds: (id) => { const ends = latest.current.lines.get(id); return ends ? [...ends] : null; },
      nameKind: (id) => {
        const pose = latest.current.poses.get(id);
        return pose ? pose.count ? "count" : "name" : null;
      },
      markTitle: (id) => latest.current.markTitle(id),
      lineTitle: (id) => latest.current.lineTitle(id),
      dropped: () => latest.current.depth,
      depthOf: (id) => latest.current.marks.get(id)?.depth ?? null,
      rank: (id) => { const now = latest.current; return rankOf(id, now.poses, now.named, now.litHover, now.selected); },
      at: (id) => liveRef.current.get(id),
      hasMoved: (id) => {
        const live = liveRef.current.get(id), stored = latest.current.positions.get(id);
        return !!live && !!stored && (live.x !== stored.x || live.y !== stored.y);
      },
      follow: (id, at) => {
        liveRef.current.set(id, at);
        return movedNames(id, liveRef.current, latest.current.poses);
      },
      placed: (moved, droppedId) => {
        liveRef.current = new Map([...liveRef.current, ...moved]);
        latest.current.onPositions(moved, droppedId);
      },
      ready: () => setCanvas(opening),
      measuresChanged: () => setMeasures((count) => count + 1),
      contact: setContact,
      hover: setHovered,
      selectMark: (id) => { setOpened(null); latest.current.onSelect(id); },
      selectNothing: () => { setOpened(null); latest.current.onSelect(null); },
      selectLine,
      openCount: (id) => setOpened(latest.current.opened === id ? null : id),
      remove: (id) => latest.current.onRemove?.(id),
    });
    canvasRef.current = opening;
    return () => {
      canvasRef.current = null;
      setCanvas(null);
      opening.close();
    };
    // Opened once; what changes afterwards is shown, not opened again.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  /** Marks drawn at least once: only those come back rather than arrive. */
  const everDrawn = useRef(new Set<string>());
  const drawnArrangement = useRef(arrangeToken);
  const membersRef = useLatest(members);
  useEffect(() => {
    if (!canvas || !stageSize.width || !stageSize.height) return;
    const memberIds = membersRef.current ?? latest.current.positions;
    // A member counts as standing (kept when hidden, returning when shown)
    // only once it has been drawn: a record placed while its table was hidden
    // is born when it is first shown.
    const drawnNow = new Set([...scene.marks, ...scene.lines].map((item) => item.id));
    for (const id of drawnNow) everDrawn.current.add(id);
    for (const id of everDrawn.current) if (!memberIds.has(id) && !drawnNow.has(id)) everDrawn.current.delete(id);
    const known = new Set([...memberIds.keys()].filter((id) => everDrawn.current.has(id)));
    canvas.show(scene, { members: known, arranged: arrangeToken !== drawnArrangement.current });
    drawnArrangement.current = arrangeToken;
  }, [scene, canvas, stageSize.height, stageSize.width, arrangeToken]);

  // The overlay lets go of a mark's dots in the frame in which the canvas draws them.
  useEffect(() => {
    const still = [...settling].flatMap(([id, how]) => how === "still" ? [id] : []);
    if (!still.length || !canvas) return;
    let frame = 0;
    const look = () => {
      // The canvas paints in this same frame, so the overlay must be gone in it, not after it.
      if (canvas.view.closed || still.every((id) => !positions.has(id) || canvas.view.hasEdge(id)))
        return flushSync(() => setSettling((now) => new Map([...now].filter(([id, how]) => how !== "still" || !still.includes(id)))));
      frame = requestAnimationFrame(look);
    };
    frame = requestAnimationFrame(look);
    return () => cancelAnimationFrame(frame);
  }, [canvas, positions, settling]);

  // The fan opens on a selected mark. Selecting one of its lines on the canvas
  // keeps it open; selecting that line from anywhere else does not.
  const fannedFor = useRef<string | null>(null);
  const fanOwner = useRef<string | null>(null);
  useEffect(() => {
    if (!canvas) return;
    if (fannedFor.current !== selected) {
      const ends = selected ? lines.get(selected) : undefined;
      fanOwner.current = selected && pickedLine.current === selected
        ? fanOwnerForSelection(selected, ends ? { from: ends[0], to: ends[1] } : null, fanOwner.current)
        : selected;
      fannedFor.current = selected;
      pickedLine.current = null;
    }
    canvas.fan(fanOwner.current);
  }, [canvas, selected, lines]);

  // A mark removed or hidden under the pointer sends no pointer leave: its
  // hover goes with it, or the dead id keeps the light from the selection.
  useEffect(() => {
    if (hovered && !positions.has(hovered)) setHovered(null);
  }, [positions, hovered]);
  useEffect(() => {
    if (opened && !poses.has(opened)) setOpened(null);
  }, [opened, poses]);

  // Resizing is not new matter: the renderer follows the host, the camera stays.
  useEffect(() => {
    const host = hostRef.current;
    if (!host) return;
    return observeHostSize(host, (width, height) => {
      canvasRef.current?.resize(width, height);
      setStageSize((current) => current.width === width && current.height === height ? current : { width, height });
    });
  }, []);

  const revealId = reveal?.id ?? null, revealToken = reveal?.token ?? 0;
  useEffect(() => {
    if (canvas && revealId && revealToken) return canvas.reveal(revealId);
  }, [canvas, revealId, revealToken]);

  const ringGone = useCallback((id: string) => !latest.current.positions.has(id) && !latest.current.lines.has(id), [latest]);
  const ringDelay = useMemo(() => canvas && selected && !canvas.holds(selected) ? NODE_BIRTH_PLAN.durationMs : 0, [canvas, selected]);
  const aroundMark = (id: string): RingTarget | null => {
    const mark = marks.get(id);
    return mark ? { around: "mark", id, shape: mark.shape, width: mark.width, height: mark.height } : null;
  };
  /** One for each mark with an edge of its own, so one taken up again goes on from where its dots had got to. */
  const own = [...new Set([...settling.keys(), ...(selected && drawn.edges?.has(selected) ? [selected] : [])])].flatMap((id) => aroundMark(id) ?? []);
  const target: RingTarget | null = !selected || drawn.edges?.has(selected) ? null
    : aroundMark(selected) ?? (lines.has(selected) ? { around: "name", id: selected } : null);
  /** The pair a line joins, whichever way round, so either line of a pair lights its one stroke. */
  const pairOf = (id: string | null) => {
    const ends = id ? lines.get(id) : undefined;
    return ends ? [...ends].sort().join("\u0000") : null;
  };
  const selectedPair = pairOf(selected);

  return <div className={`world__stage ${className}`} data-contact-phase={contact.phase} data-canvas-treatment="canonical">
    <div className="world__surface" ref={hostRef} />
    {passThrough && <PassThrough view={canvas?.view ?? null} referenceOf={passThrough} color={matter.onMark} traceToken={scene}
      lit={(stroke) => selectedPair !== null && pairOf(passThrough(stroke)) === selectedPair} />}
    {own.map((ring) => <SelectionRing key={ring.id} view={canvas?.view ?? null} target={ring} color={matter.mark} traceToken={scene} gone={ringGone}
      edge={resting.current.get(ring.id)} leaving={ring.id !== selected} onStill={() => stopped(ring.id)} arrivalDelay={ring.id === selected ? ringDelay : 0} />)}
    <SelectionRing view={canvas?.view ?? null} target={target} color={matter.mark} arrivalDelay={ringDelay} traceToken={scene} gone={ringGone} />
  </div>;
}

/** Which of two overlapping names yields: see `canvas/visibility.ts`. */
function rankOf(id: string, poses: ReadonlyMap<string, NamePose>, named: ReadonlySet<string>, hover: string | null, selected: string | null): VisibilityRank {
  // A mark has the names of its lines with it, as in `paintOrder.ts`.
  const pose = poses.get(id), of = (looked: string | null) => looked !== null && (looked === (pose?.owner ?? id) || pose?.from === looked || pose?.to === looked);
  return { selection: of(selected), hover: of(hover), named: named.has(id), kind: 0 };
}
