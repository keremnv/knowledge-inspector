/**
 * One canvas of a drawing (`drawing.ts`), through the application's renderer.
 * Whoever uses it says what is drawn and hears what a person did: a mark or a
 * line pressed, a folded item opened, a mark moved or removed.
 */
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { flushSync } from "react-dom";
import { observeHostSize } from "../canvas/canvasHost";
import type { Point } from "../canvas/fieldPlacement";
import type { CameraInsets } from "../canvas/framing";
import { orderScene } from "../canvas/paintOrder";
import { SelectionRing, type OwnEdge } from "../canvas/SelectionRing";
import type { StationMemory } from "../canvas/stations";
import { markNameCut } from "../canvas/text";
import { markLook, type SquareFace } from "../design/language";
import { ROOMS, type Room } from "../design/roles";
import { openCanvas, type FieldCanvas } from "../g6";
import { drawScene, type Drawing } from "./drawing";

const NO_INSETS: CameraInsets = { left: 0, right: 0, top: 0, bottom: 0 };

export function DrawingCanvas({ drawing, room, face, selected, reveal, arrangeToken = 0, insets = NO_INSETS, handleName, className = "", onSelect, onOpen, onMoved, onRemove }: {
  drawing: Drawing;
  room: Room;
  face?: SquareFace;
  /** A mark's id, or a line's. */
  selected: string | null;
  /** A mark to bring into view. */
  reveal?: { id: string; token: number } | null;
  /** Bumped when a person asked for marks to be laid out again: the one time they move by themselves. */
  arrangeToken?: number;
  insets?: CameraInsets;
  handleName: string;
  className?: string;
  onSelect: (id: string | null) => void;
  /** A folded item's bead, or its name, was pressed. */
  onOpen: (id: string) => void;
  onMoved: (positions: ReadonlyMap<string, Point>) => void;
  onRemove?: (id: string) => void;
}) {
  const host = useRef<HTMLDivElement>(null);
  const [canvas, setCanvas] = useState<FieldCanvas | null>(null);
  const [measures, setMeasures] = useState(0);
  const [hovered, setHovered] = useState<string | null>(null);
  const memory = useRef<StationMemory>(new Map());
  const matter = ROOMS[room];

  /** Where marks are, a drag in flight included. The drawing is the truth again once it hands over new places. */
  const live = useRef(new Map<string, Point>()), adopted = useRef<Drawing | null>(null);
  if (adopted.current !== drawing && !canvas?.dragging()) {
    adopted.current = drawing;
    live.current = new Map(drawing.items.map((item) => [item.id, { x: item.at[0], y: item.at[1] }]));
  }
  /**
   * Marks that were selected and are dotted at rest. Each keeps its overlay
   * until its dots lie where the canvas draws them (`moving`), and then until
   * the canvas has drawn them (`still`), so there is never a frame with none.
   */
  const [settling, setSettling] = useState<ReadonlyMap<string, "moving" | "still">>(new Map());
  const [was, setWas] = useState(selected);
  if (was !== selected) {
    setWas(selected);
    const next = new Map(settling);
    if (was && drawing.items.some((item) => item.id === was && markLook(item.is, item).edge)) next.set(was, "moving");
    if (selected) next.delete(selected);
    setSettling(next);
  }
  const stopped = (id: string) => setSettling((now) => now.get(id) === "moving" ? new Map(now).set(id, "still") : now);

  const drawn = useMemo(() => {
    const now = drawScene(drawing, { positions: live.current, hovered, selected, memory: memory.current, face,
      settling: new Set([...settling].flatMap(([id, how]) => how === "moving" ? [id] : [])) }, matter);
    orderScene(now.scene, new Map(), (id) => ({ selection: id === selected, hover: id === hovered, named: true, kind: 0 }));
    return now;
    // `measures` changes what a name measures without changing any input.
  }, [drawing, hovered, selected, settling, face, matter, measures]);
  const now = { drawn, insets, drawing, hovered, ringed: drawn.ring(selected)?.id, onSelect, onOpen, onMoved, onRemove };
  const latest = useRef(now);
  latest.current = now;

  useEffect(() => {
    const element = host.current!;
    const press = (id: string) => {
      const join = latest.current.drawn.joinOf.get(id);
      if (join) (join.folded ? latest.current.onOpen(join.folded.id) : latest.current.onSelect(join.id));
    };
    const opening = openCanvas(element, {
      standing: latest.current.drawn.scene, fit: true, handleName,
      insets: () => latest.current.insets,
      isMark: (id) => latest.current.drawn.positions.has(id),
      lineEnds: (id) => { const join = latest.current.drawn.joinOf.get(id); return join ? [join.from, join.to] : null; },
      nameKind: (id) => latest.current.drawn.names.has(id) ? "name" : null,
      markTitle: (id) => { const name = latest.current.drawing.items.find((item) => item.id === id)?.name ?? ""; return markNameCut(name) ? name : ""; },
      lineTitle: () => "",
      dropped: () => new Map(),
      rank: (id) => ({ selection: id === latest.current.ringed, hover: id === latest.current.hovered, named: true, kind: 0 }),
      at: (id) => live.current.get(id),
      hasMoved: () => true,
      follow: (id, at) => {
        live.current.set(id, at);
        return [...latest.current.drawn.names].flatMap(([name, placed]) =>
          placed.from === id || placed.to === id ? [{ id: name, station: placed.station(live.current) }] : []);
      },
      placed: (positions) => {
        live.current = new Map([...live.current, ...positions]);
        latest.current.onMoved(new Map(live.current));
      },
      ready: () => setCanvas(opening),
      measuresChanged: () => setMeasures((count) => count + 1),
      contact: () => {},
      hover: setHovered,
      selectMark: (id) => latest.current.onSelect(id),
      selectNothing: () => latest.current.onSelect(null),
      selectLine: press, openCount: press,
      remove: (id) => { if (latest.current.drawn.positions.has(id)) latest.current.onRemove?.(id); },
    });
    const stop = observeHostSize(element, opening.resize);
    return () => { stop(); setCanvas(null); opening.close(); };
    // Opened once; what changes afterwards is shown, not opened again.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const arranged = useRef(arrangeToken);
  useEffect(() => {
    if (!canvas) return;
    canvas.show(drawn.scene, { members: new Set(drawn.positions.keys()), arranged: arrangeToken !== arranged.current });
    arranged.current = arrangeToken;
  }, [canvas, drawn, arrangeToken]);
  // A mark taken away under the pointer sends no leave.
  useEffect(() => { if (hovered && !drawn.positions.has(hovered)) setHovered(null); }, [hovered, drawn]);
  useEffect(() => { canvas?.fan(selected && drawn.positions.has(selected) ? selected : null); }, [canvas, selected, drawn]);
  const revealId = reveal?.id, revealToken = reveal?.token ?? 0;
  useEffect(() => { if (canvas && revealId && revealToken) return canvas.reveal(revealId); }, [canvas, revealId, revealToken]);

  // Handed back once the canvas has painted the dots itself, or the mark is gone.
  useEffect(() => {
    const still = [...settling].flatMap(([id, how]) => how === "still" ? [id] : []);
    if (!still.length || !canvas) return;
    let frame = 0;
    const look = () => {
      // The canvas paints in this same frame, so the overlay must be gone in it, not after it.
      if (canvas.view.closed || still.every((id) => !drawn.positions.has(id) || canvas.view.hasEdge(id)))
        return flushSync(() => setSettling((now) => new Map([...now].filter(([id, how]) => how !== "still" || !still.includes(id)))));
      frame = requestAnimationFrame(look);
    };
    frame = requestAnimationFrame(look);
    return () => cancelAnimationFrame(frame);
  }, [canvas, drawn, settling]);

  const target = useMemo(() => drawn.ring(selected), [drawn, selected]);
  const rings = [...new Set([...settling.keys(), ...(target?.around === "mark" ? [target.id] : [])])].flatMap((id) => {
    const mark = drawn.ring(id);
    return mark?.around === "mark" ? [mark] : [];
  });
  const resting = useRef(new Map<string, OwnEdge>());
  for (const [id, edge] of drawn.edges) resting.current.set(id, edge);
  const gone = useCallback((id: string) => !latest.current.drawn.positions.has(id) && !latest.current.drawn.names.has(id), []);
  return <div className={`world__stage ${className}`} style={{ background: matter.field }}>
    <div className="world__surface" ref={host} />
    {/* One for each mark, so a mark taken up again goes on from where its dots had got to. */}
    {rings.map((ring) => <SelectionRing key={ring.id} view={canvas?.view ?? null} target={ring} color={matter.mark} traceToken={drawn} gone={gone}
      edge={resting.current.get(ring.id)} leaving={ring.id !== selected} onStill={() => stopped(ring.id)} />)}
    <SelectionRing view={canvas?.view ?? null} target={target?.around === "name" ? target : null} color={matter.mark} traceToken={drawn} gone={gone} />
  </div>;
}
