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

/**
 * How far to translate the camera so `target` reads inside `room`.
 *
 * Pure: viewport boxes in, a viewport delta out. Per axis:
 *
 * - **Reveal** (the default). A target that fits moves by the shortest path to
 *   inside, and one already inside does not move at all — a person's camera
 *   is left alone unless the new material actually needs it.
 * - **Compose** (`centre`). The target is centred in the room. Only for an
 *   establishment, when no one has framed this field yet.
 * - **Too large** for the room, in either mode, the target is centred and
 *   then held so `keep` — the anchor or the claim asked for — stays inside.
 *   The camera does not zoom out to make it fit: a neighbourhood shrunk until
 *   every name is illegible has not been shown. What is left over is reached
 *   by panning, zooming, or naming it from the reader or a table.
 */
export function revealDelta(
  target: Box,
  room: Box,
  options: { keep?: Box; centre?: boolean } = {},
): [number, number] {
  const axis = (
    lo: number,
    hi: number,
    start: number,
    end: number,
    keepLo: number | undefined,
    keepHi: number | undefined,
  ): number => {
    if (!options.centre && hi - lo <= end - start) {
      if (lo < start) return start - lo;
      if (hi > end) return end - hi;
      return 0;
    }
    let delta = (start + end) / 2 - (lo + hi) / 2;
    if (keepLo !== undefined && keepHi !== undefined) {
      if (keepHi - keepLo > end - start) {
        delta = (start + end) / 2 - (keepLo + keepHi) / 2;
      } else {
        delta = Math.min(Math.max(delta, start - keepLo), end - keepHi);
      }
    }
    return delta;
  };
  return [
    axis(target.left, target.right, room.left, room.right, options.keep?.left, options.keep?.right),
    axis(target.top, target.bottom, room.top, room.bottom, options.keep?.top, options.keep?.bottom),
  ];
}
