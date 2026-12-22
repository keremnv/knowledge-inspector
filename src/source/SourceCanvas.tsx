import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { observeHostSize } from "../canvas/canvasHost";
import { contactOwnsPointer, IDLE_CONTACT, type ContactState } from "../canvas/canvasInteraction";
import { fanOwnerForSelection } from "../canvas/fan";
import type { Point } from "../canvas/fieldPlacement";
import type { CameraInsets } from "../canvas/framing";
import { orderScene } from "../canvas/paintOrder";
import { PassThrough } from "../canvas/PassThrough";
import { SelectionRing, type RingTarget } from "../canvas/SelectionRing";
import type { StationMemory } from "../canvas/stations";
import { markNameCut } from "../canvas/text";
import type { VisibilityRank } from "../canvas/visibility";
import type { MarkMeaning } from "../design/language";
import { NODE_BIRTH_PLAN } from "../design/motion";
import { ROOMS, type Room } from "../design/roles";
import { openCanvas, type FieldCanvas } from "../g6";
import { sourceConnectionName, sourceKeyLabel, type SourceField } from "./sourceField";
import type { SourcePresentation } from "./sourcePresentation";
import { movedNames, sourceAttention, sourceCarrierReference, sourceScene, type NamePose } from "./sourceScene";
import "../canvas/fieldStage.css";

/** A callback that is always the newest one given, for a renderer that is handed it once. */
function useLatest<T>(value: T): { readonly current: T } {
  const ref = useRef(value);
  ref.current = value;
  return ref;
}

/**
 * One canvas of the Source workspace: records with the references between
 * them, or, in the schema view, tables with theirs.
 *
 * It turns the field a person built into a scene (`sourceScene.ts`), hands it
 * to the renderer (`src/g6`), and reports back what was done to a mark or a
 * line by its element id. The workspace decides what that means. How anything
 * is drawn or moved is not here either.
 */
export function SourceCanvas({ field, members, arrangeToken = 0, room, marks, selected, reveal, insets, onSelect, onPositions, onRemove, presentation, labels: names, cameraRoom, standing = false, handleName, namedAtRest = false, fit = false, passThrough = false }: {
  field: SourceField;
  /**
   * Every mark the field holds, drawn or not. `field` is what is drawn: a
   * record `show` hides is still a member, so hiding it fades it out where it
   * stands rather than collapsing it like a removal, and showing it again
   * returns it rather than replaying its birth. Defaults to the drawn marks.
   */
  members?: ReadonlySet<string>;
  /** Bumped when a person arranged the field (separate, undo separate): the one frame in which marks may move. */
  arrangeToken?: number;
  /** The palette it is drawn in. */
  room: Room;
  /** What a mark stands for here. */
  marks: MarkMeaning;
  /** Draw the hidden part of a line across a mark it does not join (`PassThrough`). The records only (O12). */
  passThrough?: boolean;
  /**
   * The field this canvas mounts with is a remembered one (O8.8): drawn from
   * the start and still, so the remembered camera is the viewpoint rather than
   * a first placement's framing.
   */
  standing?: boolean;
  /** The name this canvas goes by on `window` in development builds. */
  handleName: string;
  /** Every connection named at rest: the "names" toggle (O12). */
  namedAtRest?: boolean;
  /** Frame every mark when first drawn, unless a remembered camera was put back, and on a double-click of empty canvas (O12). */
  fit?: boolean;
  /** Remember the camera through a refresh of this tab (O8.8), under this name. */
  cameraRoom?: string;
  presentation: SourcePresentation;
  /** Each mark's name by element id (O17); a mark not named here is called by its key. */
  labels?: ReadonlyMap<string, string>;
  /** The mark or line the Reader is open on, by element id. */
  selected: string | null;
  /** A mark to bring into view: an explicit Show on canvas or list choice. */
  reveal: { id: string; token: number } | null;
  insets: CameraInsets;
  onSelect: (elementId: string | null) => void;
  onPositions: (positions: Map<string, Point>, droppedId?: string) => void;
  onRemove: (elementId: string) => void;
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
  /** The count a person opened, on a line that carries several names. */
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
  const matter = ROOMS[room];

  /**
   * Where marks are, a drag in flight included. Adopted from the field only
   * when it hands over a new map: a render in between must not put a mark a
   * person just moved back where it was.
   */
  const liveRef = useRef(new Map(field.positions));
  const adoptedRef = useRef(field.positions);
  if (!canvasRef.current?.dragging() && adoptedRef.current !== field.positions) {
    adoptedRef.current = field.positions;
    liveRef.current = new Map(field.positions);
  }

  const attention = useMemo(() => sourceAttention(field, litHover, selected, namedAtRest), [field, litHover, selected, namedAtRest]);
  const labels = useMemo(
    () => new Map(field.records.map((record) => [record.elementId, names?.get(record.elementId) ?? sourceKeyLabel(record.table, record.key)])),
    [field.records, names],
  );
  const references = useMemo(() => new Map(field.references.map((reference) => [reference.elementId, reference])), [field.references]);

  const stationMemory = useRef<StationMemory>(new Map());
  const { scene, poses, named } = useMemo(() => {
    const drawn = sourceScene(field, { marks, positions: liveRef.current, names: labels, matter, selected, subjects,
      memory: stationMemory.current, attention, presentation, opened });
    orderScene(drawn.scene, field.depth, (id) => rankOf(id, drawn.poses, drawn.named, litHover, selected));
    return drawn;
    // `measures` changes what a name measures without changing any input.
  }, [field, marks, labels, matter, selected, presentation, attention, subjects, opened, litHover, measures]);

  // The renderer is opened once and asks for these as things happen, so it is
  // always answered from the newest render.
  const latest = useLatest({ field, labels, references, poses, named, litHover, selected, insets, opened, onSelect, onPositions, onRemove });
  /** A line picked on the canvas, as against one reached from a table or the Reader. */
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
      isMark: (id) => latest.current.field.positions.has(id),
      lineEnds: (id) => {
        const reference = latest.current.references.get(id);
        return reference ? [reference.child, reference.parent] : null;
      },
      nameKind: (id) => {
        const pose = latest.current.poses.get(id);
        return pose ? pose.count ? "count" : "name" : null;
      },
      markTitle: (id) => {
        const name = latest.current.labels.get(id) ?? "";
        return markNameCut(name) ? name.replace("\n", " · ") : "";
      },
      lineTitle: (id) => {
        const reference = latest.current.references.get(id);
        return reference ? sourceConnectionName(reference, (mark) => latest.current.labels.get(mark) ?? mark) : "";
      },
      dropped: () => latest.current.field.depth,
      rank: (id) => { const now = latest.current; return rankOf(id, now.poses, now.named, now.litHover, now.selected); },
      at: (id) => liveRef.current.get(id),
      hasMoved: (id) => {
        const live = liveRef.current.get(id), stored = latest.current.field.positions.get(id);
        return !!live && !!stored && (live.x !== stored.x || live.y !== stored.y);
      },
      follow: (id, at) => {
        liveRef.current.set(id, at);
        return movedNames(id, liveRef.current, latest.current.poses);
      },
      placed: (positions, droppedId) => {
        liveRef.current = new Map([...liveRef.current, ...positions]);
        latest.current.onPositions(positions, droppedId);
      },
      ready: () => setCanvas(opening),
      measuresChanged: () => setMeasures((count) => count + 1),
      contact: setContact,
      hover: setHovered,
      selectMark: (id) => { setOpened(null); latest.current.onSelect(id); },
      selectNothing: () => { setOpened(null); latest.current.onSelect(null); },
      selectLine,
      openCount: (id) => setOpened(latest.current.opened === id ? null : id),
      remove: (id) => latest.current.onRemove(id),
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
    const memberIds = membersRef.current ?? latest.current.field.positions;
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

  // The fan opens on a selected mark. Selecting one of its lines on the canvas
  // keeps it open; selecting that line from anywhere else does not.
  const fannedFor = useRef<string | null>(null);
  const fanOwner = useRef<string | null>(null);
  useEffect(() => {
    if (!canvas) return;
    if (fannedFor.current !== selected) {
      const reference = selected ? references.get(selected) : undefined;
      fanOwner.current = selected && pickedLine.current === selected
        ? fanOwnerForSelection(selected, reference ? { from: reference.child, to: reference.parent } : null, fanOwner.current)
        : selected;
      fannedFor.current = selected;
      pickedLine.current = null;
    }
    canvas.fan(fanOwner.current);
  }, [canvas, selected, references]);

  // A mark removed or hidden under the pointer sends no pointer leave: its
  // hover goes with it, or the dead id keeps the light from the selection.
  useEffect(() => {
    if (hovered && !field.positions.has(hovered)) setHovered(null);
  }, [field.positions, hovered]);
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

  const ringTarget = useMemo<RingTarget | null>(() => !selected ? null
    : field.positions.has(selected) ? { around: "mark", id: selected }
      : references.has(selected) ? { around: "name", id: selected } : null, [references, field.positions, selected]);
  const ringGone = useCallback((id: string) => !latest.current.field.positions.has(id) && !latest.current.references.has(id), [latest]);
  const ringDelay = useMemo(() => canvas && selected && !canvas.holds(selected) ? NODE_BIRTH_PLAN.durationMs : 0, [canvas, selected]);
  /** The pair a line joins, whichever way round, so either reference of a pair lights its one stroke. */
  const pairOf = (id: string | null) => {
    const reference = id ? references.get(id) : undefined;
    return reference ? [reference.child, reference.parent].sort().join("\u0000") : null;
  };
  const selectedPair = pairOf(selected);

  return <div className="world__stage source-field__stage" data-contact-phase={contact.phase} data-canvas-treatment="canonical">
    <div className="world__surface" ref={hostRef} />
    {passThrough && <PassThrough view={canvas?.view ?? null} referenceOf={sourceCarrierReference} color={matter.onMark} traceToken={scene}
      lit={(stroke) => selectedPair !== null && pairOf(sourceCarrierReference(stroke)) === selectedPair} />}
    <SelectionRing view={canvas?.view ?? null} target={ringTarget} color={matter.mark} arrivalDelay={ringDelay} traceToken={scene} gone={ringGone} />
  </div>;
}

/** Which of two overlapping names is in front: see `canvas/visibility.ts`. */
function rankOf(id: string, poses: ReadonlyMap<string, NamePose>, named: ReadonlySet<string>, hover: string | null, selected: string | null): VisibilityRank {
  const owner = poses.get(id)?.owner ?? id;
  return { selection: owner === selected, hover: owner === hover, named: named.has(id), kind: 0 };
}
