/**
 * A room's camera, remembered through a refresh of this tab.
 *
 * Zoom plus the canvas point at the viewport centre — the pair
 * `getZoom`/`getViewportCenter` reads. Restore zooms, then pans that point
 * back under the centre, instant and without a flight. Display state only,
 * like the arrangement: it says nothing about the data.
 *
 * A centre, not a pixel offset, so a window resized between visits still
 * frames the same content. (`translateTo` is not the inverse of
 * `getPosition` — measured, it lands elsewhere — so the stored pair is not
 * zoom-plus-translate.)
 *
 * Only settled, person-moved cameras are kept. Every transform — wheel, drag,
 * fit, flight — reports through `aftertransform`, so capture debounces to the
 * settled camera, and programmatic moves hold the recorder while they run: a
 * focus flight ends at a mark the next visit will not have selected, and
 * storing that endpoint would spend the person's framing on transient
 * attention.
 */

import type { Graph } from "@antv/g6";

import { keep, recall } from "../storage";

/** Zoom plus the canvas point at the viewport centre. */
type StoredCamera = { zoom: number; cx: number; cy: number };

/** A camera counts as left when nothing has moved it for this long. */
const SETTLE_MS = 300;
/** The arrangement a camera frames. Raised if one kept before would frame empty space. */
const REVISION = 1;

const keyOf = (room: string) => `worldir.camera:field:${room}:${REVISION}`;

const valid = (cam: Partial<StoredCamera>): cam is StoredCamera =>
  Number(cam.zoom) > 0 && [cam.zoom, cam.cx, cam.cy].every(Number.isFinite);

const writeCamera = (room: string, cam: StoredCamera) =>
  keep("tab", keyOf(room), { version: 1, world: room, revision: REVISION, ...cam });

function readCamera(room: string): StoredCamera | null {
  const kept = recall("tab", keyOf(room)) as (Partial<StoredCamera> & { version?: number; world?: string; revision?: number }) | null;
  return kept && kept.version === 1 && kept.world === room && kept.revision === REVISION && valid(kept)
    ? { zoom: kept.zoom, cx: kept.cx, cy: kept.cy } : null;
}

export type CameraRecorder = {
  /**
   * Suppress capture across a programmatic move. Async-safe: the hold lasts
   * until the returned release runs, so it spans an awaited flight.
   */
  hold: () => () => void;
  /** Offer the settled camera to the store. Skipped while held. */
  capture: (graph: Graph) => void;
  /**
   * Apply the stored camera, once per recorder. True when a camera was
   * applied and the caller owes no establish move; false when there was
   * nothing stored and the caller frames as it always did.
   */
  restore: (graph: Graph) => Promise<boolean>;
  dispose: () => void;
};

/** A room's camera, kept level with the store. `room` names what is framed. */
export function createCameraRecorder(room: string): CameraRecorder {
  let timer: number | null = null;
  let held = 0;
  let restored = false;
  const recorder: CameraRecorder = {
    hold() {
      held += 1;
      return () => {
        held = Math.max(0, held - 1);
      };
    },
    capture(graph: Graph) {
      if (held > 0) return;
      if (timer != null) window.clearTimeout(timer);
      timer = window.setTimeout(() => {
        timer = null;
        if (held > 0 || graph.destroyed) return;
        const centre = graph.getViewportCenter();
        const cam = { zoom: graph.getZoom(), cx: centre[0], cy: centre[1] };
        if (!valid(cam)) return;
        writeCamera(room, cam);
      }, SETTLE_MS);
    },
    async restore(graph: Graph): Promise<boolean> {
      if (restored) return true;
      restored = true;
      const cam = readCamera(room);
      if (!cam || graph.destroyed) return false;
      // Zoom first, then pan the stored centre back under the viewport
      // centre — the same two-step a fit uses. Instant: a restore is
      // establishment, not a flight.
      const release = recorder.hold();
      try {
        await graph.zoomTo(cam.zoom, { duration: 0 });
        if (graph.destroyed) return false;
        const [width, height] = graph.getSize();
        const at = graph.getViewportByCanvas([cam.cx, cam.cy]);
        await graph.translateBy([width / 2 - at[0], height / 2 - at[1]], {
          duration: 0,
        });
      } finally {
        release();
      }
      return true;
    },
    dispose() {
      if (timer != null) window.clearTimeout(timer);
      timer = null;
    },
  };
  return recorder;
}
