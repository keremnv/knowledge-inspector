/**
 * How far to move the camera so something reads in what the panels leave.
 * Boxes in, a distance out: no renderer.
 */

/** What the panels cover of the canvas, from each edge. */
export type CameraInsets = {
  left: number;
  right: number;
  top: number;
  bottom: number;
};

/** A rectangle in screen pixels of the canvas. */
export type Box = { left: number; top: number; right: number; bottom: number };

/** Smaller than this, the remainder has nowhere to bring anything. */
const ROOM_MIN = 48;

/** What the overlays leave of the host: where a reveal may bring things. */
export function visibleRoom(
  width: number,
  height: number,
  insets: CameraInsets,
): Box | null {
  const room = {
    left: insets.left,
    top: insets.top,
    right: width - insets.right,
    bottom: height - insets.bottom,
  };
  return room.right - room.left < ROOM_MIN || room.bottom - room.top < ROOM_MIN
    ? null
    : room;
}

/** The smallest box holding all of these. */
export function unionBox(boxes: readonly Box[]): Box | null {
  if (!boxes.length) return null;
  return {
    left: Math.min(...boxes.map((box) => box.left)),
    top: Math.min(...boxes.map((box) => box.top)),
    right: Math.max(...boxes.map((box) => box.right)),
    bottom: Math.max(...boxes.map((box) => box.bottom)),
  };
}

/** How far to move the camera so the middle of these points is in the middle of `room`. */
export function toMiddle(points: readonly (readonly [number, number])[], room: Box): [number, number] {
  const middle = (values: number[]) => (Math.min(...values) + Math.max(...values)) / 2;
  return [(room.left + room.right) / 2 - middle(points.map(([x]) => x)), (room.top + room.bottom) / 2 - middle(points.map(([, y]) => y))];
}
