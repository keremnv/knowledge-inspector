/**
 * What is selected: dots travelling round it.
 *
 * Drawn over the canvas as an SVG in screen pixels, from coordinates on the
 * canvas, so the dots stay crisp through pan, zoom and drag. How many there are
 * is fixed by the length of the path on the *canvas*, so zooming changes how
 * close they look and never how many are counted; when they would touch there
 * are fewer, because a solid outline means something else here.
 *
 * Two shapes, each tracing what is already drawn:
 *
 * - A mark: the ring stands `clear` of its rim and follows its shape, so what
 *   the mark is stays as it was. With no clearance the ring is the rim, which
 *   is how the Source workspace still draws it: there a selected mark opens.
 * - A line is selected by its name, whose ground already has an edge. The dots
 *   take that edge over: they start solid, exactly on it, break into dots, and
 *   only then travel. A ring held off it would be a rectangle around a
 *   rectangle, and the eye reads that pair as a frame.
 */

import { useEffect, useRef, useState } from "react";
import { DEFAULT_MOTION_PLANS as MOTION, motionPoseKeyframes } from "../design/motion";
import { MARK, SELECTION } from "../design/sizes";
import { useMotion } from "../styles/useMotion";
import type { CanvasView } from "./view";

/** What to draw round: a mark, or the name a line carries. */
export type RingTarget =
  | { around: "mark"; id: string; shape?: "round" | "square"; size?: number; clear?: number }
  | { around: "name"; id: string };

type Traced = { d: string; screenLength: number; canvasLength: number };

/** Solid, expressed in the same two-number form the dotted pattern uses. */
const SOLID_DASH = "100 0";

/**
 * Temporarily off: a mark's ring growing in and shrinking out. `true` brings it
 * back; while off, rings come and go at full size. A name's ring never scaled.
 */
const SCALE_ARRIVAL = false;

/**
 * The path to draw, in screen pixels. Null while there is nothing painted to
 * trace: a mark still arriving has no position yet, and a name not yet laid out
 * has no box. The caller tries again rather than drawing where it might be.
 */
function trace(view: CanvasView, target: RingTarget): Traced | null {
  const zoom = view.zoom(), { id } = target;
  if (target.around === "mark") {
    const at = view.markAt(id);
    if (!at) return null;
    const { x, y } = view.toScreen(at);
    const { shape = "round", size = MARK.diameter, clear = 0 } = target;
    const r = (size / 2 + clear) * zoom;
    if (shape === "square") {
      const screenLength = 8 * r;
      return { d: `M ${x - r} ${y - r} h ${2 * r} v ${2 * r} h ${-2 * r} Z`, screenLength, canvasLength: screenLength / zoom };
    }
    const screenLength = 2 * Math.PI * r;
    return { d: `M ${x - r} ${y} A ${r} ${r} 0 1 0 ${x + r} ${y} A ${r} ${r} 0 1 0 ${x - r} ${y} Z`,
      screenLength, canvasLength: screenLength / zoom };
  }
  const line = view.line(id);
  if (!line?.text || !view.markAt(line.from) || !view.markAt(line.to)) return null;
  const box = view.nameBox(id);
  if (!box) return null;
  const a = view.toScreen(box.min), b = view.toScreen(box.max);
  const x0 = Math.min(a.x, b.x), x1 = Math.max(a.x, b.x), y0 = Math.min(a.y, b.y), y1 = Math.max(a.y, b.y);
  const screenLength = 2 * (x1 - x0 + (y1 - y0));
  return { d: `M ${x0} ${y0} H ${x1} V ${y1} H ${x0} Z`, screenLength, canvasLength: screenLength / zoom };
}

export function SelectionRing({ view, target, color, arrivalDelay = 0, traceToken, gone }: {
  view: CanvasView | null;
  target: RingTarget | null;
  color: string;
  /** Hold a new ring until the mark it names has finished arriving. */
  arrivalDelay?: number;
  /**
   * Trace again when this changes, without arriving again. A name can move to
   * the other end of its line without a draw or a camera move, so nothing the
   * view announces would say so.
   */
  traceToken?: unknown;
  /**
   * True when the mark has left the canvas rather than lost the selection. Its
   * ring goes with it at once: there is nothing left to hand an edge back to.
   */
  gone?: (id: string) => boolean;
}) {
  const [drawn, setDrawn] = useState<RingTarget | null>(target);
  const [arrival, setArrival] = useState(0);
  const held = useRef<RingTarget | null>(target);
  const pathRef = useRef<SVGPathElement | null>(null);
  /** The dotted pattern as last written, so the morph has a real destination. */
  const dash = useRef(SOLID_DASH);
  /** How long the march holds off, so it starts when the morph has landed. */
  const march = useRef(0);
  const revealAt = useRef(0);
  /** Armed by an arrival, fired by the first `update` that has a pattern. */
  const morph = useRef(false);
  /** So the leave can ask whether its mark died without refiring on the set. */
  const goneRef = useRef(gone);
  goneRef.current = gone;
  /** The live tracer's coalesced retrace, for `traceToken` to call. */
  const retrace = useRef<(() => void) | null>(null);
  const lifecycle = useMotion<SVGPathElement>();
  // The identity of what is selected, so the effects below fire when the
  // selection changes and not on every render of the canvas around them.
  const key = target ? JSON.stringify(target) : null;

  useEffect(() => {
    if (target) {
      revealAt.current = performance.now() + Math.max(0, arrivalDelay);
      held.current = target;
      setDrawn(target);
      setArrival((run) => run + 1);
      return;
    }
    if (!held.current) return;
    if (goneRef.current?.(held.current.id)) {
      held.current = null;
      setDrawn(null);
      return;
    }
    // Round a name, the dots close back up into the solid edge its ground
    // already has. A mark's ring has nothing to become: it absorbs, and while
    // that is off it simply goes.
    if (!SCALE_ARRIVAL && held.current.around === "mark") {
      held.current = null;
      setDrawn(null);
      return;
    }
    const leaving = lifecycle.play(
      held.current.around === "name"
        ? [{ strokeDasharray: dash.current }, { strokeDasharray: SOLID_DASH, opacity: 0 }]
        : motionPoseKeyframes({ scale: 1, opacity: 1 }, { scale: 0.86, opacity: 0 }),
      MOTION.absorb,
      {
        fill: "forwards",
        onFinish: () => {
          held.current = null;
          setDrawn(null);
        },
      },
    );
    if (!leaving) {
      held.current = null;
      setDrawn(null);
    }
    // `key` stands for `target`: the object is rebuilt every render.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [arrivalDelay, key, lifecycle]);

  useEffect(() => {
    if (!arrival || !key || !drawn) return;
    if (drawn.around === "mark") {
      if (!SCALE_ARRIVAL) return;
      lifecycle.play(
        motionPoseKeyframes({ scale: 0.86, opacity: 0 }, { scale: 1, opacity: 1 }),
        MOTION.emit,
        { fill: "both", delay: arrivalDelay },
      );
      return;
    }
    /**
     * The edge breaks into dots, and the march waits for it.
     *
     * It is armed here and fired by `update` rather than started here, and the
     * difference is one visible frame. The bead pattern is written by the
     * effect below, which has not run on this pass; waiting a frame for it
     * meant the dots were painted once before the morph replaced them with
     * solid — a pop, at the exact moment the thing is supposed to look
     * continuous. Firing where the pattern is written costs nothing and means
     * the first painted frame is already the solid edge of the name's ground.
     */
    march.current = MOTION.emit.durationMs;
    morph.current = true;
  }, [arrival, arrivalDelay, drawn, key, lifecycle]);

  useEffect(() => {
    const path = pathRef.current;
    if (!view || view.closed || !drawn || !path) return;

    let frame = 0;
    let misses = 0;
    const update = () => {
      if (view.closed) return;
      if (performance.now() < revealAt.current) {
        path.style.visibility = "hidden";
        frame = requestAnimationFrame(() => {
          frame = 0;
          update();
        });
        return;
      }
      let traced: Traced | null = null;
      try {
        traced = trace(view, drawn);
      } catch {
        traced = null;
      }
      if (!traced) {
        path.style.visibility = "hidden";
        // Placement often selects before the mark has been drawn. The next
        // draw tries again; a few frames cover one that has already happened.
        if (misses < 12) {
          misses += 1;
          frame = requestAnimationFrame(() => {
            frame = 0;
            update();
          });
        }
        return;
      }
      misses = 0;
      // Counted on the canvas, not on the screen; the screen length only
      // decides when they would touch.
      const wanted = Math.max(
        1,
        Math.round(traced.canvasLength / SELECTION.dotGap),
      );
      const fits = Math.max(3, Math.floor(traced.screenLength / (SELECTION.line + 1)));
      const beads = Math.min(wanted, fits);
      const cycle = Math.max(0.25, traced.screenLength / SELECTION.speed);
      path.setAttribute("d", traced.d);
      dash.current = `0 ${100 / beads}`;
      path.setAttribute("stroke-dasharray", dash.current);
      path.style.setProperty("--ants-cycle", `${cycle}s`);
      path.style.setProperty("--ants-march-delay", `${march.current}ms`);
      // Cleared, not set to `visible`: an inline `visible` would show a ring on
      // a canvas that is itself hidden.
      path.style.visibility = "";
      if (morph.current) {
        morph.current = false;
        lifecycle.play(
          [{ strokeDasharray: SOLID_DASH }, { strokeDasharray: dash.current }],
          MOTION.emit,
          { fill: "none" },
        );
      }
    };

    const schedule = () => {
      if (document.documentElement.classList.contains("is-panel-resizing")) {
        return;
      }
      if (frame) return;
      frame = requestAnimationFrame(() => {
        frame = 0;
        update();
      });
    };

    retrace.current = schedule;
    const stop = view.onPainted(schedule);
    const classes = new MutationObserver(() => {
      if (document.documentElement.classList.contains("is-panel-resizing")) {
        return;
      }
      schedule();
    });
    classes.observe(document.documentElement, {
      attributes: true,
      attributeFilter: ["class"],
    });
    update();
    /**
     * And once more after the paint, for what the canvas applies late.
     *
     * This overlay's effects run before its canvas's: a restyle the same
     * commit authored — a restationed label above all — lands after the trace
     * above read. The scheduled pass re-reads once the frame has settled, so
     * the box ends where the plate now stands rather than where it stood. The
     * first trace still lands pre-paint, so nothing flickers between them.
     */
    schedule();

    return () => {
      cancelAnimationFrame(frame);
      stop();
      classes.disconnect();
      if (retrace.current === schedule) retrace.current = null;
    };
  }, [drawn, lifecycle, view]);

  // Only a retrace, scheduled past the canvas's own commit — the token
  // changes on every hover, so it must not rebuild the tracer.
  useEffect(() => {
    retrace.current?.();
  }, [traceToken]);

  if (!drawn) return null;

  return (
    <svg className="ants" style={{ color }} aria-hidden="true">
      <path
        ref={(element) => {
          pathRef.current = element;
          lifecycle.ref.current = element;
        }}
        className="ants__mark"
        d=""
        pathLength={100}
        fill="none"
        stroke="currentColor"
        strokeWidth={SELECTION.line}
        strokeLinecap="round"
        strokeDasharray="0 5"
        style={{ visibility: "hidden" }}
      />
    </svg>
  );
}
