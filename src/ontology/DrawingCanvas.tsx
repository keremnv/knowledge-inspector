/**
 * A drawing (`drawing.ts`) on the canvas every page has
 * (`stage/CanvasStage.tsx`). Whoever uses it says what is drawn, and hears
 * what a person did in the drawing's own terms: a mark or a link selected, a
 * folded item opened, a mark moved, something taken off.
 */
import { useCallback, useMemo, useRef } from "react";
import type { Point } from "../canvas/fieldPlacement";
import type { CameraInsets } from "../canvas/framing";
import { nameLines } from "../canvas/text";
import type { SquareFace } from "../design/language";
import type { Room } from "../design/roles";
import { CanvasStage, type Looking } from "../stage/CanvasStage";
import { drawScene, joinOf, linesOf, nameId, type Drawing } from "./drawing";

const NO_INSETS: CameraInsets = { left: 0, right: 0, top: 0, bottom: 0 };
const NOTHING: ReadonlyMap<string, number> = new Map();

export function DrawingCanvas({ drawing, members, depth = NOTHING, room, face, names, notes, glow, grooves, selected, reveal, arrangeToken = 0, standing = false, cameraRoom, insets = NO_INSETS, handleName, className, onSelect, onOpen, onMoved, onRemove }: {
  drawing: Drawing;
  /** Every mark it holds, drawn or not. */
  members?: ReadonlySet<string>;
  /** The marks a person put down, in the order they were put down. */
  depth?: ReadonlyMap<string, number>;
  room: Room;
  face?: SquareFace;
  /** Whether lines say their names, and marks the words under theirs, while nobody looks at them. */
  names?: boolean;
  notes?: boolean;
  /** What is near the mark one looks at brightens a little too. */
  glow?: boolean;
  /** Light on a disc is as on a record. */
  grooves?: boolean;
  /** A mark's id, or a join's. */
  selected: string | null;
  reveal?: { id: string; token: number } | null;
  /** Bumped when a person asked for marks to be laid out again: the one time they move by themselves. */
  arrangeToken?: number;
  /** It was there before, and so does not arrive. */
  standing?: boolean;
  cameraRoom?: string;
  insets?: CameraInsets;
  handleName: string;
  className?: string;
  onSelect: (id: string | null) => void;
  /** A folded item's bead, or its name, was pressed. */
  onOpen: (id: string) => void;
  onMoved: (positions: ReadonlyMap<string, Point>, droppedId?: string) => void;
  /** Right press on a mark, or on a line's name. */
  onRemove?: (id: string) => void;
}) {
  const positions = useMemo(() => new Map(drawing.items.map((item) => [item.id, { x: item.at[0], y: item.at[1] }])), [drawing]);
  const lines = useMemo(() => linesOf(drawing), [drawing]);
  // Laid out again, every name goes back to the middle of its line: that is where room was left for it.
  const laidOut = useRef(arrangeToken);
  const draw = useCallback((looking: Looking) => {
    if (laidOut.current !== arrangeToken) { laidOut.current = arrangeToken; looking.memory.clear(); }
    return drawScene(drawing, { ...looking, face, names, notes, glow, grooves });
  }, [drawing, face, names, notes, glow, grooves, arrangeToken]);
  /** A mark is itself on the canvas, and a join is its name. */
  const here = (id: string | null) => id === null || positions.has(id) ? id : nameId(id);
  const brought = useMemo(() => reveal && { ...reveal, id: positions.has(reveal.id) ? reveal.id : nameId(reveal.id) }, [reveal]);
  const nameOf = (id: string) => drawing.items.find((item) => item.id === id)?.name ?? id;
  const folded = (id: string) => drawing.joins.find((join) => join.id === id)?.folded;
  return <CanvasStage className={className} positions={positions} depth={depth} lines={lines} draw={draw} members={members} arrangeToken={arrangeToken}
    room={room} standing={standing} handleName={handleName} fit cameraRoom={cameraRoom} selected={here(selected)} reveal={brought} insets={insets}
    markTitle={(id) => { const name = nameOf(id); return nameLines(name).cut ? name : ""; }}
    // Several on one line go both ways, and there it cannot say which goes where.
    lineTitle={(id) => { const join = drawing.joins.find((join) => join.id === joinOf(id)); return join?.name ? [nameOf(join.from), join.name, nameOf(join.to)].join(" ") : ""; }}
    onSelect={(id) => {
      const join = id === null ? null : joinOf(id), item = join === null ? undefined : folded(join);
      if (item) onOpen(item.id); else onSelect(join ?? id);
    }}
    onPositions={onMoved}
    onRemove={(id) => onRemove?.(joinOf(id) ?? id)} />;
}
