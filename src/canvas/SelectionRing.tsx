/**
 * What is selected: dots travelling round it.
 *
 * Drawn over the canvas as an SVG in screen pixels, from coordinates on the
 * canvas, so the dots stay crisp through pan, zoom and drag. How many there are
 * is fixed by the length of the path on the *canvas*, so zooming changes how
 * close they look and never how many are counted; when they would touch there
 * are fewer, because a solid outline means something else here.
 *
 * They move at one speed, whatever the camera does. (They picked it up and lost
 * it as bodies do until 2026-12-25; `SELECTION.start` brings that back.) A mark that is dotted at rest
 * (`design/language.ts`) shows the same dots either way. So for it nothing
 * appears: the ring lies exactly on what the canvas drew, brightens, and sets
 * off from there; and when the selection goes, the dots go on to the next
 * place where they lie on it again, and only then does the canvas take it back.
 * A mark with an unbroken edge has it break into the dots, each where it will
 * stand, before they set off; and when the selection goes they are drawn out
 * until they meet, and are that edge again.
 *
 * Two shapes, each tracing what is already drawn:
 *
 * - A mark, round or square: the dots are its edge. It is drawn open while they
 *   are (`markLook`), so there is one edge and never one around another.
 * - A line is selected by its name, whose ground already has an edge. The dots
 *   take that edge over: they start solid, exactly on it, break into dots, and
 *   only then travel. A ring held off it would be a rectangle around a
 *   rectangle, and the eye reads that pair as a frame.
 */

import { useCallback, useEffect, useRef, useState } from "react";
import { DEFAULT_MOTION_PLANS as MOTION, motionPoseKeyframes } from "../design/motion";
import { premixedInk } from "../design/ink";
import { reflected } from "../design/light";
import { DOTS, SELECTION } from "../design/sizes";
import { useMotion } from "../styles/useMotion";
import { dotsOf, dotsPath, restingPlace, settle, travel, type Outline, type Travel } from "./dots";
import type { Point } from "./fieldPlacement";
import type { CanvasView } from "./view";

/** What to draw round: a mark, or the name a line carries. */
export type RingTarget =
  | ({ around: "mark"; id: string } & Outline)
  | { around: "name"; id: string };

/**
 * A mark's own edge, which the dots are standing in for. Without one they are
 * as thick on the screen at any zoom, and fewer when they would touch.
 */
export type OwnEdge = {
  /** On the canvas, so it is larger zoomed in, like the edge it replaces. */
  width: number;
  /** How strongly the canvas draws it at rest. Null for a mark that has none until it is selected: a mass. */
  resting: number | null;
  /** Whether it is made of dots at rest too, or unbroken. */
  dotted: boolean;
  /** What it lies on: the canvas draws an edge as one opaque shade, and so must whatever lies over it for a frame. */
  ground: string;
};

type Traced = { d: string; screenLength: number; canvasLength: number; middle: Point };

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
    const { shape, width, height } = target, r = (width / 2) * zoom;
    if (shape === "square") {
      const canvasLength = 2 * (width + height), down = height * zoom;
      return { d: `M ${x - r} ${y - down / 2} h ${2 * r} v ${down} h ${-2 * r} Z`, screenLength: canvasLength * zoom, canvasLength, middle: { x, y } };
    }
    const screenLength = 2 * Math.PI * r;
    // From the right, where a circle on the canvas begins.
    return { d: `M ${x + r} ${y} A ${r} ${r} 0 1 0 ${x - r} ${y} A ${r} ${r} 0 1 0 ${x + r} ${y} Z`,
      screenLength, canvasLength: screenLength / zoom, middle: { x, y } };
  }
  const line = view.line(id);
  if (!line?.text || !view.markAt(line.from) || !view.markAt(line.to)) return null;
  const box = view.nameBox(id);
  if (!box) return null;
  const a = view.toScreen(box.min), b = view.toScreen(box.max);
  const x0 = Math.min(a.x, b.x), x1 = Math.max(a.x, b.x), y0 = Math.min(a.y, b.y), y1 = Math.max(a.y, b.y);
  const screenLength = 2 * (x1 - x0 + (y1 - y0));
  return { d: `M ${x0} ${y0} H ${x1} V ${y1} H ${x0} Z`, screenLength, canvasLength: screenLength / zoom, middle: { x: (x0 + x1) / 2, y: (y0 + y1) / 2 } };
}

const lessMotion = () => window.matchMedia("(prefers-reduced-motion: reduce)").matches;

export function SelectionRing({ view, target, color, edge = null, leaving = false, onStill, arrivalDelay = 0, traceToken, gone }: {
  view: CanvasView | null;
  target: RingTarget | null;
  color: string;
  edge?: OwnEdge | null;
  /** No longer selected, and still here: the dots go back to the edge the canvas draws at rest. */
  leaving?: boolean;
  /** They have. */
  onStill?: () => void;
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
  /** When the travel may start: once the morph has landed. */
  const march = useRef(0);
  /** The traced path as last read: the camera, how many dots and from one to the next on the screen, and, for a mark, where it stands and its outline. */
  const spacing = useRef<{ zoom: number; gap: number; count: number; middle: Point; outline: Outline | null }>({ zoom: 1, gap: 0, count: 0, middle: { x: 0, y: 0 }, outline: null });
  const going = useRef<Travel>({ at: 0, speed: 0 });
  /** 0 as the canvas draws the mark at rest, 1 as what is selected: how strong its edge is and, for an unbroken one, how far it has come apart. */
  const level = useRef(0);
  const latest = useRef({ edge, onStill, color });
  latest.current = { edge, onStill, color };

  /** Put the dots where they have got to, as strong and as large as they are by now. */
  const place = useCallback(() => {
    const path = pathRef.current, { edge, color } = latest.current, { zoom, gap, count, middle, outline } = spacing.current;
    if (!path || !count) return;
    const resting = edge?.resting ?? null, now = resting === null ? 1 : level.current, whole = resting === null || edge?.dotted ? 0 : 1 - now;
    const drawn = edge ? edge.width * zoom : DOTS.size;
    // Zoomed out, what is selected stays large enough to see, up to where its dots would touch.
    const room = gap * 0.6, asked = edge && lessMotion() ? SELECTION.still * Math.max(1, zoom) : DOTS.size;
    const full = edge ? Math.max(drawn, Math.min(asked, room)) : DOTS.size;
    // As its own edge, each dot is placed where the canvas would place it.
    if (edge && outline) path.setAttribute("d", dotsPath(outline, middle, zoom, going.current.at, whole));
    else path.style.strokeDashoffset = String(-(going.current.at % 1) * 100 / count);
    path.style.strokeWidth = String(drawn + (full - drawn) * now);
    path.style.stroke = resting === null ? "" : premixedInk(color, edge!.ground, reflected(resting, now));
  }, []);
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
    march.current = performance.now() + MOTION.emit.durationMs;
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
      const outline = drawn.around === "mark" ? drawn : null;
      // Counted on the canvas, not on the screen. Dots that are the mark's own
      // edge shrink with it; others are fewer when they would touch.
      const beads = latest.current.edge && outline ? dotsOf(outline).count
        : Math.min(Math.max(1, Math.round(traced.canvasLength / DOTS.gap)), Math.max(3, Math.floor(traced.screenLength / (DOTS.size + 1))));
      spacing.current = { zoom: view.zoom(), gap: traced.screenLength / beads, count: beads, middle: traced.middle, outline };
      dash.current = `0 ${100 / beads}`;
      if (latest.current.edge) path.removeAttribute("stroke-dasharray");
      else {
        path.setAttribute("d", traced.d);
        path.setAttribute("stroke-dasharray", dash.current);
      }
      place();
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
  }, [drawn, lifecycle, place, view]);

  /** The travel. Its own clock, so that zooming or dragging never makes a dot jump: the camera changes a path's length, and not how far round it a dot has got. */
  useEffect(() => {
    const id = drawn?.id;
    if (!view || view.closed || !id) return;
    if (lessMotion()) {
      going.current = { at: 0, speed: 0 };
      level.current = leaving ? 0 : 1;
      place();
      if (leaving) latest.current.onStill?.();
      return;
    }
    let last = performance.now(), rest: number | null = null, frame = 0;
    // From however far it had got: one left or taken up again half way turns back there.
    const from = level.current, to = leaving ? 0 : 1, plan = leaving ? MOTION.absorb : MOTION.emit;
    let elapsed = 0;
    const next = (now: number) => {
      if (view.closed) return;
      frame = requestAnimationFrame(next);
      const seconds = Math.max(0, now - last) / 1000, { gap } = spacing.current;
      last = now;
      if (!gap || pathRef.current?.style.visibility === "hidden") {
        // Left before the mark was ever drawn: there is nothing to bring to rest.
        if (leaving) { cancelAnimationFrame(frame); latest.current.onStill?.(); }
        return;
      }
      const cruise = SELECTION.speed / gap, { edge } = latest.current, unbroken = Boolean(edge && edge.resting !== null && !edge.dotted);
      // Over an edge the canvas has yet to let go of, nothing changes.
      const held = !leaving && Boolean(edge) && view.hasEdge(id);
      if (!held) elapsed += seconds * 1000;
      level.current = from + (to - from) * plan.sample(elapsed);
      if (leaving && !unbroken) {
        rest ??= restingPlace(going.current, cruise);
        going.current = settle(going.current, seconds, cruise, rest);
      } else if (going.current.speed > 0 || !held && now >= march.current && (!unbroken || level.current === 1)) {
        // Not before an edge has broken into dots. Once they go they go on, while it closes too: whole, it looks the same from anywhere.
        going.current = travel(going.current, seconds, cruise);
      }
      place();
      if (leaving && level.current === 0 && (unbroken || going.current.at === rest)) {
        cancelAnimationFrame(frame);
        latest.current.onStill?.();
      }
    };
    frame = requestAnimationFrame(next);
    return () => cancelAnimationFrame(frame);
  }, [drawn, leaving, place, view]);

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
        strokeWidth={DOTS.size}
        strokeLinecap="round"
        strokeDasharray="0 5"
        style={{ visibility: "hidden" }}
      />
    </svg>
  );
}
